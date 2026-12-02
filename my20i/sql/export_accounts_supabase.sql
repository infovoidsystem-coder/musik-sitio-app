-- Export these results as a private CSV for bin/import-accounts.php.
-- Run as the owner in Supabase SQL Editor. No passwords or tokens are exported.
SELECT u.id, u.email,
       COALESCE(p.role::text, 'student') AS role,
       to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') AS created_at,
       p.full_name, p.artist_name, p.avatar_url, p.phone, p.document_number,
       p.birth_date, p.address, p.emergency_contact, p.current_course, p.membership_label,
       p.account_status, p.admin_notes, p.access_mode,
       to_char(p.access_ends_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') AS access_ends_at,
       p.content_enabled, p.club_admission
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE u.email IS NOT NULL
ORDER BY u.id;
