import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface SubscriptionInfo {
  subscribed: boolean;
  plan: string;
  characterLimit: number;
  productId: string | null;
  subscriptionEnd: string | null;
}

export const useSubscription = () => {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const checkSubscription = useCallback(async () => {
    if (!user) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      const data = await api("/subscription");
      setSubscription({
        subscribed: data.subscribed,
        plan: data.plan,
        characterLimit: data.characterLimit,
        productId: null,
        subscriptionEnd: data.subscriptionEnd,
      });
    } catch (error) {
      console.error("Error checking subscription:", error);
      setSubscription({
        subscribed: false,
        plan: "trial",
        characterLimit: 10000,
        productId: null,
        subscriptionEnd: null,
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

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
