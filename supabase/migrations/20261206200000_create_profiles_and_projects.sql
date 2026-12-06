begin;

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name ~ '[^[:space:]]'),
  type text not null default '' check (type in ('', 'Носки', 'Шапка', 'Свитер', 'Шарф', 'Другое')),
  yarn text not null default '',
  needles text not null default '' check (
    needles = '' or (needles ~ '^[0-9]+([.,][0-9]+)?$' and needles ~ '[1-9]')
  ),
  author_sample jsonb not null default '{}' check (jsonb_typeof(author_sample) = 'object'),
  sample jsonb not null default '{}' check (jsonb_typeof(sample) = 'object'),
  fiber_composition jsonb not null default '[]' check (jsonb_typeof(fiber_composition) = 'array'),
  row_count bigint not null default 0 check (row_count between 0 and 9007199254740991),
  row_goal bigint check (row_goal between 1 and 9007199254740991),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_created_at_idx on public.projects (owner_id, created_at desc);

create function public.nit_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$$;

revoke execute on function public.nit_set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.nit_set_updated_at();
create trigger projects_set_updated_at before update on public.projects
  for each row execute function public.nit_set_updated_at();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;

revoke all on table public.profiles, public.projects from public, anon, authenticated;
grant select on table public.profiles, public.projects to authenticated;
grant insert (id, display_name), update (display_name) on table public.profiles to authenticated;
grant insert (owner_id, name, type, yarn, needles, author_sample, sample, fiber_composition, row_count, row_goal),
      update (name, type, yarn, needles, author_sample, sample, fiber_composition, row_count, row_goal),
      delete on table public.projects to authenticated;

create policy profiles_select_own on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy projects_select_own on public.projects for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy projects_insert_own on public.projects for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy projects_update_own on public.projects for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy projects_delete_own on public.projects for delete to authenticated
  using ((select auth.uid()) = owner_id);

commit;
