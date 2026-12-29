-- Call sheets ("ordem do dia"), shared with the crew by a secret link
create table if not exists public.call_sheets (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  project_id bigint,
  title text not null,
  client_name text not null default '',
  shoot_date text not null default '',
  call_time text not null default '',
  wrap_time text not null default '',
  address text not null default '',
  contact text not null default '',
  schedule jsonb not null default '[]'::jsonb,
  crew jsonb not null default '[]'::jsonb,
  equipment jsonb not null default '[]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.call_sheets enable row level security;
