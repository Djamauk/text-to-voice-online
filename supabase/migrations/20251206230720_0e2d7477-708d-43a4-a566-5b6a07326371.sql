-- Add UPDATE policy to subscriptions table for defense-in-depth
CREATE POLICY "Users can update their own subscription"
ON public.subscriptions
FOR UPDATE
USING (auth.uid() = user_id);