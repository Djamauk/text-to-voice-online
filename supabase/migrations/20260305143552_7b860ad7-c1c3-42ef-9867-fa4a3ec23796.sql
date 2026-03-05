
-- Create audio history table
CREATE TABLE public.tts_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  text_snippet TEXT NOT NULL,
  full_text TEXT NOT NULL,
  voice TEXT NOT NULL DEFAULT 'alloy',
  speed NUMERIC NOT NULL DEFAULT 1,
  language TEXT NOT NULL DEFAULT 'en',
  audio_base64 TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- RLS
ALTER TABLE public.tts_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own history"
  ON public.tts_history FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own history"
  ON public.tts_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own history"
  ON public.tts_history FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Index for fast lookups
CREATE INDEX idx_tts_history_user_created ON public.tts_history(user_id, created_at DESC);
