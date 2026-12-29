-- An expense can belong to a project, so the profit of each one can be worked out.
-- Screens that save transactions do not send this column, so they keep its value.
alter table public.transactions add column if not exists project_id bigint;
