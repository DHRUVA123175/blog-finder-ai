-- Create search_history table to track user searches
CREATE TABLE public.search_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  results JSONB,
  agent_reasoning JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;

-- Anyone can view search history (public app)
CREATE POLICY "Anyone can view search history"
  ON public.search_history
  FOR SELECT
  USING (true);

-- Anyone can insert search queries
CREATE POLICY "Anyone can create searches"
  ON public.search_history
  FOR INSERT
  WITH CHECK (true);

-- Anyone can update their searches
CREATE POLICY "Anyone can update searches"
  ON public.search_history
  FOR UPDATE
  USING (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_search_history_updated_at
  BEFORE UPDATE ON public.search_history
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_search_history_created_at ON public.search_history(created_at DESC);
CREATE INDEX idx_search_history_status ON public.search_history(status);