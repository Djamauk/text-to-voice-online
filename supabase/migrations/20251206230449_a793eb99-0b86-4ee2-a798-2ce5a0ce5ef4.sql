-- Add INSERT policy to subscriptions table for defense-in-depth
CREATE POLICY "Users can insert their own subscription"
ON public.subscriptions
FOR INSERT
WITH CHECK (auth.uid() = user_id);