-- Full paywall, synced with live Supabase adaptations (2026-12-14).
-- Visitors: course page + intro video only. No free/preview lessons.
grant execute on function public.has_role(uuid, public.app_role) to anon, authenticated;
update public.lessons set is_preview = false where is_preview = true;

-- Video sources moved out of lessons; RLS blocks anon/authenticated entirely.
create table if not exists public.lesson_video_sources (
  lesson_id uuid primary key references public.lessons(id) on delete cascade,
  video_url text,
  created_at timestamptz not null default now()
);
insert into public.lesson_video_sources (lesson_id, video_url)
  select id, video_url from public.lessons where video_url is not null
  on conflict (lesson_id) do update set video_url = excluded.video_url;
alter table public.lesson_video_sources enable row level security;
revoke all on public.lesson_video_sources from anon, authenticated;

create or replace function public.user_has_course_access(_course_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'instructor'::public.app_role)
    or exists (select 1 from public.enrollments e
               where e.user_id = auth.uid() and e.course_id = _course_id));
$$;
revoke all on function public.user_has_course_access(uuid) from public, anon;
grant execute on function public.user_has_course_access(uuid) to authenticated;

-- Public curriculum metadata only (no video_url/description/content).
revoke select on public.lessons from anon, authenticated;
grant select (id, course_id, chapter_id, title, sort_order, lesson_type,
              duration_minutes, is_published, is_preview, created_at, updated_at)
  on public.lessons to anon, authenticated;
create or replace view public.lessons_public as
  select id, course_id, chapter_id, title, sort_order, lesson_type,
         duration_minutes, is_published, is_preview, created_at, updated_at
  from public.lessons where is_published = true;
grant select on public.lessons_public to anon, authenticated;

-- Enrollments: no direct client insert/update/delete (paywall bypass).
revoke insert, update, delete on public.enrollments from anon, authenticated;

-- Legitimate free-course enrollment (paid/manual go via service-role webhooks/admin RPC).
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
  return query select e.id, e.progress_percentage from public.enrollments e
    where e.user_id = auth.uid() and e.course_id = _course_id;
end $$;
revoke all on function public.enroll_free_course(uuid) from public, anon;
grant execute on function public.enroll_free_course(uuid) to authenticated;

create or replace function public.admin_enroll_student(_user_id uuid, _course_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then raise exception 'FORBIDDEN'; end if;
  insert into public.enrollments (user_id, course_id) values (_user_id, _course_id)
  on conflict (user_id, course_id) do nothing;
end $$;
revoke all on function public.admin_enroll_student(uuid, uuid) from public, anon;
grant execute on function public.admin_enroll_student(uuid, uuid) to authenticated;

create or replace function public.admin_unenroll_student(_enrollment_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then raise exception 'FORBIDDEN'; end if;
  delete from public.enrollments where id = _enrollment_id;
end $$;
revoke all on function public.admin_unenroll_student(uuid) from public, anon;
grant execute on function public.admin_unenroll_student(uuid) to authenticated;

create or replace function public.set_last_lesson(_course_id uuid, _lesson_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.user_has_course_access(_course_id) then raise exception 'FORBIDDEN'; end if;
  update public.enrollments set last_lesson_id = _lesson_id
   where user_id = auth.uid() and course_id = _course_id;
end $$;
revoke all on function public.set_last_lesson(uuid, uuid) from public, anon;
grant execute on function public.set_last_lesson(uuid, uuid) to authenticated;

create or replace function public.update_lesson_progress(
  _lesson_id uuid, _watched_seconds int default null, _completed boolean default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare _course_id uuid;
begin
  select course_id into _course_id from public.lessons where id = _lesson_id and is_published = true;
  if _course_id is null or not public.user_has_course_access(_course_id) then
    raise exception 'FORBIDDEN';
  end if;
  insert into public.lesson_progress (user_id, lesson_id, course_id, watched_seconds, completed, last_watched_at)
  values (auth.uid(), _lesson_id, _course_id, coalesce(_watched_seconds,0), coalesce(_completed,false), now())
  on conflict (user_id, lesson_id) do update set
    watched_seconds = coalesce(_watched_seconds, public.lesson_progress.watched_seconds),
    completed = coalesce(_completed, public.lesson_progress.completed),
    last_watched_at = now();
  update public.enrollments e set progress_percentage = coalesce((
    select round(100.0 * count(*) filter (where lp.completed) / nullif(count(l.id),0), 2)
    from public.lessons l
    left join public.lesson_progress lp on lp.lesson_id = l.id and lp.user_id = auth.uid()
    where l.course_id = _course_id and l.is_published = true), 0)
  where e.user_id = auth.uid() and e.course_id = _course_id;
end $$;
revoke all on function public.update_lesson_progress(uuid, int, boolean) from public, anon;
grant execute on function public.update_lesson_progress(uuid, int, boolean) to authenticated;

notify pgrst, 'reload schema';
