-- The active event date is the Personal Meet & Greet date used by CSV import.
-- Concert details: https://jkt48.com/news/pengumuman-mengenai-ayo-senyumlah-jkt48-15th-anniversary-concert
-- Meet & Greet details: https://jkt48.com/news/pengumuman-mengenai-ayo-senyumlah-jkt48-15th-anniversary-personal-meet-and-greet-event
with anniversary as (
  insert into public.events (name, event_date, venue, is_active)
  values (
    'Ayo Senyumlah: JKT48 15th Anniversary', '2026-12-20',
    'Convention Hall, Tunjungan Plaza 3, lantai 6, Surabaya', true
  )
  on conflict (name, event_date) do update set venue = excluded.venue, is_active = true
  returning id
)
insert into public.session_slots (event_id, source_key, group_name, ticket_type, session_label, member_name, lane_label)
select anniversary.id, 'cat-' || cat.number, 'JKT48', 'CAT', 'Konser', 'CAT ' || cat.number,
  case when cat.number in (4, 6, 7) then 'Tribun' end
from anniversary cross join generate_series(1, 7) as cat(number)
on conflict (event_id, group_name, ticket_type, source_key) do update set
  session_label = excluded.session_label,
  member_name = excluded.member_name,
  lane_label = excluded.lane_label,
  active = true;

