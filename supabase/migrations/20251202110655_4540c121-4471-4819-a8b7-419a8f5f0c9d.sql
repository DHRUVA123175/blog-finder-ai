-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- RLS Policies for user_roles table
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Create admin view for user statistics
CREATE OR REPLACE VIEW public.admin_user_stats AS
SELECT 
  p.user_id,
  p.email,
  p.created_at as joined_at,
  COUNT(DISTINCT sh.id) as total_searches,
  COUNT(DISTINCT b.id) as total_bookmarks,
  MAX(sh.created_at) as last_search_date,
  COALESCE(ARRAY_AGG(DISTINCT ur.role) FILTER (WHERE ur.role IS NOT NULL), ARRAY[]::app_role[]) as roles
FROM public.profiles p
LEFT JOIN public.search_history sh ON sh.user_id = p.user_id
LEFT JOIN public.bookmarks b ON b.user_id = p.user_id
LEFT JOIN public.user_roles ur ON ur.user_id = p.user_id
GROUP BY p.user_id, p.email, p.created_at;

-- RLS for admin view
CREATE POLICY "Only admins can view user stats"
ON public.profiles
FOR SELECT
USING (public.has_role(auth.uid(), 'admin') OR auth.uid() = user_id);