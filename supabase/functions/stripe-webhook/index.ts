import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

// Map Stripe product IDs to subscription tiers
const PRODUCT_TIERS: Record<string, { plan: string; dailyQuota: number }> = {
  "prod_SicWsAP01VZBqB": { plan: "basic", dailyQuota: 20 },
  "prod_TYFDweWbwljLnd": { plan: "pro", dailyQuota: 50 },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const signature = req.headers.get("stripe-signature");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    
    if (!signature) {
      throw new Error("No stripe-signature header");
    }
    
    if (!webhookSecret) {
      throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
    }

    const body = await req.text();
    const event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    
    logStep("Webhook received", { type: event.type, id: event.id });

    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionChange(supabaseClient, stripe, subscription);
        break;
      }
      
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionCancelled(supabaseClient, stripe, subscription);
        break;
      }
      
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentFailed(supabaseClient, stripe, invoice);
        break;
      }
      
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentSucceeded(supabaseClient, stripe, invoice);
        break;
      }
      
      case "invoice.finalized": {
        const invoice = event.data.object as Stripe.Invoice;
        logStep("Invoice finalized", { invoiceId: invoice.id });
        break;
      }
      
      default:
        logStep("Unhandled event type", { type: event.type });
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});

async function getUserIdByEmail(
  supabaseClient: any,
  email: string
): Promise<string | null> {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id")
    .eq("email", email)
    .single();
  
  if (error || !data) {
    logStep("User not found by email", { email });
    return null;
  }
  return data.id;
}

async function handleSubscriptionChange(
  supabaseClient: any,
  stripe: Stripe,
  subscription: Stripe.Subscription
) {
  const customerId = subscription.customer as string;
  const customer = await stripe.customers.retrieve(customerId);
  
  if (customer.deleted) {
    logStep("Customer deleted, skipping");
    return;
  }
  
  const email = customer.email;
  if (!email) {
    logStep("Customer has no email", { customerId });
    return;
  }
  
  const userId = subscription.metadata?.user_id || await getUserIdByEmail(supabaseClient, email);
  if (!userId) return;
  
  const productId = subscription.items.data[0]?.price?.product as string;
  const paid = subscription.status === "active" || subscription.status === "trialing";
  const tierInfo = (paid && PRODUCT_TIERS[productId]) || { plan: "free", dailyQuota: 10 };
  const periodEnd = ((subscription.items.data[0] as any)?.current_period_end ?? (subscription as any).current_period_end);

  const { error } = await supabaseClient
    .from("subscriptions")
    .upsert({
      user_id: userId,
      plan: tierInfo.plan,
      status: "active",
      daily_quota: tierInfo.dailyQuota,
      expires_at: tierInfo.plan === "free" || !periodEnd ? null : new Date(periodEnd * 1000).toISOString(),
    }, { onConflict: "user_id" });

  // Throwing makes Stripe retry the event.
  if (error) throw new Error(`Error updating subscription: ${error.message}`);
  logStep("Subscription updated", { userId, plan: tierInfo.plan });
}

async function handleSubscriptionCancelled(
  supabaseClient: any,
  stripe: Stripe,
  subscription: Stripe.Subscription
) {
  const customerId = subscription.customer as string;
  const customer = await stripe.customers.retrieve(customerId);
  
  if (customer.deleted) return;
  
  const email = customer.email;
  if (!email) return;
  
  const userId = subscription.metadata?.user_id || await getUserIdByEmail(supabaseClient, email);
  if (!userId) return;
  
  // Revert to free plan
  const { error } = await supabaseClient
    .from("subscriptions")
    .upsert({
      user_id: userId,
      plan: "free",
      status: "active",
      daily_quota: 10,
      expires_at: null,
    }, { onConflict: "user_id" });
  
  if (error) throw new Error(`Error cancelling subscription: ${error.message}`);
  logStep("Subscription cancelled, reverted to free", { userId });
}

async function handlePaymentFailed(
  supabaseClient: any,
  stripe: Stripe,
  invoice: Stripe.Invoice
) {
  const customerId = invoice.customer as string;
  const customer = await stripe.customers.retrieve(customerId);
  
  if (customer.deleted) return;
  
  const email = customer.email;
  logStep("Payment failed", { email, invoiceId: invoice.id, amount: invoice.amount_due });
  
  // Could add email notification here in the future
}

async function handlePaymentSucceeded(
  supabaseClient: any,
  stripe: Stripe,
  invoice: Stripe.Invoice
) {
  const customerId = invoice.customer as string;
  const customer = await stripe.customers.retrieve(customerId);
  
  if (customer.deleted) return;
  
  const email = customer.email;
  logStep("Payment succeeded", { email, invoiceId: invoice.id, amount: invoice.amount_paid });
}
