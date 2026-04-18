import { useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const WARNING_MS = 5 * 60 * 1000; // Show warning 5 minutes before logout
const ACTIVITY_EVENTS = ["mousedown", "keydown", "touchstart", "scroll"];

export const useSessionTimeout = (enabled: boolean = true) => {
  const { toast } = useToast();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const handleLogout = useCallback(async () => {
    toast({
      title: "Session Expired",
      description: "You have been logged out due to inactivity.",
      variant: "destructive",
    });
    await supabase.auth.signOut();
  }, [toast]);

  const showWarning = useCallback(() => {
    toast({
      title: "Session Expiring Soon",
      description: "You will be logged out in 5 minutes due to inactivity. Move your mouse or press any key to stay logged in.",
    });
  }, [toast]);

  const resetTimers = useCallback(() => {
    lastActivityRef.current = Date.now();

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    if (warningRef.current) {
      clearTimeout(warningRef.current);
    }

    warningRef.current = setTimeout(showWarning, TIMEOUT_MS - WARNING_MS);
    timeoutRef.current = setTimeout(handleLogout, TIMEOUT_MS);
  }, [handleLogout, showWarning]);

  useEffect(() => {
    if (!enabled) return;

    // Initialize timers
    resetTimers();

    // Add activity listeners
    const handleActivity = () => {
      const now = Date.now();
      // Debounce: only reset if more than 1 second since last activity
      if (now - lastActivityRef.current > 1000) {
        resetTimers();
      }
    };

    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (warningRef.current) {
        clearTimeout(warningRef.current);
      }
    };
  }, [enabled, resetTimers]);

  return { resetTimers };
};
