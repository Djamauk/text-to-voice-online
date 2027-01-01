import { Hono } from "hono";
import type Stripe from "stripe";
import { auth, emailEnabled } from "./auth.js";
import { pool } from "./db.js";
import { LIMITS, PRICES, charactersUsed, customerFor, planFor, saveSubscription, stripeClient } from "./billing.js";
import { synthesize as gatewaySpeech } from "./speech.js";

const VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];
const MAX_TEXT = 4096;
const MAX_HISTORY_BYTES = 6_000_000;
const SITE = process.env.BETTER_AUTH_URL ?? "https://www.text2voice.store";

type User = { id: string; email: string; emailVerified: boolean };

export function createApp(synthesize = gatewaySpeech) {
  const app = new Hono<{ Variables: { user: User } }>().basePath("/api");

  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: "Something went wrong. Please try again." }, 500);
  });

  app.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));
  app.get("/config", (c) => c.json({ emailEnabled }));

  // Fixed text, so it can be cached for everyone and generated rarely.
  const samples = new Map<string, Uint8Array>();
  app.get("/preview/:voice", async (c) => {
    const voice = c.req.param("voice");
    if (!VOICES.includes(voice)) return c.json({ error: "Invalid voice" }, 400);
    const name = voice[0].toUpperCase() + voice.slice(1);
    const audio = samples.get(voice)
      ?? await synthesize(`Hello, I'm ${name}. This is how I sound when I read your text.`, voice, 1);
    samples.set(voice, audio);
    return c.body(audio as any, 200, {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=86400",
      "Vercel-CDN-Cache-Control": "max-age=31536000",
    });
  });

  app.post("/stripe/webhook", async (c) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const signature = c.req.header("stripe-signature");
    if (!secret || !signature) return c.json({ error: "Not configured" }, 400);
    const stripe = stripeClient();
    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(await c.req.text(), signature, secret);
    } catch {
      return c.json({ error: "Bad signature" }, 400);
    }
    if (event.type.startsWith("customer.subscription.")) {
      const sent = event.data.object as Stripe.Subscription;
      // Read the latest state, because events can arrive out of order.
      const subscription = await stripe.subscriptions.retrieve(sent.id);
      let userId: string | undefined = subscription.metadata?.user_id;
      if (!userId) {
        const customer = (await stripe.customers.retrieve(subscription.customer as string)) as { email?: string | null };
        // A deleted customer has no email.
        if (customer.email) {
          const { rows } = await pool.query(
            'SELECT id FROM "user" WHERE lower(email) = lower($1) AND "emailVerified"', [customer.email]);
          userId = rows[0]?.id;
        }
      }
      // A thrown error makes Stripe retry.
      if (userId) await saveSubscription(userId, subscription);
    }
    return c.json({ received: true });
  });

  // Everything below needs a signed-in user.
  app.use("*", async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "Please sign in again." }, 401);
    // Blocks other websites from acting with the visitor's cookie.
    const origin = c.req.header("origin");
    if (c.req.method !== "GET" && origin && new URL(origin).host !== new URL(c.req.url).host && origin !== SITE) {
      return c.json({ error: "Not allowed" }, 403);
    }
    c.set("user", session.user);
    await next();
  });

  app.get("/subscription", async (c) => {
    const { plan, limit, renewsAt, trialEndsAt } = await planFor(c.var.user.id);
    return c.json({ subscribed: plan !== "trial", plan, characterLimit: limit, subscriptionEnd: renewsAt, trialEndsAt });
  });

  app.get("/quota", async (c) => {
    const { plan, limit, since } = await planFor(c.var.user.id);
    const used = await charactersUsed(c.var.user.id, since);
    return c.json({ plan, used, quota: limit, remaining: Math.max(limit - used, 0) });
  });

  app.get("/usage", async (c) => {
    const { rows } = await pool.query(
      `SELECT to_char(usage_date, 'YYYY-MM-DD') AS usage_date, generation_count, characters_used
       FROM usage WHERE user_id = $1 ORDER BY usage_date DESC LIMIT 30`, [c.var.user.id]);
    return c.json(rows);
  });

  app.post("/speech", async (c) => {
    const { text, voice = "alloy", speed = 1, historyId, fullText, language = "en" } = (await c.req.json().catch(() => ({}))) as any;
    if (typeof text !== "string" || !text.trim() || text.length > MAX_TEXT) {
      return c.json({ error: `Text must be 1 to ${MAX_TEXT} characters.` }, 400);
    }
    if (!VOICES.includes(voice)) return c.json({ error: "Invalid voice" }, 400);
    if (typeof speed !== "number" || speed < 0.25 || speed > 4) return c.json({ error: "Invalid speed" }, 400);

    const userId = c.var.user.id;
    const { plan, limit, since } = await planFor(userId);
    // A lock per user, so parallel requests cannot pass the limit.
    const db = await pool.connect();
    let remaining: number;
    try {
      await db.query("BEGIN");
      await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [userId]);
      remaining = limit - (await charactersUsed(userId, since, db)) - text.length;
      if (remaining >= 0) {
        await db.query(
          `INSERT INTO usage (user_id, usage_date, generation_count, characters_used) VALUES ($1, CURRENT_DATE, 1, $2)
           ON CONFLICT (user_id, usage_date) DO UPDATE
           SET generation_count = usage.generation_count + 1, characters_used = usage.characters_used + $2`,
          [userId, text.length]);
      }
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally {
      db.release();
    }
    if (remaining < 0) {
      const error = plan === "trial"
        ? "Your free trial does not cover this. Choose Basic or Pro to continue."
        : "This is more than the characters left on your plan this month.";
      return c.json({ error }, 429);
    }

    let audio: Uint8Array;
    try {
      audio = await synthesize(text, voice, speed);
    } catch (error) {
      console.error(error);
      await pool.query(
        `UPDATE usage SET generation_count = GREATEST(generation_count - 1, 0),
         characters_used = GREATEST(characters_used - $2, 0) WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
        [userId, text.length]);
      return c.json({ error: "The voice service could not generate this audio. Please try again." }, 502);
    }

    // History is built here, part by part, so the browser never uploads audio.
    const bytes = Buffer.from(audio);
    let savedId = "";
    if (typeof historyId === "string" && historyId) {
      const updated = await pool.query(
        `UPDATE history SET audio = audio || $3::bytea
         WHERE id::text = $1 AND user_id = $2 AND octet_length(audio) + octet_length($3::bytea) <= $4 RETURNING id`,
        [historyId, userId, bytes, MAX_HISTORY_BYTES]);
      savedId = updated.rows[0]?.id ?? "";
    } else if (typeof fullText === "string" && bytes.length <= MAX_HISTORY_BYTES) {
      const inserted = await pool.query(
        `INSERT INTO history (user_id, text_snippet, full_text, voice, speed, language, audio)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [userId, fullText.slice(0, 100), fullText.slice(0, 50_000), voice, speed, String(language).slice(0, 10), bytes]);
      savedId = inserted.rows[0].id;
    }

    // Streamed, because a long part can be bigger than a normal function response allows.
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 65536) controller.enqueue(bytes.subarray(i, i + 65536));
        controller.close();
      },
    });
    return c.body(stream, 200, {
      "Content-Type": "audio/mpeg",
      "X-Remaining": String(remaining),
      "X-History-Id": savedId,
    });
  });

  app.get("/history", async (c) => {
    const { rows } = await pool.query(
      `SELECT id, text_snippet, voice, speed::float AS speed, language, created_at
       FROM history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`, [c.var.user.id]);
    return c.json(rows);
  });

  app.get("/history/:id/audio", async (c) => {
    const { rows } = await pool.query(
      "SELECT audio FROM history WHERE id::text = $1 AND user_id = $2", [c.req.param("id"), c.var.user.id]);
    if (!rows[0]) return c.json({ error: "Not found" }, 404);
    const bytes: Buffer = rows[0].audio;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    return c.body(stream, 200, { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" });
  });

  app.delete("/history/:id", async (c) => {
    await pool.query("DELETE FROM history WHERE id::text = $1 AND user_id = $2", [c.req.param("id"), c.var.user.id]);
    return c.json({ ok: true });
  });

  app.post("/checkout", async (c) => {
    if (!process.env.STRIPE_SECRET_KEY) return c.json({ error: "Payments are not set up yet." }, 503);
    const { priceId } = (await c.req.json().catch(() => ({}))) as any;
    if (!PRICES.includes(priceId)) return c.json({ error: "Unknown plan" }, 400);
    const user = c.var.user;
    const customer = await customerFor(user);
    // A second checkout would bill a subscriber twice, so send them to manage the plan they have.
    if (customer && (await planFor(user.id)).plan in LIMITS) {
      const portal = await stripeClient().billingPortal.sessions.create({ customer, return_url: SITE });
      return c.json({ url: portal.url });
    }
    const session = await stripeClient().checkout.sessions.create({
      customer,
      customer_email: customer ? undefined : user.email,
      client_reference_id: user.id,
      subscription_data: { metadata: { user_id: user.id } },
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      success_url: `${SITE}/?checkout=success`,
      cancel_url: `${SITE}/?checkout=canceled`,
    });
    return c.json({ url: session.url });
  });

  app.post("/portal", async (c) => {
    if (!process.env.STRIPE_SECRET_KEY) return c.json({ error: "Payments are not set up yet." }, 503);
    const customer = await customerFor(c.var.user);
    if (!customer) return c.json({ error: "No billing account found." }, 404);
    const session = await stripeClient().billingPortal.sessions.create({ customer, return_url: `${SITE}/` });
    return c.json({ url: session.url });
  });

  return app;
}
