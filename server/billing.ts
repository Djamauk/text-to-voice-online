import Stripe from "stripe";
import { pool } from "./db.js";

export const FREE = { plan: "free", dailyQuota: 10 };

const PRODUCTS: Record<string, { plan: string; dailyQuota: number }> = {
  prod_TXmTgQzLwmOiLB: { plan: "basic", dailyQuota: 25 },
  prod_TYFDweWbwljLnd: { plan: "pro", dailyQuota: 50 },
};
export const PRICES = ["price_1SagukBxWSUyUDC7A7keoiwt", "price_1Sb8jHBxWSUyUDC7i9EzaUJj"];

export const stripeClient = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Payments are not set up yet.");
  return new Stripe(key);
};

export async function planFor(userId: string) {
  const { rows } = await pool.query(
    `SELECT plan, daily_quota, expires_at FROM subscriptions
     WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now() - interval '3 days')`,
    [userId],
  );
  return rows[0]
    ? { plan: rows[0].plan as string, dailyQuota: rows[0].daily_quota as number, expiresAt: rows[0].expires_at }
    : { ...FREE, expiresAt: null };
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
  const tier = paid ? product : FREE;
  const end = item?.current_period_end ?? (subscription as any).current_period_end;
  await pool.query(
    `INSERT INTO subscriptions (user_id, plan, daily_quota, stripe_customer_id, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET plan = $2, daily_quota = $3, stripe_customer_id = $4, expires_at = $5`,
    [userId, tier.plan, tier.dailyQuota, subscription.customer as string,
      tier === FREE || !end ? null : new Date(end * 1000)],
  );
}
