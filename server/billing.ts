import Stripe from "stripe";
import { pool } from "./db.js";

// Limits are in characters, because that is what the voice service charges for.
export const TRIAL = { days: 7, characters: 10_000 };
export const LIMITS: Record<string, number> = { basic: 300_000, pro: 800_000 };

const PRODUCTS: Record<string, string> = {
  prod_TXmTgQzLwmOiLB: "basic",
  prod_TYFDweWbwljLnd: "pro",
};
export const PRICES = ["price_1SagukBxWSUyUDC7A7keoiwt", "price_1Sb8jHBxWSUyUDC7i9EzaUJj"];

export const stripeClient = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Payments are not set up yet.");
  return new Stripe(key);
};

export async function planFor(userId: string) {
  const { rows } = await pool.query(
    `SELECT plan, expires_at FROM subscriptions
     WHERE user_id = $1 AND plan = ANY($2) AND (expires_at IS NULL OR expires_at > now() - interval '3 days')`,
    [userId, Object.keys(LIMITS)],
  );
  if (rows[0]) {
    const renewsAt: Date | null = rows[0].expires_at;
    // The allowance covers the billing month that ends at the renewal date.
    const since = new Date(renewsAt ?? Date.now());
    if (renewsAt) since.setUTCMonth(since.getUTCMonth() - 1);
    else since.setUTCDate(1);
    return { plan: rows[0].plan as string, limit: LIMITS[rows[0].plan], since, renewsAt, trialEndsAt: null };
  }
  // The trial is one allowance for the whole account, so it counts all use ever.
  // The first account to use a mailbox owns its trial.
  await pool.query(
    'INSERT INTO trial_emails (email_key, user_id) SELECT email_key(email), id FROM "user" WHERE id = $1 ON CONFLICT DO NOTHING',
    [userId]);
  const user = await pool.query(
    `SELECT u."createdAt", t.user_id = u.id AS owns FROM "user" u
     JOIN trial_emails t ON t.email_key = email_key(u.email) WHERE u.id = $1`, [userId]);
  const trialEndsAt = new Date(new Date(user.rows[0].createdAt).getTime() + TRIAL.days * 86_400_000);
  const limit = user.rows[0].owns && trialEndsAt.getTime() > Date.now() ? TRIAL.characters : 0;
  return { plan: "trial", limit, since: new Date(0), renewsAt: null, trialEndsAt };
}

export async function charactersUsed(userId: string, since: Date, db: Pick<typeof pool, "query"> = pool) {
  const { rows } = await db.query(
    `SELECT COALESCE(SUM(characters_used), 0)::int AS used FROM usage
     WHERE user_id = $1 AND usage_date >= ($2::timestamptz AT TIME ZONE 'UTC')::date`,
    [userId, since]);
  return rows[0].used as number;
}

export async function customerFor(user: { id: string; email: string; emailVerified: boolean }) {
  const { rows } = await pool.query("SELECT stripe_customer_id FROM subscriptions WHERE user_id = $1", [user.id]);
  if (rows[0]?.stripe_customer_id) return rows[0].stripe_customer_id as string;
  // Matching by email is only safe when the address has been proven.
  if (!user.emailVerified) return undefined;
  const found = await stripeClient().customers.list({ email: user.email, limit: 1 });
  return found.data[0]?.id;
}

export async function saveSubscription(userId: string, subscription: Stripe.Subscription) {
  const item = subscription.items.data[0] as any;
  // The Stripe account sells other things too; their subscriptions must not touch the plan here.
  const product = PRODUCTS[item?.price?.product as string];
  if (!product) return;
  const paid = subscription.status === "active" || subscription.status === "trialing";
  const plan = paid ? product : "trial";
  const end = item?.current_period_end ?? (subscription as any).current_period_end;
  await pool.query(
    `INSERT INTO subscriptions (user_id, plan, daily_quota, stripe_customer_id, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET plan = $2, daily_quota = $3, stripe_customer_id = $4, expires_at = $5`,
    [userId, plan, LIMITS[plan] ?? 0, subscription.customer as string,
      !paid || !end ? null : new Date(end * 1000)],
  );
}
