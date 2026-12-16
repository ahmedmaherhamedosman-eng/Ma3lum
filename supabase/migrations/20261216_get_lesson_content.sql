-- Fix empty «الملخص»/content tabs: the lesson page calls
-- get_lesson_content(_lesson_id), but the function was never created in the
-- live schema (PGRST202), and column grants on public.lessons deliberately
-- exclude description/content, so the direct fallback is denied (42501).
--
-- This RPC returns ONLY description + content (never video_url) and only when:
--   * lesson and course are published, AND
--   * the lesson is a free preview (is_preview in a free / price-0 course), OR
--   * the caller is admin/instructor or enrolled in the course.
-- Paid lesson content stays locked for visitors and non-enrolled students.
create or replace function public.get_lesson_content(_lesson_id uuid)
returns table (description text, content text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.description, l.content
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.id = _lesson_id
    and l.is_published = true
    and c.is_published = true
    and (
      (l.is_preview = true and (c.is_free = true or coalesce(c.price, 0) = 0))
      or (
        auth.uid() is not null
        and (
          public.has_role(auth.uid(), 'admin'::public.app_role)
          or public.has_role(auth.uid(), 'instructor'::public.app_role)
          or exists (
            select 1 from public.enrollments e
            where e.user_id = auth.uid() and e.course_id = c.id
          )
        )
      )
    );
$$;

revoke all on function public.get_lesson_content(uuid) from public;
grant execute on function public.get_lesson_content(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
