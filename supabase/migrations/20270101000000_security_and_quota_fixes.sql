-- Users must never be able to change their own plan, quota, usage or profile email.
DROP POLICY IF EXISTS "Users can insert their own subscription" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can update their own subscription" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can insert their own usage" ON public.tts_usage;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- The Basic plan was missing from the enum, so saving a Basic subscription failed.
ALTER TYPE public.subscription_plan ADD VALUE IF NOT EXISTS 'basic';

CREATE OR REPLACE FUNCTION public.check_and_increment_usage(p_user_id UUID, p_characters INTEGER)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_quota INTEGER;
  v_count INTEGER;
BEGIN
  SELECT daily_quota INTO v_quota FROM public.subscriptions
  WHERE user_id = p_user_id AND status = 'active'
    AND (expires_at IS NULL OR expires_at > now() - interval '3 days');
  v_quota := COALESCE(v_quota, 10);

  INSERT INTO public.tts_usage (user_id, usage_date) VALUES (p_user_id, CURRENT_DATE)
  ON CONFLICT (user_id, usage_date) DO NOTHING;

  -- Single statement, so parallel requests cannot pass the limit.
  UPDATE public.tts_usage
  SET generation_count = generation_count + 1,
      characters_used = characters_used + GREATEST(p_characters, 0),
      updated_at = now()
  WHERE user_id = p_user_id AND usage_date = CURRENT_DATE AND generation_count < v_quota
  RETURNING generation_count INTO v_count;

  IF v_count IS NULL THEN
    RETURN json_build_object('allowed', false, 'error', 'Daily quota exceeded', 'used', v_quota, 'quota', v_quota);
  END IF;
  RETURN json_build_object('allowed', true, 'used', v_count, 'quota', v_quota, 'remaining', v_quota - v_count);
END; $$;

-- Give the generation back when the voice provider fails.
CREATE OR REPLACE FUNCTION public.refund_usage(p_user_id UUID, p_characters INTEGER)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.tts_usage
  SET generation_count = GREATEST(generation_count - 1, 0),
      characters_used = GREATEST(characters_used - p_characters, 0)
  WHERE user_id = p_user_id AND usage_date = CURRENT_DATE;
$$;

CREATE OR REPLACE FUNCTION public.get_user_quota(p_user_id UUID)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan TEXT;
  v_quota INTEGER;
  v_used INTEGER;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT plan::text, daily_quota INTO v_plan, v_quota FROM public.subscriptions
  WHERE user_id = p_user_id AND status = 'active'
    AND (expires_at IS NULL OR expires_at > now() - interval '3 days');
  v_quota := COALESCE(v_quota, 10);
  SELECT generation_count INTO v_used FROM public.tts_usage
  WHERE user_id = p_user_id AND usage_date = CURRENT_DATE;
  v_used := COALESCE(v_used, 0);
  RETURN json_build_object('has_subscription', true, 'plan', COALESCE(v_plan, 'free'),
    'used', v_used, 'quota', v_quota, 'remaining', GREATEST(v_quota - v_used, 0));
END; $$;

-- Only the server may count or refund usage.
REVOKE EXECUTE ON FUNCTION public.check_and_increment_usage(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refund_usage(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_usage(UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_usage(UUID, INTEGER) TO service_role;

-- Anyone who was cancelled or past due was left with no free generations.
UPDATE public.subscriptions SET plan = 'free', status = 'active', daily_quota = 10, expires_at = NULL
WHERE status <> 'active';

-- Cache for the six voice samples.
INSERT INTO storage.buckets (id, name, public) VALUES ('voice-previews', 'voice-previews', false)
ON CONFLICT (id) DO NOTHING;
