-- Add subscription_type to search_history table
ALTER TABLE public.search_history
ADD COLUMN subscription_type text NOT NULL DEFAULT 'free' CHECK (subscription_type IN ('free', 'paid'));