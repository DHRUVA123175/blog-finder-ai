-- Drop the existing view
DROP VIEW IF EXISTS public.admin_user_stats;

-- Create a secure function that only admins can execute
CREATE OR REPLACE FUNCTION public.get_admin_user_stats()
RETURNS TABLE (
  user_id uuid,
  email text,
  joined_at timestamp with time zone,
  total_searches bigint,
  total_bookmarks bigint,
  last_search_date timestamp with time zone,
  roles text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    p.user_id,
    p.email,
    p.created_at as joined_at,
    COALESCE((SELECT COUNT(*) FROM search_history sh WHERE sh.user_id = p.user_id), 0) as total_searches,
    COALESCE((SELECT COUNT(*) FROM bookmarks b WHERE b.user_id = p.user_id), 0) as total_bookmarks,
    (SELECT MAX(created_at) FROM search_history sh WHERE sh.user_id = p.user_id) as last_search_date,
    COALESCE(ARRAY(SELECT ur.role::text FROM user_roles ur WHERE ur.user_id = p.user_id), ARRAY[]::text[]) as roles
  FROM profiles p
  WHERE public.has_role(auth.uid(), 'admin')
$$;