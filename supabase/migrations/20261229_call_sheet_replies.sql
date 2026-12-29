-- Who said they are coming. One row per person, so two answers at once do not overwrite each other.
create table if not exists public.call_sheet_replies (
  sheet_id uuid not null references public.call_sheets(id) on delete cascade,
  name text not null,
  answer text not null check (answer in ('yes', 'no')),
  slot text not null,
  replied_at timestamptz not null default now(),
  primary key (sheet_id, name)
);

alter table public.call_sheet_replies enable row level security;
