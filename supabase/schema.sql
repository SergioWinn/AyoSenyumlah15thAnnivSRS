begin;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date date not null,
  venue text,
  is_active boolean not null default false,
  unique (name, event_date)
);

create unique index events_one_active on public.events (is_active) where is_active;

create table public.event_sources (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id),
  group_name text not null,
  ticket_type text not null check (ticket_type in ('2-Shot', 'Meet & Greet')),
  exclusive_code text not null,
  purchase_url text,
  sync_status text not null default 'pending',
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  sync_error text,
  payload jsonb,
  unique (event_id, group_name, ticket_type)
);

create table public.session_slots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id),
  source_id uuid references public.event_sources (id),
  source_key text not null,
  group_name text not null,
  ticket_type text not null check (ticket_type in ('2-Shot', 'Meet & Greet', 'CAT')),
  session_label text not null,
  member_name text not null,
  lane_label text,
  active boolean not null default true,
  check ((ticket_type = 'CAT') = (source_id is null)),
  unique (event_id, group_name, ticket_type, source_key)
);

create index session_slots_source on public.session_slots (source_id);

create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.session_slots (id),
  participant_name text not null check (char_length(btrim(participant_name)) between 2 and 40),
  participant_name_key text generated always as (lower(btrim(participant_name))) stored,
  unique (slot_id, participant_name_key)
);

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.events enable row level security;
alter table public.event_sources enable row level security;
alter table public.session_slots enable row level security;
alter table public.schedules enable row level security;
alter table public.admin_users enable row level security;

revoke all on public.events, public.event_sources, public.session_slots, public.schedules, public.admin_users
  from anon, authenticated;
grant select on public.events, public.session_slots, public.schedules to anon, authenticated;
grant all on public.events, public.event_sources, public.session_slots, public.schedules, public.admin_users
  to service_role;

create policy "Read active events" on public.events for select to anon, authenticated
  using (is_active);

create policy "Read active slots" on public.session_slots for select to anon, authenticated
  using (active and exists (select 1 from public.events where id = event_id and is_active));

create policy "Read schedules for visible slots" on public.schedules for select to anon, authenticated
  using (exists (select 1 from public.session_slots where id = slot_id));

create function public.sync_event_source(p_source_id uuid, p_payload jsonb, p_slots jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  source public.event_sources%rowtype;
begin
  select * into strict source from public.event_sources where id = p_source_id for update;
  if jsonb_typeof(p_slots) is distinct from 'array' or jsonb_array_length(p_slots) = 0 then
    raise exception 'Snapshot has no slots';
  end if;

  insert into public.session_slots (
    event_id, source_id, source_key, group_name, ticket_type, session_label, member_name, lane_label
  )
  select source.event_id, source.id, slot.source_key, source.group_name, source.ticket_type,
    slot.session_label, slot.member_name, slot.lane_label
  from jsonb_to_recordset(p_slots) as slot(source_key text, session_label text, member_name text, lane_label text)
  on conflict (event_id, group_name, ticket_type, source_key) do update set
    session_label = excluded.session_label,
    member_name = excluded.member_name,
    lane_label = excluded.lane_label,
    active = true;

  update public.session_slots as slot set active = false
  where slot.source_id = source.id and slot.active
    and not exists (
      select 1 from jsonb_array_elements(p_slots) as item where item->>'source_key' = slot.source_key
    );

  update public.event_sources set payload = p_payload where id = source.id;
end;
$$;

revoke all on function public.sync_event_source(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.sync_event_source(uuid, jsonb, jsonb) to service_role;

commit;

