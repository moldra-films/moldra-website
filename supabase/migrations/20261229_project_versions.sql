-- Version history of each project's video and the rounds of changes asked on it.
create table if not exists public.project_versions (
  project_id bigint not null,
  number int not null,
  video_url text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  changes_requested_at timestamptz,
  primary key (project_id, number)
);

alter table public.project_versions enable row level security;

-- The panel does not send this column when it saves a project, so it is kept
alter table public.projects add column if not exists revision_limit int not null default 2;
