-- Initial timetable from the public JKT48 /bonus endpoints, retrieved 2026-11-30.
-- Apply after schema.sql and seed-anniversary.sql on the anniversary project.
-- Keep a previously synchronized timetable when this seed is run again.
begin;

insert into public.event_sources (event_id, group_name, ticket_type, exclusive_code, purchase_url)
select event.id, 'JKT48', source.ticket_type, source.code,
  'https://jkt48.com/purchase/exclusive?code=' || source.code
from public.events as event
cross join (values ('2-Shot', 'EX3B84'), ('Meet & Greet', 'EX49CD')) as source(ticket_type, code)
where event.name = 'Ayo Senyumlah: JKT48 15th Anniversary'
  and event.event_date = date '2026-12-20' and event.is_active
on conflict (event_id, group_name, ticket_type) do nothing;

do $$
declare
  source public.event_sources%rowtype;
  snapshot jsonb;
  slots jsonb;
begin
  for source in
    select s.*
    from public.event_sources as s
    join public.events as e on e.id = s.event_id
    where e.name = 'Ayo Senyumlah: JKT48 15th Anniversary'
      and e.event_date = date '2026-12-20' and e.is_active
      and s.group_name = 'JKT48' and s.last_success_at is null
      and (s.ticket_type, s.exclusive_code) in (('2-Shot', 'EX3B84'), ('Meet & Greet', 'EX49CD'))
    for update of s
  loop
    with groups as (
      select *
      from (values
        (1, array['Abigail Rachel', 'Adeline Wijaya', 'Anindya Ramadhani', 'Aurellia', 'Aurhel Alana', 'Catherina Vallencia', 'Celline Thefani', 'Cynthia Yaputera', 'Dena Natalia', 'Desy Natalia', 'Fritzy Rosmerian', 'Jazzlyn Trisha', 'Hillary Abigail', 'Oline Manuel', 'Shabilqis Naila']),
        (2, array['Angelina Christy', 'Cornelia Vanisa', 'Febriola Sinambela', 'Feni Fitriyanti', 'Fiony Alveria', 'Freya Jayawardana', 'Mutiara Azzahra', 'Gita Sekar Andarini', 'Lulu Salsabila', 'Marsha Lenathea', 'Helisma Putri', 'Indah Cahya', 'Jessica Chandra', 'Jesslyn Elly', 'Kathrina Irene']),
        (3, array['Greesella Adhalia', 'Grace Octaviani', 'Michelle Alexandra', 'Gabriela Abigail', 'Michelle Levia', 'Nayla Suji', 'Nina Tutachia', 'Raisha Syifa', 'Victoria Kimberly', 'Ribka Budiman', 'Hagia Sopia', 'Jacqueline Immanuela', 'Jemima Evodie', 'Bong Aprilli', 'Astrella Virgiananda']),
        (4, array['Nur Intan', 'Mikaela Kusjanto', 'Humaira Ramadhani', 'Afera Thalia', 'Heidi Suyangga', 'Carissa Dini', 'Ralyne Van Irwan', 'Christabella Bonita', 'Sona Kalyana', 'Fatimah Azzahra', 'Putry Jazyta', 'Fahira Putri', 'Maxine Faye'])
      ) as lineup(number, members)
    ),
    sessions as (
      select schedule.number, schedule.start_time, schedule.end_time, g.members
      from (values
        (1, '12:00:00', '13:30:00', 3),
        (2, '13:30:00', '15:00:00', 4),
        (3, '15:00:00', '16:30:00', 1),
        (4, '16:30:00', '18:00:00', 2)
      ) as schedule(number, start_time, end_time, meet_group)
      join groups as g on g.number = case when source.ticket_type = '2-Shot' then schedule.number else schedule.meet_group end
    ),
    lanes as (
      select s.number, m.name, m.lane
      from sessions as s
      cross join unnest(s.members) with ordinality as m(name, lane)
    )
    select
      jsonb_build_object('data', (
        select jsonb_agg(jsonb_build_object(
          'date', '2026-12-20',
          'label', 'Sesi ' || s.number,
          'start_time', s.start_time,
          'end_time', s.end_time,
          'session_members', (
            select jsonb_agg(jsonb_build_object('member_name', l.name, 'label', 'Jalur ' || l.lane) order by l.lane)
            from lanes as l where l.number = s.number
          )
        ) order by s.number)
        from sessions as s
      )),
      (select jsonb_agg(jsonb_build_object(
        -- Match the fallback keys used by parseBonusPayload for these sources.
        'source_key', 'sesi-' || l.number || ':' || regexp_replace(lower(l.name), '[^a-z0-9]+', '-', 'g'),
        'session_label', 'Sesi ' || l.number,
        'member_name', l.name,
        'lane_label', 'Jalur ' || l.lane
      ) order by l.number, l.lane) from lanes as l)
    into snapshot, slots;

    perform public.sync_event_source(source.id, snapshot, slots);
    update public.event_sources
    set sync_status = 'success', last_success_at = statement_timestamp(), sync_error = null
    where id = source.id;
  end loop;
end;
$$;

commit;

