ALTER TABLE public.html_quizzes
  ADD COLUMN IF NOT EXISTS completion_passing_percentage integer NOT NULL DEFAULT 50
    CHECK (completion_passing_percentage BETWEEN 0 AND 100);

ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS explanation text;

CREATE OR REPLACE FUNCTION public.enforce_lesson_completion_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_duration_minutes integer;
  v_required_seconds integer;
  v_has_lesson_quiz boolean;
  v_has_passing_attempt boolean;
  v_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF v_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.completed IS TRUE THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.html_quizzes q
      WHERE q.lesson_id = NEW.lesson_id
        AND q.is_published = true
    ) INTO v_has_lesson_quiz;

    IF v_has_lesson_quiz THEN
      SELECT NOT EXISTS (
        SELECT 1
        FROM public.html_quizzes required_quiz
        WHERE required_quiz.lesson_id = NEW.lesson_id
          AND required_quiz.is_published = true
          AND NOT EXISTS (
            SELECT 1
            FROM public.quiz_attempts qa
            WHERE qa.user_id = NEW.user_id
              AND qa.lesson_id = NEW.lesson_id
              AND qa.course_id = NEW.course_id
              AND qa.html_quiz_record_id = required_quiz.id
              AND qa.html_quiz_id IS NOT NULL
              AND qa.percentage >= required_quiz.completion_passing_percentage
          )
      ) INTO v_has_passing_attempt;

      IF NOT v_has_passing_attempt THEN
        NEW.completed := false;
      END IF;
      RETURN NEW;
    END IF;

    IF current_setting('app.authorized_lesson_completion', true) = 'true' THEN
      RETURN NEW;
    END IF;
  END IF;

  SELECT duration_minutes INTO v_duration_minutes
  FROM public.lessons
  WHERE id = NEW.lesson_id;

  IF v_duration_minutes IS NULL OR v_duration_minutes <= 0 THEN
    v_required_seconds := 30;
  ELSE
    v_required_seconds := GREATEST(30, (v_duration_minutes * 60 * 8) / 10);
  END IF;

  IF NEW.completed IS TRUE AND COALESCE(NEW.watched_seconds, 0) < v_required_seconds THEN
    NEW.completed := false;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalculate_enrollment_progress(
  _user_id uuid,
  _course_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_total_lessons integer;
  v_completed_lessons integer;
  v_has_final_exam boolean;
  v_passed_final_exam boolean;
  v_total_steps integer;
  v_completed_steps integer;
  v_percentage integer;
BEGIN
  SELECT COUNT(*)::integer INTO v_total_lessons
  FROM public.lessons l
  WHERE l.course_id = _course_id
    AND l.is_published = true;

  SELECT COUNT(*)::integer INTO v_completed_lessons
  FROM public.lesson_progress lp
  JOIN public.lessons l ON l.id = lp.lesson_id
  WHERE lp.user_id = _user_id
    AND lp.course_id = _course_id
    AND lp.completed = true
    AND l.is_published = true;

  SELECT EXISTS (
    SELECT 1
    FROM public.html_quizzes q
    WHERE q.course_id = _course_id
      AND q.lesson_id IS NULL
      AND q.is_published = true
  ) INTO v_has_final_exam;

  SELECT EXISTS (
    SELECT 1
    FROM public.quiz_attempts qa
    JOIN public.html_quizzes q ON q.id = qa.html_quiz_record_id
    WHERE qa.user_id = _user_id
      AND qa.course_id = _course_id
      AND qa.html_quiz_id = 'full'
      AND q.course_id = _course_id
      AND q.lesson_id IS NULL
      AND q.is_published = true
      AND qa.percentage >= q.completion_passing_percentage
  ) INTO v_passed_final_exam;

  v_total_steps := v_total_lessons + CASE WHEN v_has_final_exam THEN 1 ELSE 0 END;
  v_completed_steps := v_completed_lessons
    + CASE WHEN v_has_final_exam AND v_passed_final_exam THEN 1 ELSE 0 END;
  v_percentage := CASE
    WHEN v_total_steps > 0 THEN ROUND((v_completed_steps::numeric / v_total_steps) * 100)::integer
    ELSE 0
  END;

  UPDATE public.enrollments
  SET progress_percentage = v_percentage,
      progress = v_percentage,
      completed = (v_total_steps > 0 AND v_completed_steps >= v_total_steps),
      updated_at = now()
  WHERE user_id = _user_id
    AND course_id = _course_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_enrollment_progress()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_course_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_user_id := OLD.user_id;
    v_course_id := OLD.course_id;
  ELSE
    v_user_id := NEW.user_id;
    v_course_id := NEW.course_id;
  END IF;

  PERFORM public.recalculate_enrollment_progress(v_user_id, v_course_id);
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_lesson_from_html_quiz_attempt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_quiz public.html_quizzes%ROWTYPE;
  v_lesson_id uuid;
  v_lesson_course_id uuid;
  v_section_number integer;
BEGIN
  IF NEW.html_quiz_id IS NULL OR NEW.html_quiz_record_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_quiz
  FROM public.html_quizzes
  WHERE id = NEW.html_quiz_record_id;

  IF NOT FOUND OR NOT v_quiz.is_published THEN
    RETURN NEW;
  END IF;

  v_lesson_id := v_quiz.lesson_id;
  IF v_lesson_id IS NULL AND NEW.html_quiz_id ~ '^s[1-5]$' THEN
    v_section_number := substring(NEW.html_quiz_id FROM 2)::integer;
    SELECT l.id INTO v_lesson_id
    FROM public.lessons l
    WHERE l.course_id = COALESCE(v_quiz.course_id, NEW.course_id)
      AND l.is_published = true
    ORDER BY l.sort_order, l.created_at, l.id
    OFFSET v_section_number - 1
    LIMIT 1;
  END IF;

  IF v_lesson_id IS NOT NULL
    AND NEW.percentage >= v_quiz.completion_passing_percentage
    AND EXISTS (
      SELECT 1
      FROM public.enrollments e
      WHERE e.user_id = NEW.user_id
        AND e.course_id = COALESCE(v_quiz.course_id, NEW.course_id)
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.html_quizzes required_quiz
      WHERE required_quiz.lesson_id = v_lesson_id
        AND required_quiz.is_published = true
        AND NOT EXISTS (
          SELECT 1
          FROM public.quiz_attempts qa
          WHERE qa.user_id = NEW.user_id
            AND qa.course_id = COALESCE(v_quiz.course_id, NEW.course_id)
            AND qa.html_quiz_record_id = required_quiz.id
            AND qa.html_quiz_id IS NOT NULL
            AND qa.percentage >= required_quiz.completion_passing_percentage
        )
    )
  THEN
    SELECT l.course_id INTO v_lesson_course_id
    FROM public.lessons l
    WHERE l.id = v_lesson_id
      AND l.is_published = true;

    IF v_lesson_course_id = COALESCE(v_quiz.course_id, NEW.course_id) THEN
      PERFORM set_config('app.authorized_lesson_completion', 'true', true);
      INSERT INTO public.lesson_progress (
        user_id, lesson_id, course_id, completed, last_watched_at
      )
      VALUES (
        NEW.user_id, v_lesson_id, v_lesson_course_id, true, now()
      )
      ON CONFLICT (user_id, lesson_id)
      DO UPDATE SET
        completed = true,
        last_watched_at = EXCLUDED.last_watched_at;
    END IF;
  END IF;

  IF NEW.course_id IS NOT NULL THEN
    PERFORM public.recalculate_enrollment_progress(NEW.user_id, NEW.course_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_complete_lesson_from_html_quiz_attempt ON public.quiz_attempts;
CREATE TRIGGER trg_complete_lesson_from_html_quiz_attempt
AFTER INSERT ON public.quiz_attempts
FOR EACH ROW
WHEN (NEW.html_quiz_id IS NOT NULL)
EXECUTE FUNCTION public.complete_lesson_from_html_quiz_attempt();

DO $$
DECLARE
  enrollment_row record;
BEGIN
  PERFORM set_config('app.authorized_lesson_completion', 'true', true);

  WITH mapped_attempts AS (
    SELECT
      qa.user_id,
      COALESCE(q.course_id, qa.course_id) AS course_id,
      COALESCE(q.lesson_id, section_lesson.id) AS lesson_id
    FROM public.quiz_attempts qa
    JOIN public.html_quizzes q ON q.id = qa.html_quiz_record_id
    LEFT JOIN LATERAL (
      SELECT l.id
      FROM public.lessons l
      WHERE q.lesson_id IS NULL
        AND l.course_id = COALESCE(q.course_id, qa.course_id)
        AND l.is_published = true
        AND qa.html_quiz_id ~ '^s[1-5]$'
      ORDER BY l.sort_order, l.created_at, l.id
      OFFSET CASE
        WHEN qa.html_quiz_id ~ '^s[1-5]$'
        THEN substring(qa.html_quiz_id FROM 2)::integer - 1
        ELSE 0
      END
      LIMIT 1
    ) section_lesson ON true
    WHERE q.is_published = true
      AND qa.html_quiz_id IS NOT NULL
      AND qa.html_quiz_id <> 'full'
      AND qa.percentage >= q.completion_passing_percentage
  )
  INSERT INTO public.lesson_progress (
    user_id, lesson_id, course_id, completed, last_watched_at
  )
  SELECT DISTINCT
    attempt.user_id, attempt.lesson_id, attempt.course_id, true, now()
  FROM mapped_attempts attempt
  JOIN public.lessons l
    ON l.id = attempt.lesson_id
    AND l.course_id = attempt.course_id
    AND l.is_published = true
  JOIN public.enrollments e
    ON e.user_id = attempt.user_id
    AND e.course_id = attempt.course_id
  WHERE attempt.lesson_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.html_quizzes required_quiz
      WHERE required_quiz.lesson_id = attempt.lesson_id
        AND required_quiz.is_published = true
        AND NOT EXISTS (
          SELECT 1
          FROM public.quiz_attempts qa
          WHERE qa.user_id = attempt.user_id
            AND qa.course_id = attempt.course_id
            AND qa.html_quiz_record_id = required_quiz.id
            AND qa.html_quiz_id IS NOT NULL
            AND qa.percentage >= required_quiz.completion_passing_percentage
        )
    )
  ON CONFLICT (user_id, lesson_id)
  DO UPDATE SET completed = true, last_watched_at = now();

  FOR enrollment_row IN
    SELECT e.user_id, e.course_id FROM public.enrollments e
  LOOP
    PERFORM public.recalculate_enrollment_progress(enrollment_row.user_id, enrollment_row.course_id);
  END LOOP;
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
    SELECT 1 FROM public.enrollments e
    WHERE e.user_id = v_user_id AND e.course_id = _course_id
  ) THEN
    RAISE EXCEPTION 'Course enrollment required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.lessons l
    WHERE l.id = _lesson_id
      AND l.course_id = _course_id
      AND l.is_published = true
  ) THEN
    RAISE EXCEPTION 'Published lesson not found in course' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.html_quizzes q
    WHERE q.lesson_id = _lesson_id
      AND q.is_published = true
  ) AND EXISTS (
    SELECT 1
    FROM public.html_quizzes required_quiz
    WHERE required_quiz.lesson_id = _lesson_id
      AND required_quiz.is_published = true
      AND NOT EXISTS (
        SELECT 1
        FROM public.quiz_attempts qa
        WHERE qa.user_id = v_user_id
          AND qa.lesson_id = _lesson_id
          AND qa.course_id = _course_id
          AND qa.html_quiz_record_id = required_quiz.id
          AND qa.html_quiz_id IS NOT NULL
          AND qa.percentage >= required_quiz.completion_passing_percentage
      )
  ) THEN
    RAISE EXCEPTION 'Passing the lesson quiz is required' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('app.authorized_lesson_completion', 'true', true);
  INSERT INTO public.lesson_progress (
    user_id, lesson_id, course_id, completed, last_watched_at
  )
  VALUES (v_user_id, _lesson_id, _course_id, true, now())
  ON CONFLICT (user_id, lesson_id)
  DO UPDATE SET completed = true, last_watched_at = EXCLUDED.last_watched_at;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_html_quiz_attempt(
  _html_quiz_record_id uuid,
  _html_quiz_id text,
  _score integer,
  _total integer,
  _wrong_ids jsonb DEFAULT NULL,
  _duration_seconds integer DEFAULT NULL
)
RETURNS public.quiz_attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_quiz public.html_quizzes%ROWTYPE;
  v_course_id uuid;
  v_lesson_course_id uuid;
  v_attempt_number integer;
  v_attempt public.quiz_attempts%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF _html_quiz_record_id IS NULL
    OR _html_quiz_id IS NULL
    OR _html_quiz_id NOT IN ('s1', 's2', 's3', 's4', 's5', 'full')
  THEN
    RAISE EXCEPTION 'Invalid HTML quiz identifier' USING ERRCODE = '22023';
  END IF;

  IF _total IS NULL OR _total <= 0 OR _score IS NULL OR _score < 0 OR _score > _total THEN
    RAISE EXCEPTION 'Invalid quiz score' USING ERRCODE = '22023';
  END IF;
  IF _duration_seconds IS NOT NULL AND _duration_seconds < 0 THEN
    RAISE EXCEPTION 'Invalid quiz duration' USING ERRCODE = '22023';
  END IF;
  IF _wrong_ids IS NOT NULL AND jsonb_typeof(_wrong_ids) <> 'array' THEN
    RAISE EXCEPTION 'Invalid wrong answer ids' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_quiz
  FROM public.html_quizzes
  WHERE id = _html_quiz_record_id;

  IF NOT FOUND OR NOT v_quiz.is_published THEN
    RAISE EXCEPTION 'Quiz not found or not published' USING ERRCODE = 'P0002';
  END IF;

  v_course_id := v_quiz.course_id;
  IF v_quiz.lesson_id IS NOT NULL THEN
    SELECT course_id INTO v_lesson_course_id
    FROM public.lessons
    WHERE id = v_quiz.lesson_id;
    IF NOT FOUND OR (v_course_id IS NOT NULL AND v_course_id <> v_lesson_course_id) THEN
      RAISE EXCEPTION 'Quiz lesson does not belong to its course' USING ERRCODE = '22023';
    END IF;
    v_course_id := v_lesson_course_id;
  END IF;

  IF v_quiz.access_type = 'course_enrolled'
    AND (
      v_course_id IS NULL
      OR (
        NOT EXISTS (
          SELECT 1 FROM public.enrollments e
          WHERE e.user_id = v_user_id AND e.course_id = v_course_id
        )
        AND NOT public.has_role(v_user_id, 'admin'::public.app_role)
      )
    )
  THEN
    RAISE EXCEPTION 'Course enrollment required' USING ERRCODE = '42501';
  ELSIF v_quiz.access_type NOT IN ('public', 'authenticated', 'course_enrolled') THEN
    RAISE EXCEPTION 'Quiz access type is invalid' USING ERRCODE = '22023';
  END IF;

  IF v_course_id IS NOT NULL
    AND v_quiz.lesson_id IS NULL
    AND _html_quiz_id = 'full'
    AND NOT public.has_role(v_user_id, 'admin'::public.app_role)
  THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.user_id = v_user_id AND e.course_id = v_course_id
    ) THEN
      RAISE EXCEPTION 'Course enrollment required' USING ERRCODE = '42501';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.lessons l
      WHERE l.course_id = v_course_id
        AND l.is_published = true
        AND NOT EXISTS (
          SELECT 1 FROM public.lesson_progress lp
          WHERE lp.user_id = v_user_id
            AND lp.course_id = v_course_id
            AND lp.lesson_id = l.id
            AND lp.completed = true
        )
    ) THEN
      RAISE EXCEPTION 'Complete all course lessons before the final exam' USING ERRCODE = '42501';
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || _html_quiz_record_id::text || ':' || _html_quiz_id, 0)
  );
  SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
  FROM public.quiz_attempts
  WHERE user_id = v_user_id
    AND html_quiz_record_id = _html_quiz_record_id
    AND html_quiz_id = _html_quiz_id;

  INSERT INTO public.quiz_attempts (
    quiz_id, user_id, score, passed, answers, html_quiz_id,
    html_quiz_record_id, lesson_id, course_id, attempt_number,
    total, percentage, duration_seconds, wrong_ids, created_at
  )
  VALUES (
    NULL, v_user_id, _score, false, '[]'::jsonb, _html_quiz_id,
    _html_quiz_record_id, v_quiz.lesson_id, v_course_id, v_attempt_number,
    _total, ROUND((_score::numeric / _total::numeric) * 100),
    _duration_seconds, _wrong_ids, now()
  )
  RETURNING * INTO v_attempt;

  RETURN v_attempt;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_linked_student_course_progress(
  _student_user_ids uuid[]
)
RETURNS TABLE (
  student_user_id uuid,
  course_id uuid,
  course_title text,
  lesson_id uuid,
  lesson_title text,
  lesson_completed boolean,
  completed_lessons integer,
  total_lessons integer,
  lesson_completion_percentage integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH eligible_enrollments AS (
    SELECT e.user_id, e.course_id
    FROM public.enrollments e
    WHERE e.user_id = ANY(_student_user_ids)
      AND EXISTS (
        SELECT 1
        FROM public.teacher_students ts
        JOIN public.teacher_applications ta ON ta.id = ts.teacher_id
        WHERE ts.student_user_id = e.user_id
          AND ta.instructor_user_id = auth.uid()
      )
  ),
  progress_totals AS (
    SELECT
      ee.user_id,
      ee.course_id,
      COUNT(l.id)::integer AS total_lessons,
      COUNT(l.id) FILTER (WHERE lp.completed = true)::integer AS completed_lessons
    FROM eligible_enrollments ee
    JOIN public.lessons l ON l.course_id = ee.course_id AND l.is_published = true
    LEFT JOIN public.lesson_progress lp
      ON lp.user_id = ee.user_id
      AND lp.course_id = ee.course_id
      AND lp.lesson_id = l.id
    GROUP BY ee.user_id, ee.course_id
  )
  SELECT
    ee.user_id,
    ee.course_id,
    c.title,
    l.id,
    l.title,
    COALESCE(lp.completed, false),
    pt.completed_lessons,
    pt.total_lessons,
    ROUND(pt.completed_lessons::numeric / NULLIF(pt.total_lessons, 0) * 100)::integer
  FROM eligible_enrollments ee
  JOIN public.courses c ON c.id = ee.course_id
  JOIN public.lessons l ON l.course_id = ee.course_id AND l.is_published = true
  JOIN progress_totals pt ON pt.user_id = ee.user_id AND pt.course_id = ee.course_id
  LEFT JOIN public.lesson_progress lp
    ON lp.user_id = ee.user_id
    AND lp.course_id = ee.course_id
    AND lp.lesson_id = l.id
  ORDER BY ee.user_id, c.title, l.sort_order, l.id;
$$;

REVOKE ALL ON FUNCTION public.recalculate_enrollment_progress(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_lesson_from_html_quiz_attempt()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_linked_student_course_progress(uuid[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_linked_student_course_progress(uuid[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_lesson_complete(uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_html_quiz_attempt(uuid, text, integer, integer, jsonb, integer)
  TO authenticated;

DROP POLICY IF EXISTS "Read lesson videos if enrolled or admin" ON storage.objects;
DROP POLICY IF EXISTS "Read lesson videos if enrolled or preview" ON storage.objects;
DROP POLICY IF EXISTS "Read public preview lesson videos" ON storage.objects;
DROP POLICY IF EXISTS "Read enrolled lesson videos" ON storage.objects;
CREATE POLICY "Read lesson videos if enrolled or preview"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'lesson-videos'
    AND EXISTS (
      SELECT 1
      FROM public.lessons l
      JOIN public.courses c ON c.id = l.course_id
      WHERE (
        l.video_url = storage.objects.name
        OR position('/lesson-videos/' || storage.objects.name IN l.video_url) > 0
      )
      AND (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        OR (
          l.is_published = true
          AND (
            l.is_preview = true
            OR c.is_free = true
            OR EXISTS (
              SELECT 1 FROM public.enrollments e
              WHERE e.course_id = l.course_id
                AND e.user_id = auth.uid()
            )
          )
        )
      )
    )
  );

CREATE POLICY "Read public preview lesson videos"
  ON storage.objects FOR SELECT TO anon
  USING (
    bucket_id = 'lesson-videos'
    AND EXISTS (
      SELECT 1
      FROM public.lessons l
      JOIN public.courses c ON c.id = l.course_id
      WHERE (
        l.video_url = storage.objects.name
        OR position('/lesson-videos/' || storage.objects.name IN l.video_url) > 0
      )
        AND l.is_published = true
        AND (l.is_preview = true OR c.is_free = true)
    )
  );

UPDATE storage.buckets
SET public = false
WHERE id = 'lesson-videos';

NOTIFY pgrst, 'reload schema';
