CREATE OR REPLACE FUNCTION public.enforce_lesson_completion_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_duration_minutes integer;
  v_required_seconds integer;
  v_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF v_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.completed IS TRUE
    AND current_setting('app.authorized_lesson_completion', true) = 'true'
  THEN
    RETURN NEW;
  END IF;

  IF NEW.completed IS TRUE AND EXISTS (
    SELECT 1
    FROM public.quiz_attempts qa
    WHERE qa.user_id = NEW.user_id
      AND qa.lesson_id = NEW.lesson_id
      AND qa.course_id = NEW.course_id
      AND qa.html_quiz_id IS NOT NULL
  ) THEN
    RETURN NEW;
  END IF;

  SELECT duration_minutes INTO v_duration_minutes
  FROM public.lessons
  WHERE id = NEW.lesson_id;

  IF v_duration_minutes IS NULL OR v_duration_minutes <= 0 THEN
    v_required_seconds := 30;
  ELSE
    v_required_seconds := GREATEST(30, (v_duration_minutes * 60 * 8) / 10);
  END IF;

  IF COALESCE(NEW.watched_seconds, 0) < v_required_seconds THEN
    NEW.completed := false;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_lesson_complete(
  _course_id uuid,
  _lesson_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.enrollments e
    WHERE e.user_id = v_user_id
      AND e.course_id = _course_id
  ) THEN
    RAISE EXCEPTION 'Course enrollment required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.lessons l
    WHERE l.id = _lesson_id
      AND l.course_id = _course_id
      AND l.is_published = true
  ) THEN
    RAISE EXCEPTION 'Published lesson not found in course' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.authorized_lesson_completion', 'true', true);

  INSERT INTO public.lesson_progress (
    user_id,
    lesson_id,
    course_id,
    completed,
    last_watched_at
  )
  VALUES (
    v_user_id,
    _lesson_id,
    _course_id,
    true,
    now()
  )
  ON CONFLICT (user_id, lesson_id)
  DO UPDATE SET
    completed = true,
    last_watched_at = EXCLUDED.last_watched_at;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_lesson_complete(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_lesson_complete(uuid, uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.get_course_enrollment_count(_course_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COUNT(*)::integer
  FROM public.enrollments e
  WHERE e.course_id = _course_id
    AND EXISTS (
      SELECT 1
      FROM public.courses c
      WHERE c.id = _course_id
        AND c.is_published = true
    );
$$;

REVOKE ALL ON FUNCTION public.get_course_enrollment_count(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_course_enrollment_count(uuid)
  TO anon, authenticated;
