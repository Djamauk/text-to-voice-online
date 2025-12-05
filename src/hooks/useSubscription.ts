import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface SubscriptionInfo {
  subscribed: boolean;
  plan: string;
  dailyQuota: number;
  productId: string | null;
  subscriptionEnd: string | null;
}

export const useSubscription = () => {
  const { user, session } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const checkSubscription = useCallback(async () => {
    if (!session?.access_token) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/check-subscription`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to check subscription");
      }

      const data = await response.json();
      setSubscription({
        subscribed: data.subscribed,
        plan: data.plan,
        dailyQuota: data.dailyQuota,
        productId: data.productId,
        subscriptionEnd: data.subscriptionEnd,
      });
    } catch (error) {
      console.error("Error checking subscription:", error);
      setSubscription({
        subscribed: false,
        plan: "free",
        dailyQuota: 10,
        productId: null,
        subscriptionEnd: null,
      });
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    checkSubscription();
  }, [checkSubscription]);

  // Refresh subscription every minute
  useEffect(() => {
    const interval = setInterval(() => {
      checkSubscription();
    }, 60000);

    return () => clearInterval(interval);
  }, [checkSubscription]);

  return { subscription, loading, refetchSubscription: checkSubscription };
};
