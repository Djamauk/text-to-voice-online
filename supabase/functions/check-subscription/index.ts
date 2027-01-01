import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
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

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    logStep("Stripe key verified");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    logStep("Authorization header found");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    
    const downgrade = () => supabaseClient.from("subscriptions")
      .update({ plan: "free", status: "active", daily_quota: 10, expires_at: null })
      .eq("user_id", user.id).in("plan", ["basic", "pro"]);

    if (customers.data.length === 0) {
      await downgrade();
      logStep("No customer found, returning unsubscribed state");
      return new Response(JSON.stringify({ 
        subscribed: false,
        plan: "free",
        dailyQuota: 10
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Found Stripe customer", { customerId });

    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "active",
      limit: 1,
    });

    const hasActiveSub = subscriptions.data.length > 0;
    let plan = "free";
    let dailyQuota = 10;
    let subscriptionEnd = null;
    let productId = null;

    if (hasActiveSub) {
      const subscription = subscriptions.data[0];
      subscriptionEnd = new Date(subscription.items.data[0].current_period_end * 1000).toISOString();
      productId = subscription.items.data[0].price.product as string;
      
      const tierInfo = PRODUCT_TIERS[productId];
      if (tierInfo) {
        plan = tierInfo.plan;
        dailyQuota = tierInfo.dailyQuota;
      }
      
      logStep("Active subscription found", { 
        subscriptionId: subscription.id, 
        productId,
        plan,
        dailyQuota,
        endDate: subscriptionEnd 
      });

      // Update the subscription in Supabase
      const { error: updateError } = await supabaseClient
        .from("subscriptions")
        .upsert({
          user_id: user.id,
          plan: plan,
          status: "active",
          daily_quota: dailyQuota,
          expires_at: subscriptionEnd,
        }, { onConflict: "user_id" });

      if (updateError) {
        logStep("Error updating subscription", { error: updateError.message });
      } else {
        logStep("Subscription updated in database");
      }
    } else {
      logStep("No active subscription found");
      await downgrade();
    }

    return new Response(JSON.stringify({
      subscribed: hasActiveSub,
      plan,
      dailyQuota,
      productId,
      subscriptionEnd
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
