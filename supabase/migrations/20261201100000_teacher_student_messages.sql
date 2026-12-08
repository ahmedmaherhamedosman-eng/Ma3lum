-- Teacher-Student chat messages table
create table if not exists public.teacher_student_messages (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.teacher_students(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('student', 'teacher', 'admin')),
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ts_messages_link_created
  on public.teacher_student_messages(link_id, created_at asc);

alter table public.teacher_student_messages enable row level security;

-- Admins can view and manage all messages
drop policy if exists "Admins can manage all teacher_student_messages"
  on public.teacher_student_messages;
create policy "Admins can manage all teacher_student_messages"
  on public.teacher_student_messages
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Students can view messages in their linked conversations
drop policy if exists "Students can view their chat messages"
  on public.teacher_student_messages;
create policy "Students can view their chat messages"
  on public.teacher_student_messages
  for select
  using (
    exists (
      select 1
      from public.teacher_students ts
      where ts.id = teacher_student_messages.link_id
        and ts.student_user_id = auth.uid()
    )
  );

-- Students can send messages in their linked conversations
drop policy if exists "Students can send their chat messages"
  on public.teacher_student_messages;
create policy "Students can send their chat messages"
  on public.teacher_student_messages
  for insert
  with check (
    sender_user_id = auth.uid()
    and sender_role = 'student'
    and exists (
      select 1
      from public.teacher_students ts
      where ts.id = teacher_student_messages.link_id
        and ts.student_user_id = auth.uid()
    )
  );

-- Teachers can view messages in their linked conversations
drop policy if exists "Teachers can view their chat messages"
  on public.teacher_student_messages;
create policy "Teachers can view their chat messages"
  on public.teacher_student_messages
  for select
  using (
    exists (
      select 1
      from public.teacher_students ts
      join public.teacher_applications ta on ta.id = ts.teacher_id
      where ts.id = teacher_student_messages.link_id
        and ta.instructor_user_id = auth.uid()
    )
  );

-- Teachers can send messages in their linked conversations
drop policy if exists "Teachers can send their chat messages"
  on public.teacher_student_messages;
create policy "Teachers can send their chat messages"
  on public.teacher_student_messages
  for insert
  with check (
    sender_user_id = auth.uid()
    and sender_role = 'teacher'
    and exists (
      select 1
      from public.teacher_students ts
      join public.teacher_applications ta on ta.id = ts.teacher_id
      where ts.id = teacher_student_messages.link_id
        and ta.instructor_user_id = auth.uid()
    )
  );

grant select, insert, update, delete
  on public.teacher_student_messages to authenticated;

-- Enable realtime updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'teacher_student_messages'
  ) then
    alter publication supabase_realtime add table public.teacher_student_messages;
  end if;
end $$;

notify pgrst, 'reload schema';
