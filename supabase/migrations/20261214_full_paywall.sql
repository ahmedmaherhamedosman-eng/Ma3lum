-- Full paywall (Ahmed, 2026-12-14): visitors see course page + intro video
-- only. Lessons (video_url, description, content, attachments) are for
-- enrolled students and admin/instructor roles. No free/preview lessons.

-- RLS policies reference has_role(); anon/authenticated need EXECUTE or
-- PostgREST returns "permission denied for function has_role".
grant execute on function public.has_role(uuid, public.app_role) to anon, authenticated;

-- No preview lessons anymore.
update public.lessons set is_preview = false where is_preview = true;

-- Access helper: enrolled, admin, or instructor.
create or replace function public.can_access_course(_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.has_role(auth.uid(), 'instructor'::public.app_role)
    or exists (
      select 1 from public.enrollments e
      where e.user_id = auth.uid() and e.course_id = _course_id
    )
  );
$$;
revoke all on function public.can_access_course(uuid) from public, anon;
grant execute on function public.can_access_course(uuid) to authenticated;

-- Lesson body for entitled users only (description/content never via table).
create or replace function public.get_lesson_content(_lesson_id uuid)
returns table (description text, content text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.description, l.content
  from public.lessons l
  where l.id = _lesson_id
    and (l.is_published = true or public.has_role(auth.uid(), 'admin'::public.app_role))
    and public.can_access_course(l.course_id);
$$;
revoke all on function public.get_lesson_content(uuid) from public, anon;
grant execute on function public.get_lesson_content(uuid) to authenticated;

-- Admin lesson management needs full rows (incl. video_url).
create or replace function public.admin_list_lessons(_course_id uuid)
returns setof public.lessons
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.* from public.lessons l
  where l.course_id = _course_id
    and public.has_role(auth.uid(), 'admin'::public.app_role)
  order by l.sort_order, l.created_at, l.id;
$$;
revoke all on function public.admin_list_lessons(uuid) from public, anon;
grant execute on function public.admin_list_lessons(uuid) to authenticated;

-- Column-level lockdown: curriculum metadata is public, body/video are not.
revoke select on public.lessons from anon, authenticated;
grant select (id, course_id, chapter_id, title, sort_order, lesson_type,
              duration_minutes, is_published, is_preview, created_at, updated_at)
  on public.lessons to anon, authenticated;

-- Curriculum titles only for published lessons of published courses.
drop policy if exists "Published lessons visible to all" on public.lessons;
create policy "Published lesson titles visible to all"
  on public.lessons for select to anon, authenticated
  using (
    is_published = true
    and exists (
      select 1 from public.courses c
      where c.id = lessons.course_id and c.is_published = true
    )
  );

-- Attachments: entitled users only.
revoke select on public.lesson_resources from anon;
drop policy if exists "Resources viewable for enrolled or free or admin" on public.lesson_resources;
drop policy if exists "Resources viewable for enrolled or preview or admin" on public.lesson_resources;
drop policy if exists "Resources viewable for enrolled or free or admin or preview" on public.lesson_resources;
drop policy if exists "Lesson resources for entitled users" on public.lesson_resources;
create policy "Lesson resources for entitled users"
  on public.lesson_resources for select to authenticated
  using (
    exists (
      select 1 from public.lessons l
      where l.id = lesson_resources.lesson_id
        and public.can_access_course(l.course_id)
    )
  );

-- Storage lesson-videos: drop preview/free read paths.
drop policy if exists "Read lesson videos if enrolled or preview" on storage.objects;
drop policy if exists "Read public preview lesson videos" on storage.objects;
drop policy if exists "Read lesson videos if entitled" on storage.objects;
create policy "Read lesson videos if entitled"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'lesson-videos'
    and exists (
      select 1 from public.lessons l
      where (
        l.video_url = storage.objects.name
        or position('/lesson-videos/' || storage.objects.name in l.video_url) > 0
      )
      and public.can_access_course(l.course_id)
    )
  );

notify pgrst, 'reload schema';
