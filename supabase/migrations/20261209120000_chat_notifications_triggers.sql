-- Automatic user_notifications & admin_notifications triggers for chat messages + realtime for user_notifications

create or replace function public.notify_on_teacher_student_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id uuid;
  v_instructor_user_id uuid;
  v_teacher_name text;
  v_preview text;
begin
  select ts.student_user_id, ta.instructor_user_id, ta.full_name
    into v_student_id, v_instructor_user_id, v_teacher_name
  from public.teacher_students ts
  join public.teacher_applications ta on ta.id = ts.teacher_id
  where ts.id = new.link_id;

  v_preview := left(new.message, 120);

  if new.sender_role = 'student' and v_instructor_user_id is not null and v_instructor_user_id <> new.sender_user_id then
    insert into public.user_notifications (user_id, title, message, link)
    values (
      v_instructor_user_id,
      'رسالة جديدة من طالب',
      v_preview,
      '/instructor/students'
    );
  elsif new.sender_role = 'teacher' and v_student_id is not null and v_student_id <> new.sender_user_id then
    insert into public.user_notifications (user_id, title, message, link)
    values (
      v_student_id,
      coalesce('رسالة جديدة من ' || nullif(v_teacher_name, ''), 'رسالة جديدة من معلمك'),
      v_preview,
      '/dashboard'
    );
  elsif new.sender_role = 'admin' then
    if v_student_id is not null and v_student_id <> new.sender_user_id then
      insert into public.user_notifications (user_id, title, message, link)
      values (v_student_id, 'رسالة من الإدارة', v_preview, '/dashboard');
    end if;
    if v_instructor_user_id is not null and v_instructor_user_id <> new.sender_user_id then
      insert into public.user_notifications (user_id, title, message, link)
      values (v_instructor_user_id, 'رسالة من الإدارة', v_preview, '/instructor/students');
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_teacher_student_message on public.teacher_student_messages;
create trigger trg_notify_teacher_student_message
after insert on public.teacher_student_messages
for each row execute function public.notify_on_teacher_student_message();

create or replace function public.notify_on_admin_direct_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_preview text;
  v_sender_name text;
begin
  v_preview := left(new.message, 120);

  if new.sender_role = 'admin' then
    insert into public.user_notifications (user_id, title, message, link)
    values (
      new.participant_user_id,
      'رد جديد من الإدارة',
      v_preview,
      '/'
    );
  else
    select full_name into v_sender_name
    from public.profiles
    where user_id = new.participant_user_id
    limit 1;

    -- Notify admins in user_notifications (header bell)
    insert into public.user_notifications (user_id, title, message, link)
    select
      ur.user_id,
      case
        when new.participant_role = 'teacher' then 'رسالة جديدة من معلم' || coalesce(' (' || nullif(v_sender_name, '') || ')', '')
        else 'رسالة جديدة من طالب' || coalesce(' (' || nullif(v_sender_name, '') || ')', '')
      end,
      v_preview,
      '/admin/messages'
    from public.user_roles ur
    where ur.role = 'admin'
      and ur.user_id <> new.sender_user_id;

    -- Also notify admin_notifications (admin panel bell)
    insert into public.admin_notifications (type, title, message, link)
    values (
      'direct_message',
      case
        when new.participant_role = 'teacher' then 'رسالة جديدة من معلم' || coalesce(' (' || nullif(v_sender_name, '') || ')', '')
        else 'رسالة جديدة من طالب' || coalesce(' (' || nullif(v_sender_name, '') || ')', '')
      end,
      v_preview,
      '/admin/messages'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_admin_direct_message on public.admin_direct_messages;
create trigger trg_notify_admin_direct_message
after insert on public.admin_direct_messages
for each row execute function public.notify_on_admin_direct_message();

-- Enable realtime updates on user_notifications so header bell receives notifications immediately
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_notifications'
  ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end $$;

notify pgrst, 'reload schema';
