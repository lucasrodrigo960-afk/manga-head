-- Schema opcional para conectar o Manga Head ao Supabase (PostgreSQL + Auth)
-- Execute no SQL Editor do seu projeto Supabase quando desejar sincronização na nuvem.

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text not null default 'Leitor Manga Head',
  username text unique not null,
  bio text default '',
  avatar_url text,
  top_four jsonb not null default '[]'::jsonb,
  current_read jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.manga_cache (
  mal_id integer primary key,
  title text not null,
  title_english text,
  title_japanese text,
  cover_url text not null,
  authors jsonb not null default '[]'::jsonb,
  synopsis text default '',
  year integer,
  status text default 'Desconhecido',
  total_volumes integer,
  score numeric(3,2),
  genres jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.shelf_entries (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  mal_id integer not null,
  status text not null check (status in ('quero_ler', 'lendo', 'concluido', 'pausado')),
  overall_rating numeric(2,1) check (overall_rating >= 0.5 and overall_rating <= 5.0),
  custom_total_volumes integer,
  updated_at timestamptz not null default now(),
  unique (user_id, mal_id)
);

create table if not exists public.volume_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  mal_id integer not null,
  volume_number integer not null check (volume_number >= 1),
  is_read boolean not null default false,
  is_favorite boolean not null default false,
  rating numeric(2,1) check (rating >= 0.5 and rating <= 5.0),
  impression text check (char_length(impression) <= 280),
  contains_spoiler boolean not null default false,
  read_date date,
  custom_cover_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, mal_id, volume_number)
);

create table if not exists public.vibe_lists (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  description text default '',
  vibe_tags jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.shelf_entries enable row level security;
alter table public.volume_logs enable row level security;
alter table public.vibe_lists enable row level security;

create policy "Perfis públicos para leitura" on public.profiles for select using (true);
create policy "Usuário gerencia próprio perfil" on public.profiles for all using (auth.uid() = id);
create policy "Usuário gerencia própria estante" on public.shelf_entries for all using (auth.uid() = user_id);
create policy "Usuário gerencia próprios volumes" on public.volume_logs for all using (auth.uid() = user_id);
create policy "Usuário gerencia próprias listas" on public.vibe_lists for all using (auth.uid() = user_id);
