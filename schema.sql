-- Ejecutar en Supabase > SQL Editor para guardar perfiles, resultados y dibujos.
-- La clave service_role solo va en el servidor, nunca en el navegador.
create table if not exists public.profiles (
  id uuid primary key,
  name text not null,
  avatar text not null default '🐱',
  color text not null default '#9b7bff',
  total_score integer not null default 0,
  games_played integer not null default 0,
  games_won integer not null default 0,
  best_streak integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.matches (
  id uuid primary key,
  room_code text not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  mode text not null,
  rounds integer not null,
  player_ids uuid[] not null,
  results jsonb not null,
  drawings jsonb not null
);
create index if not exists matches_player_ids_gin on public.matches using gin (player_ids);
create index if not exists matches_ended_at_idx on public.matches (ended_at desc);
alter table public.profiles enable row level security;
alter table public.matches enable row level security;
