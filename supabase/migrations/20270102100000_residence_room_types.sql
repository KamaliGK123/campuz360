-- RES-07: Room types catalog, nullable room_type_id, nullable room capacity (no default),
-- soft deactivation flags on buildings/rooms, RLS, and least-privilege grants.
-- Existing allocations, maintenance history, and legacy capacity values are preserved.

create table if not exists public.residence_room_types (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists residence_room_types_name_lower_uidx
  on public.residence_room_types (lower(name));

insert into public.residence_room_types (name)
values ('Conference Room'), ('Auditorium'), ('Classroom')
on conflict do nothing;

alter table public.residence_buildings
  add column if not exists is_active boolean not null default true;

alter table public.residence_rooms
  add column if not exists is_active boolean not null default true,
  add column if not exists room_type_id uuid references public.residence_room_types (id) on delete restrict;

alter table public.residence_rooms
  alter column capacity drop default,
  alter column capacity drop not null;

-- Prevent assigning an inactive room type on insert or reclassification while
-- preserving existing rooms if their previously assigned type is deactivated later.
create or replace function public.enforce_active_room_type()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_active boolean;
begin
  if new.room_type_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.room_type_id is not distinct from old.room_type_id then
    return new;
  end if;
  select rt.is_active into v_active
  from public.residence_room_types rt
  where rt.id = new.room_type_id;
  if v_active is not true then
    raise exception 'Selected room type is inactive or does not exist'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_active_room_type on public.residence_rooms;
create trigger trg_enforce_active_room_type
  before insert or update of room_type_id on public.residence_rooms
  for each row execute function public.enforce_active_room_type();

alter table public.residence_room_types enable row level security;

drop policy if exists "room_types_select" on public.residence_room_types;
create policy "room_types_select"
  on public.residence_room_types for select to authenticated
  using (true);

drop policy if exists "room_types_admin" on public.residence_room_types;
create policy "room_types_admin"
  on public.residence_room_types for all to authenticated
  using (public.has_permission(auth.uid(), 'residence.admin') is true)
  with check (public.has_permission(auth.uid(), 'residence.admin') is true);

-- Soft-deactivation only: no DELETE privileges granted on room types, buildings, or rooms.
grant select, insert, update on table public.residence_room_types to authenticated;
grant update on table public.residence_buildings to authenticated;
