-- Direct chat messages between Admin and Students / Teachers
create table if not exists public.admin_direct_messages (
  id uuid primary key default gen_random_uuid(),
  participant_user_id uuid not null references auth.users(id) on delete cascade,
  participant_role text not null check (participant_role in ('student', 'teacher')),
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('student', 'teacher', 'admin')),
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_direct_messages_participant_created
  on public.admin_direct_messages(participant_user_id, created_at asc);

alter table public.admin_direct_messages enable row level security;

-- Admins can view and manage all direct messages
drop policy if exists "Admins can manage all admin_direct_messages"
  on public.admin_direct_messages;
create policy "Admins can manage all admin_direct_messages"
  on public.admin_direct_messages
  for all
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

-- Students and teachers can view their own direct conversation with admin
drop policy if exists "Participants can view their admin_direct_messages"
  on public.admin_direct_messages;
create policy "Participants can view their admin_direct_messages"
  on public.admin_direct_messages
  for select
  using (participant_user_id = (select auth.uid()));

-- Students can send messages to admin
drop policy if exists "Students can send admin_direct_messages"
  on public.admin_direct_messages;
create policy "Students can send admin_direct_messages"
  on public.admin_direct_messages
  for insert
  with check (
    participant_user_id = (select auth.uid())
    and sender_user_id = (select auth.uid())
    and participant_role = 'student'
    and sender_role = 'student'
  );

-- Teachers / instructors can send messages to admin
drop policy if exists "Teachers can send admin_direct_messages"
  on public.admin_direct_messages;
create policy "Teachers can send admin_direct_messages"
  on public.admin_direct_messages
  for insert
  with check (
    participant_user_id = (select auth.uid())
    and sender_user_id = (select auth.uid())
    and participant_role = 'teacher'
    and sender_role = 'teacher'
    and (
      public.has_role((select auth.uid()), 'instructor')
      or exists (
        select 1
        from public.teacher_applications ta
        where ta.instructor_user_id = (select auth.uid())
      )
    )
  );

grant select, insert, update, delete
  on public.admin_direct_messages to authenticated;

-- Enable realtime updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'admin_direct_messages'
  ) then
    alter publication supabase_realtime add table public.admin_direct_messages;
  end if;
end $$;

notify pgrst, 'reload schema';
