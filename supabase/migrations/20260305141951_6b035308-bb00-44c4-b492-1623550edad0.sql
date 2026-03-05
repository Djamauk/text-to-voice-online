CREATE POLICY "Users can insert their own usage"
ON public.tts_usage
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);