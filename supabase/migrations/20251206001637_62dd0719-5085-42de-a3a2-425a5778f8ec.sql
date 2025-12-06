-- Add INSERT policy to profiles table for defense-in-depth
CREATE POLICY "Users can insert their own profile"
ON public.profiles
FOR INSERT
WITH CHECK (auth.uid() = id);