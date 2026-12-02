-- Read-only. The result only contains the course catalog.
-- It emits MySQL inserts using UTF-8 hexadecimal literals so the text stays exact.
select
  'INSERT INTO courses (id,title,description,price_ars,active,created_at) VALUES ('
  || quote_literal(id::text) || ','
  || 'CONVERT(X''' || encode(convert_to(title, 'UTF8'), 'hex') || ''' USING utf8mb4),'
  || case when description is null then 'NULL'
     else 'CONVERT(X''' || encode(convert_to(description, 'UTF8'), 'hex') || ''' USING utf8mb4)' end
  || ',' || price_ars::text || ',' || case when active then '1' else '0' end || ','
  || quote_literal(to_char(created_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US'))
  || ');' as mysql_insert
from public.courses
order by created_at, id;
