-- Fase 2: propostas com aprovação por link e acompanhamento de leads. Só acrescenta, não apaga nada.
alter table public.leads
  add column if not exists source text,
  add column if not exists next_contact text,
  add column if not exists lost_reason text;

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  status text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'declined')),
  lead_id bigint,
  client_name text not null,
  company text not null default '',
  email text not null default '',
  whatsapp text not null default '',
  title text not null,
  service_type text not null default '',
  items jsonb not null default '[]'::jsonb,
  discount numeric not null default 0,
  entry_percent numeric not null default 50,
  delivery_days int not null default 15,
  shoot_date text not null default '',
  valid_until text not null default '',
  notes text not null default '',
  contract_text text not null default '',
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_name text,
  approved_document text,
  approved_ip text,
  project_id bigint
);

-- Só o servidor acessa (mesmo padrão das demais tabelas): RLS ligado e sem políticas.
alter table public.proposals enable row level security;
