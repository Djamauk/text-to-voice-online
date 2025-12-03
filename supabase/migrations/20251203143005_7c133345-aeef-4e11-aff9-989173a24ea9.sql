-- Create enum for subscription plans
CREATE TYPE public.subscription_plan AS ENUM ('free', 'pro', 'enterprise');

-- Create enum for subscription status
CREATE TYPE public.subscription_status AS ENUM ('active', 'cancelled', 'expired');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create subscriptions table
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  plan subscription_plan NOT NULL DEFAULT 'free',
  status subscription_status NOT NULL DEFAULT 'active',
  daily_quota INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Create TTS usage tracking table
CREATE TABLE public.tts_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  generation_count INTEGER NOT NULL DEFAULT 0,
  characters_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, usage_date)
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tts_usage ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = id);

-- RLS Policies for subscriptions
CREATE POLICY "Users can view their own subscription"
ON public.subscriptions FOR SELECT
USING (auth.uid() = user_id);

-- RLS Policies for tts_usage
CREATE POLICY "Users can view their own usage"
ON public.tts_usage FOR SELECT
USING (auth.uid() = user_id);

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create profile
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  
  -- Create free subscription
  INSERT INTO public.subscriptions (user_id, plan, status, daily_quota)
  VALUES (NEW.id, 'free', 'active', 10);
  
  RETURN NEW;
END;
$$;

-- Trigger to create profile and subscription on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to check and increment usage (called from edge function)
CREATE OR REPLACE FUNCTION public.check_and_increment_usage(
  p_user_id UUID,
  p_characters INTEGER
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subscription RECORD;
  v_usage RECORD;
  v_result JSON;
BEGIN
  -- Get user's subscription
  SELECT * INTO v_subscription
  FROM public.subscriptions
  WHERE user_id = p_user_id AND status = 'active';
  
  IF NOT FOUND THEN
    RETURN json_build_object(
      'allowed', false,
      'error', 'No active subscription found'
    );
  END IF;
  
  -- Get or create today's usage record
  INSERT INTO public.tts_usage (user_id, usage_date, generation_count, characters_used)
  VALUES (p_user_id, CURRENT_DATE, 0, 0)
  ON CONFLICT (user_id, usage_date) DO NOTHING;
  
  SELECT * INTO v_usage
  FROM public.tts_usage
  WHERE user_id = p_user_id AND usage_date = CURRENT_DATE;
  
  -- Check if user has exceeded daily quota
  IF v_usage.generation_count >= v_subscription.daily_quota THEN
    RETURN json_build_object(
      'allowed', false,
      'error', 'Daily quota exceeded',
      'used', v_usage.generation_count,
      'quota', v_subscription.daily_quota
    );
  END IF;
  
  -- Increment usage
  UPDATE public.tts_usage
  SET 
    generation_count = generation_count + 1,
    characters_used = characters_used + p_characters,
    updated_at = now()
  WHERE user_id = p_user_id AND usage_date = CURRENT_DATE;
  
  RETURN json_build_object(
    'allowed', true,
    'used', v_usage.generation_count + 1,
    'quota', v_subscription.daily_quota,
    'remaining', v_subscription.daily_quota - v_usage.generation_count - 1
  );
END;
$$;

-- Function to get user's current usage and quota
CREATE OR REPLACE FUNCTION public.get_user_quota(p_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subscription RECORD;
  v_usage RECORD;
BEGIN
  -- Get user's subscription
  SELECT * INTO v_subscription
  FROM public.subscriptions
  WHERE user_id = p_user_id AND status = 'active';
  
  IF NOT FOUND THEN
    RETURN json_build_object(
      'has_subscription', false,
      'used', 0,
      'quota', 0,
      'remaining', 0
    );
  END IF;
  
  -- Get today's usage
  SELECT * INTO v_usage
  FROM public.tts_usage
  WHERE user_id = p_user_id AND usage_date = CURRENT_DATE;
  
  IF NOT FOUND THEN
    RETURN json_build_object(
      'has_subscription', true,
      'plan', v_subscription.plan,
      'used', 0,
      'quota', v_subscription.daily_quota,
      'remaining', v_subscription.daily_quota
    );
  END IF;
  
  RETURN json_build_object(
    'has_subscription', true,
    'plan', v_subscription.plan,
    'used', v_usage.generation_count,
    'quota', v_subscription.daily_quota,
    'remaining', v_subscription.daily_quota - v_usage.generation_count
  );
END;
$$;

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tts_usage_updated_at
  BEFORE UPDATE ON public.tts_usage
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();