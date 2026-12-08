-- Audit log for unauthorized / denied video access attempts
create table if not exists public.video_access_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  course_id uuid references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  target_type text not null default 'lesson',
  reason text not null,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

alter table public.video_access_logs enable row level security;

create policy "Admins can view video access logs"
  on public.video_access_logs
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create index if not exists idx_video_access_logs_created_at
  on public.video_access_logs (created_at desc);
