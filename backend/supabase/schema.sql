-- Skema Unlimited AI Video Studio. Semua tabel diberi prefiks studio_ agar
-- tidak bertabrakan dengan tabel lain di project Supabase. Aman dijalankan ulang.
create extension if not exists pgcrypto;

create table if not exists studio_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  ratio text not null default '16:9',
  resolution text not null default '1080p',
  fps int not null default 30,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists studio_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references studio_projects(id) on delete cascade,
  owner_id uuid not null,
  stage text not null check (stage in ('INPUT','SCRIPT','STORYBOARD','IMAGE','VIDEO','VOICE','MUSIC','SUBTITLE','EDITING','RENDER','QC','EXPORT')),
  status text not null default 'queued' check (status in ('queued','running','waiting','completed','failed')),
  provider text,
  attempts int not null default 0,
  max_attempts int not null default 3,
  payload jsonb not null default '{}'::jsonb,
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists studio_job_events (
  id bigint generated always as identity primary key,
  job_id uuid not null references studio_jobs(id) on delete cascade,
  level text not null check (level in ('info','warn','error')),
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists studio_provider_logs (
  id bigint generated always as identity primary key,
  provider text not null,
  action text not null,
  ok boolean not null,
  error text,
  cost_usd numeric(10,4) default 0,
  created_at timestamptz not null default now()
);

create index if not exists studio_jobs_project_idx on studio_jobs(project_id);
create index if not exists studio_jobs_status_idx on studio_jobs(status, created_at);

alter table studio_projects enable row level security;
alter table studio_jobs enable row level security;
alter table studio_job_events enable row level security;
alter table studio_provider_logs enable row level security;

drop policy if exists "studio_owner_select_projects" on studio_projects;
create policy "studio_owner_select_projects" on studio_projects for select using (auth.uid() = owner_id);

drop policy if exists "studio_owner_select_jobs" on studio_jobs;
create policy "studio_owner_select_jobs" on studio_jobs for select using (auth.uid() = owner_id);

drop policy if exists "studio_owner_select_events" on studio_job_events;
create policy "studio_owner_select_events" on studio_job_events for select using (
  exists (select 1 from studio_jobs j where j.id = studio_job_events.job_id and j.owner_id = auth.uid())
);
