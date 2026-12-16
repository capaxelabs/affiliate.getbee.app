import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { and, eq, isNotNull } from 'drizzle-orm';
import { readSignedBody } from '$lib/server/ingest';
import { uniqueRefCode } from '$lib/server/auth';
import { affiliates, apps, auditLog, users } from '$lib/server/db/schema';
import { affiliateLink } from '$lib/server/services/referral';
import { notify } from '$lib/server/services/notifications';
import type { RequestHandler } from './$types';

/**
 * Enrols the verified owner of a getbee.app agency listing as an affiliate.
 * getbee.app posts here, signed like the ingest endpoints, once the owner opens
 * the ownership link sent to an address on their own domain (or to the address
 * already on file for listings without one).
 *
 *   POST /api/enroll/agency
 *   X-Bee-Signature: <hex hmac>
 *   { "email": "jo@acme.agency", "name": "Acme", "website": "https://acme.agency",
 *     "listingUrl": "https://www.getbee.app/agencies/acme" }
 *
 * A new address becomes an approved affiliate. An existing pending one is
 * approved. Rejected and suspended affiliates are left exactly as they are and
 * get no links. Safe to call more than once.
 */
const bodySchema = z.object({
	email: z.string().trim().toLowerCase().email().max(254),
	name: z.string().trim().min(1).max(200),
	website: z.string().trim().max(500).optional(),
	listingUrl: z.string().trim().url().max(500)
});

const REVIEW_NOTE = 'Auto-approved: verified owner of a getbee.app agency listing';

export const POST: RequestHandler = async ({ request, locals, platform, url }) => {
	const signed = await readSignedBody(request, platform!.env, locals.db);
	if (!signed.ok) return signed.response;

	const parsed = bodySchema.safeParse(signed.body);
	if (!parsed.success) return json({ error: parsed.error.issues[0].message }, { status: 400 });

	const { email, name, website, listingUrl } = parsed.data;
	const db = locals.db;
	const details = { company: name, website: website || null, promotionMethod: `Agency listing: ${listingUrl}` };

	const findUser = () => db.select().from(users).where(eq(users.email, email)).limit(1);
	let [user] = await findUser();
	if (!user) {
		await db.insert(users).values({ email, role: 'affiliate' }).onConflictDoNothing();
		[user] = await findUser();
	}
	// Staff and admins sign in with the same address book; never turn one into an affiliate.
	if (user.role !== 'affiliate') {
		return json({ error: 'This address belongs to a staff account.' }, { status: 409 });
	}

	const findAffiliate = () => db.select().from(affiliates).where(eq(affiliates.userId, user.id)).limit(1);
	let [affiliate] = await findAffiliate();
	let approvedNow = false;

	if (!affiliate) {
		const inserted = await db
			.insert(affiliates)
			.values({
				userId: user.id,
				refCode: await uniqueRefCode(db),
				...details,
				status: 'approved',
				reviewedAt: new Date(),
				reviewNote: REVIEW_NOTE
			})
			.onConflictDoNothing()
			.returning();
		approvedNow = inserted.length > 0;
		[affiliate] = approvedNow ? inserted : await findAffiliate();
	} else if (affiliate.status === 'pending' || affiliate.status === 'approved') {
		const fill = {
			company: affiliate.company || details.company,
			website: affiliate.website || details.website,
			promotionMethod: affiliate.promotionMethod || details.promotionMethod
		};
		approvedNow = affiliate.status === 'pending';
		const review = approvedNow ? { status: 'approved' as const, reviewedAt: new Date(), reviewNote: REVIEW_NOTE } : {};
		[affiliate] = await db
			.update(affiliates)
			.set({ ...fill, ...review, updatedAt: new Date() })
			.where(eq(affiliates.id, affiliate.id))
			.returning();
	}

	if (approvedNow) {
		await db.insert(auditLog).values({
			actorUserId: null,
			action: 'affiliate.approved',
			entityType: 'affiliate',
			entityId: affiliate.id,
			metadata: { note: REVIEW_NOTE, listingUrl }
		});
		await notify(db, {
			key: `affiliate-agency:${affiliate.id}`,
			topic: 'affiliates',
			text: `:white_check_mark: ${email} verified ${name} on getbee.app and is now an approved affiliate`
		});
	}

	const appUrl = platform!.env.APP_URL || url.origin;
	const links =
		affiliate.status === 'approved'
			? (
					await db
						.select({ slug: apps.slug, name: apps.name })
						.from(apps)
						.where(and(eq(apps.status, 'active'), eq(apps.affiliateEnabled, true), isNotNull(apps.listingUrl)))
						.orderBy(apps.name)
				).map((app) => ({ app: app.slug, name: app.name, url: affiliateLink(appUrl, affiliate.refCode, app.slug) }))
			: [];

	return json({
		refCode: affiliate.refCode,
		status: affiliate.status,
		approvedNow,
		links,
		portalUrl: `${appUrl.replace(/\/$/, '')}/login`
	});
};
