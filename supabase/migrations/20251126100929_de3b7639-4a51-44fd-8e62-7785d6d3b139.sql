-- Add user_id column to search_history table
ALTER TABLE public.search_history 
ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Drop existing permissive policies
DROP POLICY IF EXISTS "Anyone can view search history" ON public.search_history;
DROP POLICY IF EXISTS "Anyone can create searches" ON public.search_history;
DROP POLICY IF EXISTS "Anyone can update searches" ON public.search_history;

-- Create user-specific RLS policies
CREATE POLICY "Users can view their own search history" 
ON public.search_history 
FOR SELECT 
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own searches" 
ON public.search_history 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own searches" 
ON public.search_history 
FOR UPDATE 
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own searches" 
ON public.search_history 
FOR DELETE 
TO authenticated
USING (auth.uid() = user_id);