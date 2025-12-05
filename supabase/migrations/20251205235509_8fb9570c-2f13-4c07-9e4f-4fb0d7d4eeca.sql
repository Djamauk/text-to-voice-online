-- Add columns to tts_usage for better analytics
ALTER TABLE public.tts_usage 
ADD COLUMN IF NOT EXISTS voice_used text,
ADD COLUMN IF NOT EXISTS speed_used numeric;

-- Create an index for faster analytics queries
CREATE INDEX IF NOT EXISTS idx_tts_usage_user_date ON public.tts_usage(user_id, usage_date DESC);