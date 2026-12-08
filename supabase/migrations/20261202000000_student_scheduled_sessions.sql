-- Scheduled live sessions between linked teacher and student
create table if not exists public.student_scheduled_sessions (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.teacher_students(id) on delete cascade,
  teacher_id uuid not null references public.teacher_applications(id) on delete cascade,
  student_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  session_date date not null,
  session_time text not null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60,
  meeting_url text not null,
  meeting_platform text not null default 'zoom' check (meeting_platform in ('zoom', 'meet', 'other')),
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  reminded_1h_at timestamptz,
  reminded_start_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sss_student_scheduled
  on public.student_scheduled_sessions(student_user_id, scheduled_at);

create index if not exists idx_sss_teacher_scheduled
  on public.student_scheduled_sessions(teacher_id, scheduled_at);

alter table public.student_scheduled_sessions enable row level security;

-- Admins have full access
drop policy if exists "Admins can manage student_scheduled_sessions"
  on public.student_scheduled_sessions;
create policy "Admins can manage student_scheduled_sessions"
  on public.student_scheduled_sessions
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Students can view their own scheduled sessions
drop policy if exists "Students can view their scheduled sessions"
  on public.student_scheduled_sessions;
create policy "Students can view their scheduled sessions"
  on public.student_scheduled_sessions
  for select
  using (auth.uid() = student_user_id);

-- Teachers can view their own scheduled sessions
drop policy if exists "Teachers can view their scheduled sessions"
  on public.student_scheduled_sessions;
create policy "Teachers can view their scheduled sessions"
  on public.student_scheduled_sessions
  for select
  using (
    exists (
      select 1
      from public.teacher_applications ta
      where ta.id = student_scheduled_sessions.teacher_id
        and ta.instructor_user_id = auth.uid()
    )
  );

grant select, insert, update, delete
  on public.student_scheduled_sessions to authenticated;

notify pgrst, 'reload schema';
