-- MampfZettel: isolated households, atomic versioned snapshots and private recipe images.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users(id),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  created_at timestamptz not null default now()
);
create index households_owner_idx on public.households(owner_id);
create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  role text not null check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id), unique (user_id)
);
create table public.household_snapshots (
  household_id uuid primary key references public.households(id) on delete cascade,
  version bigint not null default 0 check (version >= 0),
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint snapshot_shape check (
    state @> '{"schemaVersion":1}'::jsonb
    and state ?& array['shopping','recipes','favorites','plan','shoppingCategories','recipeCategories']
    and jsonb_typeof(state->'shopping') = 'array' and jsonb_typeof(state->'recipes') = 'array'
    and jsonb_typeof(state->'favorites') = 'array' and jsonb_typeof(state->'plan') = 'array'
    and jsonb_typeof(state->'shoppingCategories') = 'array' and jsonb_typeof(state->'recipeCategories') = 'array'
    and octet_length(state::text) < 10000000
  )
);
create table public.kitchen_operations (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index kitchen_operations_household_idx on public.kitchen_operations(household_id);
create index kitchen_operations_user_idx on public.kitchen_operations(user_id);

create function private.is_member(p_household uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.household_members where household_id = p_household and user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_member(uuid) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_snapshots enable row level security;
alter table public.kitchen_operations enable row level security;
create policy household_read on public.households for select to authenticated using ((select private.is_member(id)));
create policy members_read on public.household_members for select to authenticated using ((select private.is_member(household_id)));
create policy snapshot_read on public.household_snapshots for select to authenticated using ((select private.is_member(household_id)));
create policy snapshot_update on public.household_snapshots for update to authenticated using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
create policy operations_read on public.kitchen_operations for select to authenticated using ((select private.is_member(household_id)));
create policy operations_insert on public.kitchen_operations for insert to authenticated with check ((select auth.uid()) = user_id and (select private.is_member(household_id)));
revoke all on public.households, public.household_members, public.household_snapshots, public.kitchen_operations from anon, authenticated;
grant select on public.households, public.household_members, public.household_snapshots, public.kitchen_operations to authenticated;
grant update on public.household_snapshots to authenticated;
grant insert on public.kitchen_operations to authenticated;

-- Definer entry points live outside exposed schemas, check the caller and have fixed search paths.
create function private.create_household(p_name text, p_display_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Bitte zuerst anmelden.'; end if;
  if exists(select 1 from public.household_members where user_id = v_uid) then raise exception 'Du gehörst bereits zu einem Haushalt.'; end if;
  insert into public.households(name, owner_id) values (btrim(p_name), v_uid) returning id into v_id;
  insert into public.household_members(household_id, user_id, display_name, role) values (v_id, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), 'Mampf-Fan'),80), 'owner');
  insert into public.household_snapshots(household_id, state) values (v_id,
    '{"schemaVersion":1,"shopping":[],"recipes":[],"favorites":[],"plan":[],"shoppingCategories":["Obst & Gemüse","Kühlregal","Vorrat","Fleisch & Fisch","Getränke","Sonstiges"],"recipeCategories":["Schnell & einfach","Vegetarisch","Pasta","Fleisch","Fisch","Suppen","Salate","Desserts","Sonstiges"]}'::jsonb);
  return v_id;
