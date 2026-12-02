-- Execute in the Supabase SQL Editor. Only counts are returned.
-- A NULL row count indicates the table is not installed on the source.
WITH inventory(schema_name, table_name) AS (
  VALUES
    ('auth','users'),
    ('public','profiles'), ('public','courses'), ('public','course_groups'),
    ('public','enrollments'), ('public','club_content'),
    ('public','membership_plans'), ('public','memberships'),
    ('public','events'), ('public','reservations'), ('public','club_bookings'),
    ('public','member_notifications'), ('public','member_deliveries'), ('public','member_downloads'),
    ('public','track_submissions'), ('public','payments'), ('public','loyalty_rewards'),
    ('public','loyalty_point_events'), ('public','user_rewards'),
    ('public','billing_invoices'), ('public','billing_events'), ('public','billing_settings'),
    ('public','billing_audit_log'), ('storage','objects')
)
SELECT schema_name, table_name,
  CASE
    WHEN to_regclass(format('%I.%I', schema_name, table_name)) IS NOT NULL
    THEN (xpath('/table/row/row_count/text()', query_to_xml(
      format('SELECT count(*) AS row_count FROM %I.%I', schema_name, table_name),
      false, false, ''
    )))[1]::text::bigint
  END AS row_count
FROM inventory
ORDER BY schema_name, table_name;
