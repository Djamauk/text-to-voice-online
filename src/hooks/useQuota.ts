import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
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
      setQuota(await api<QuotaInfo>("/quota"));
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