end;
$$;
create function private.join_household(p_code text, p_display_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_household public.households;
begin
  if v_uid is null then raise exception 'Bitte zuerst anmelden.'; end if;
  select * into v_household from public.households where invite_code = upper(regexp_replace(p_code, '[^a-zA-Z0-9]', '', 'g')) for update;
  if not found then raise exception 'Dieser Einladungscode wurde nicht gefunden.'; end if;
  if exists(select 1 from public.household_members where user_id = v_uid and household_id <> v_household.id) then raise exception 'Bitte verlasse zuerst deinen bisherigen Haushalt.'; end if;
  if (select count(*) from public.household_members where household_id = v_household.id) >= 20 then raise exception 'Dieser Haushalt ist bereits voll.'; end if;
  insert into public.household_members(household_id,user_id,display_name,role) values(v_household.id,v_uid,left(coalesce(nullif(btrim(p_display_name),''),'Mampf-Fan'),80),'member') on conflict (user_id) do nothing;
  return v_household.id;
end;
$$;
create function private.leave_household() returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_owner uuid; v_next uuid;
begin
  if v_uid is null then raise exception 'Bitte zuerst anmelden.'; end if;
  select household_id into v_id from public.household_members where user_id = v_uid;
  if v_id is null then return; end if;
  select owner_id into v_owner from public.households where id = v_id for update;
  select user_id into v_next from public.household_members where household_id=v_id and user_id<>v_uid order by joined_at limit 1;
  if v_next is null then raise exception 'Du bist die letzte Person im Haushalt. Lade zuerst eine weitere Person ein; deine Rezepte bleiben so erhalten.'; end if;
  if v_owner=v_uid then
    update public.households set owner_id=v_next where id=v_id;
    update public.household_members set role='owner' where household_id=v_id and user_id=v_next;
  end if;
  delete from public.household_members where user_id=v_uid;
end;
$$;
revoke all on function private.create_household(text,text), private.join_household(text,text), private.leave_household() from public, anon;
grant execute on function private.create_household(text,text), private.join_household(text,text), private.leave_household() to authenticated;
create function public.create_household(p_name text, p_display_name text) returns uuid language sql security invoker set search_path = '' as $$ select private.create_household(p_name,p_display_name); $$;
create function public.join_household(p_code text, p_display_name text) returns uuid language sql security invoker set search_path = '' as $$ select private.join_household(p_code,p_display_name); $$;
create function public.leave_household() returns void language sql security invoker set search_path = '' as $$ select private.leave_household(); $$;

create function public.commit_snapshot(p_household uuid, p_version bigint, p_state jsonb, p_operation uuid) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_row public.household_snapshots;
begin
  if auth.uid() is null or not private.is_member(p_household) then raise exception 'Kein Zugriff auf diesen Haushalt.'; end if;
  select * into v_row from public.household_snapshots where household_id=p_household for update;
  if not found then raise exception 'Haushalt wurde nicht gefunden.'; end if;
  if exists(select 1 from public.kitchen_operations where id=p_operation and household_id=p_household and user_id=auth.uid()) then
    return jsonb_build_object('applied',true,'version',v_row.version,'state',v_row.state);
  end if;
  if p_version <> v_row.version then return jsonb_build_object('applied',false,'version',v_row.version,'state',v_row.state); end if;
  update public.household_snapshots set state=p_state, version=version+1, updated_at=now() where household_id=p_household returning * into v_row;
  insert into public.kitchen_operations(id,household_id,user_id) values(p_operation,p_household,auth.uid());
  return jsonb_build_object('applied',true,'version',v_row.version,'state',v_row.state);
end;
$$;
revoke all on function public.create_household(text,text), public.join_household(text,text), public.leave_household(), public.commit_snapshot(uuid,bigint,jsonb,uuid) from public, anon;
grant execute on function public.create_household(text,text), public.join_household(text,text), public.leave_household(), public.commit_snapshot(uuid,bigint,jsonb,uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('recipe-images','recipe-images',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy recipe_photos_read on storage.objects for select to authenticated using (bucket_id='recipe-images' and (select private.is_member(((storage.foldername(name))[1])::uuid)));
create policy recipe_photos_insert on storage.objects for insert to authenticated with check (bucket_id='recipe-images' and (select private.is_member(((storage.foldername(name))[1])::uuid)));
create policy recipe_photos_update on storage.objects for update to authenticated using (bucket_id='recipe-images' and (select private.is_member(((storage.foldername(name))[1])::uuid))) with check (bucket_id='recipe-images' and (select private.is_member(((storage.foldername(name))[1])::uuid)));
create policy recipe_photos_delete on storage.objects for delete to authenticated using (bucket_id='recipe-images' and (select private.is_member(((storage.foldername(name))[1])::uuid)));
alter publication supabase_realtime add table public.household_snapshots;
