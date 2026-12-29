-- Final files handed to a client by secret link. The files live in the private bucket.
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  title text not null,
  client_name text not null default '',
  message text not null default '',
  files jsonb not null default '[]'::jsonb,
  expires_at timestamptz,
  first_downloaded_at timestamptz,
  downloads int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.deliveries enable row level security;
