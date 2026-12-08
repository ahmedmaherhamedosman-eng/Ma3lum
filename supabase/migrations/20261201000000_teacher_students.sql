-- Teacher-Student linking table
create table if not exists public.teacher_students (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_applications(id) on delete cascade,
  student_user_id uuid not null references auth.users(id) on delete cascade,
  subject text,
  notes text,
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (teacher_id, student_user_id)
);

create index if not exists idx_teacher_students_teacher_id on public.teacher_students(teacher_id);
create index if not exists idx_teacher_students_student_user_id on public.teacher_students(student_user_id);

alter table public.teacher_students enable row level security;

-- Admins have full access
drop policy if exists "Admins can manage teacher_students" on public.teacher_students;
create policy "Admins can manage teacher_students"
  on public.teacher_students
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Teachers can view their own linked students
drop policy if exists "Teachers can view their linked students" on public.teacher_students;
create policy "Teachers can view their linked students"
  on public.teacher_students
  for select
  using (
    exists (
      select 1
      from public.teacher_applications ta
      where ta.id = teacher_students.teacher_id
        and ta.instructor_user_id = auth.uid()
    )
  );

-- Teachers can update notes on their own linked students
drop policy if exists "Teachers can update notes on their linked students" on public.teacher_students;
create policy "Teachers can update notes on their linked students"
  on public.teacher_students
  for update
  using (
    exists (
      select 1
      from public.teacher_applications ta
      where ta.id = teacher_students.teacher_id
        and ta.instructor_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.teacher_applications ta
      where ta.id = teacher_students.teacher_id
        and ta.instructor_user_id = auth.uid()
    )
  );

-- Students can view their own linked teachers
drop policy if exists "Students can view their linked teachers" on public.teacher_students;
create policy "Students can view their linked teachers"
  on public.teacher_students
  for select
  using (auth.uid() = student_user_id);

grant select, insert, update, delete on public.teacher_students to authenticated;

notify pgrst, 'reload schema';
