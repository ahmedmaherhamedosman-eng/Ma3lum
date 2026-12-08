-- HTML quiz attempts table
create table if not exists public.html_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid not null references public.html_quizzes(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  course_id uuid references public.courses(id) on delete set null,
  attempt_number integer not null default 1,
  score numeric not null default 0,
  total numeric not null default 0,
  percentage numeric not null default 0,
  duration_seconds integer,
  wrong_question_ids jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_hqa_user_quiz on public.html_quiz_attempts(user_id, quiz_id, attempt_number asc);
create index if not exists idx_hqa_quiz_id on public.html_quiz_attempts(quiz_id);
create index if not exists idx_hqa_course_id on public.html_quiz_attempts(course_id);

alter table public.html_quiz_attempts enable row level security;

-- Students can view their own attempts
drop policy if exists "Students can view own html_quiz_attempts"
  on public.html_quiz_attempts;
create policy "Students can view own html_quiz_attempts"
  on public.html_quiz_attempts
  for select
  using (auth.uid() = user_id);

-- Admins can manage all attempts
drop policy if exists "Admins can manage all html_quiz_attempts"
  on public.html_quiz_attempts;
create policy "Admins can manage all html_quiz_attempts"
  on public.html_quiz_attempts
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Teachers/Instructors can view attempts of their linked students or if they have instructor role
drop policy if exists "Instructors can view linked students html_quiz_attempts"
  on public.html_quiz_attempts;
create policy "Instructors can view linked students html_quiz_attempts"
  on public.html_quiz_attempts
  for select
  using (
    public.has_role(auth.uid(), 'instructor')
    or exists (
      select 1
      from public.teacher_students ts
      join public.teacher_applications ta on ta.id = ts.teacher_id
      where ts.student_user_id = html_quiz_attempts.user_id
        and ta.instructor_user_id = auth.uid()
    )
  );

grant select, insert, update, delete
  on public.html_quiz_attempts to authenticated;

notify pgrst, 'reload schema';
