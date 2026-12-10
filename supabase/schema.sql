-- Watch Wallpaper Studio: community wallpapers.
-- Run once in Supabase: SQL Editor, New query, paste, Run.
-- Wallpapers are stored as their settings (a small JSON object), never as images.

create table if not exists public.wallpapers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author text not null check (char_length(author) between 1 and 40),
  name text not null check (char_length(name) between 1 and 60),
  state jsonb not null check (octet_length(state::text) < 8000 and state ->> 'source' = 'procedural'),
  created_at timestamptz not null default now()
);
create index if not exists wallpapers_created_at on public.wallpapers (created_at desc);
create index if not exists wallpapers_user on public.wallpapers (user_id);

create table if not exists public.likes (
  wallpaper_id uuid not null references public.wallpapers (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wallpaper_id, user_id)
);

alter table public.wallpapers enable row level security;
alter table public.likes enable row level security;

-- Anyone can browse; only the owner can add, rename or delete their own.
drop policy if exists "wallpapers are public" on public.wallpapers;
create policy "wallpapers are public" on public.wallpapers for select using (true);
drop policy if exists "publish as yourself" on public.wallpapers;
create policy "publish as yourself" on public.wallpapers for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "edit your own" on public.wallpapers;
create policy "edit your own" on public.wallpapers for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "delete your own" on public.wallpapers;
create policy "delete your own" on public.wallpapers for delete to authenticated using (user_id = auth.uid());

drop policy if exists "likes are public" on public.likes;
create policy "likes are public" on public.likes for select using (true);
drop policy if exists "like as yourself" on public.likes;
create policy "like as yourself" on public.likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "unlike your own" on public.likes;
create policy "unlike your own" on public.likes for delete to authenticated using (user_id = auth.uid());

-- The feed: each wallpaper with its like count. security_invoker keeps the policies above in force.
create or replace view public.wallpaper_feed with (security_invoker = true) as
  select w.id, w.user_id, w.author, w.name, w.state, w.created_at,
         (select count(*) from public.likes l where l.wallpaper_id = w.id)::int as likes
  from public.wallpapers w;
