import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface QuotaInfo {
  has_subscription: boolean;
  plan?: string;
  used: number;
  quota: number;
  remaining: number;
}

export const useQuota = () => {
  const { user } = useAuth();
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchQuota = useCallback(async () => {
    if (!user) {
      setQuota(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc("get_user_quota", {
        p_user_id: user.id,
      });

      if (error) throw error;
      setQuota(data as unknown as QuotaInfo);
    } catch (error) {
      console.error("Error fetching quota:", error);
      setQuota(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchQuota();
  }, [fetchQuota]);

  return { quota, loading, refetchQuota: fetchQuota };
};
