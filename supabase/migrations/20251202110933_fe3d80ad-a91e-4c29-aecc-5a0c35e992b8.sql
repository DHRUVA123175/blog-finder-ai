-- Drop and recreate the admin view with SECURITY INVOKER to respect RLS policies
DROP VIEW IF EXISTS public.admin_user_stats;

CREATE OR REPLACE VIEW public.admin_user_stats
WITH (security_invoker=on)
AS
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