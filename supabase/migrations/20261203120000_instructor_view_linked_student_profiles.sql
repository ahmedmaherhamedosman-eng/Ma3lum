-- Allow instructors to view profiles of students linked to them in teacher_students
drop policy if exists "Instructors can view linked student profiles" on public.profiles;
create policy "Instructors can view linked student profiles"
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.teacher_students ts
      join public.teacher_applications ta on ta.id = ts.teacher_id
      where ts.student_user_id = profiles.user_id
        and ta.instructor_user_id = auth.uid()
    )
  );

notify pgrst, 'reload schema';
