-- Fix course progress saving (2026-12-15).
-- Root cause: enroll_free_course declared progress_percentage numeric but
-- enrollments.progress_percentage is integer, so every free enrollment
-- failed with 42804 "Returned type integer does not match expected type
-- numeric". Without an enrollment row, update_lesson_progress raised
-- FORBIDDEN and mark_lesson_complete raised "Course enrollment required",
-- so lesson_progress stayed empty and progress never saved.
-- Also: admin/instructor and free-course learners now get an enrollment
-- row automatically inside the progress RPCs, so their percentage is stored.

create or replace function public.enroll_free_course(_course_id uuid)
returns table (id uuid, progress_percentage numeric)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists (select 1 from public.courses c where c.id = _course_id
                 and c.is_published = true and (c.is_free = true or coalesce(c.price,0) = 0)) then
    raise exception 'COURSE_NOT_FREE';
  end if;
  insert into public.enrollments (user_id, course_id) values (auth.uid(), _course_id)
  on conflict (user_id, course_id) do nothing;
  return query select e.id, e.progress_percentage::numeric from public.enrollments e
    where e.user_id = auth.uid() and e.course_id = _course_id;
end $$;
revoke all on function public.enroll_free_course(uuid) from public, anon;
grant execute on function public.enroll_free_course(uuid) to authenticated;

-- Ensure an enrollment row exists when the caller legitimately may learn:
-- already enrolled, admin/instructor, or the course is free/open.
create or replace function public.ensure_progress_enrollment(_course_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.enrollments e
             where e.user_id = auth.uid() and e.course_id = _course_id) then
    return true;
  end if;
  if public.has_role(auth.uid(), 'admin'::public.app_role)
     or public.has_role(auth.uid(), 'instructor'::public.app_role)
     or exists (select 1 from public.courses c where c.id = _course_id
                and c.is_published = true and (c.is_free = true or coalesce(c.price,0) = 0)) then
    insert into public.enrollments (user_id, course_id) values (auth.uid(), _course_id)
    on conflict (user_id, course_id) do nothing;
    return true;
  end if;
  return false;
end $$;
revoke all on function public.ensure_progress_enrollment(uuid) from public, anon;
grant execute on function public.ensure_progress_enrollment(uuid) to authenticated;

create or replace function public.update_lesson_progress(
  _lesson_id uuid, _watched_seconds int default null, _completed boolean default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare _course_id uuid;
begin
  select course_id into _course_id from public.lessons where id = _lesson_id and is_published = true;
  if _course_id is null or not public.ensure_progress_enrollment(_course_id) then
    raise exception 'FORBIDDEN';
  end if;
  -- Manual completion through this RPC is an authorized completion, same
  -- as mark_lesson_complete (quiz requirement still enforced by trigger).
  if _completed is true then
    perform set_config('app.authorized_lesson_completion', 'true', true);
  end if;
  insert into public.lesson_progress (user_id, lesson_id, course_id, watched_seconds, completed, last_watched_at)
  values (auth.uid(), _lesson_id, _course_id, coalesce(_watched_seconds,0), coalesce(_completed,false), now())
  on conflict (user_id, lesson_id) do update set
    watched_seconds = greatest(coalesce(_watched_seconds,0), public.lesson_progress.watched_seconds),
    completed = coalesce(_completed, public.lesson_progress.completed),
    last_watched_at = now();
  perform public.recalculate_enrollment_progress(auth.uid(), _course_id);
end $$;
revoke all on function public.update_lesson_progress(uuid, int, boolean) from public, anon;
grant execute on function public.update_lesson_progress(uuid, int, boolean) to authenticated;

-- mark_lesson_complete: keep quiz requirement, but auto-enroll free/admin
-- instead of raising "Course enrollment required".
create or replace function public.mark_lesson_complete(
  _course_id uuid,
  _lesson_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if not public.ensure_progress_enrollment(_course_id) then
    raise exception 'Course enrollment required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.lessons l
    where l.id = _lesson_id
      and l.course_id = _course_id
      and l.is_published = true
  ) then
    raise exception 'Published lesson not found in course' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.html_quizzes q
    where q.lesson_id = _lesson_id
      and q.is_published = true
  ) and exists (
    select 1
    from public.html_quizzes required_quiz
    where required_quiz.lesson_id = _lesson_id
      and required_quiz.is_published = true
      and not exists (
        select 1
        from public.quiz_attempts qa
        where qa.user_id = v_user_id
          and qa.lesson_id = _lesson_id
          and qa.course_id = _course_id
          and qa.html_quiz_record_id = required_quiz.id
          and qa.html_quiz_id is not null
          and qa.percentage >= required_quiz.completion_passing_percentage
      )
  ) then
    raise exception 'Passing the lesson quiz is required' using errcode = '42501';
  end if;

  perform set_config('app.authorized_lesson_completion', 'true', true);
  insert into public.lesson_progress (
    user_id, lesson_id, course_id, completed, last_watched_at
  )
  values (v_user_id, _lesson_id, _course_id, true, now())
  on conflict (user_id, lesson_id)
  do update set completed = true, last_watched_at = excluded.last_watched_at;

  perform public.recalculate_enrollment_progress(v_user_id, _course_id);
  return true;
end;
$$;
revoke all on function public.mark_lesson_complete(uuid, uuid) from public, anon;
grant execute on function public.mark_lesson_complete(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
