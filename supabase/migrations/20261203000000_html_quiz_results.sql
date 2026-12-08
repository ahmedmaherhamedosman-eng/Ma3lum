ALTER TABLE public.quiz_attempts
  ALTER COLUMN quiz_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS html_quiz_id text,
  ADD COLUMN IF NOT EXISTS html_quiz_record_id uuid REFERENCES public.html_quizzes(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS lesson_id uuid REFERENCES public.lessons(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS attempt_number integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS total integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS percentage numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duration_seconds integer,
  ADD COLUMN IF NOT EXISTS wrong_ids jsonb,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'quiz_attempts_quiz_kind_check'
      AND conrelid = 'public.quiz_attempts'::regclass
  ) THEN
    ALTER TABLE public.quiz_attempts
      ADD CONSTRAINT quiz_attempts_quiz_kind_check
      CHECK (
        (html_quiz_id IS NULL AND quiz_id IS NOT NULL)
        OR (
          html_quiz_id IS NOT NULL
          AND html_quiz_id IN ('s1', 's2', 's3', 's4', 's5', 'full')
          AND quiz_id IS NULL
          AND html_quiz_record_id IS NOT NULL
          AND total > 0
          AND score >= 0
          AND score <= total
        )
      );
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quiz_attempts_html_attempt_unique
  ON public.quiz_attempts(user_id, html_quiz_record_id, html_quiz_id, attempt_number)
  WHERE html_quiz_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_compute_quiz_attempt_score ON public.quiz_attempts;
CREATE TRIGGER trg_compute_quiz_attempt_score
BEFORE INSERT OR UPDATE ON public.quiz_attempts
FOR EACH ROW
WHEN (NEW.html_quiz_id IS NULL)
EXECUTE FUNCTION public.compute_quiz_attempt_score();

CREATE OR REPLACE FUNCTION public.prevent_enrollment_progress_forgery()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF v_role IS DISTINCT FROM 'service_role' AND pg_trigger_depth() <= 1 THEN
    NEW.progress_percentage := OLD.progress_percentage;
    NEW.progress := OLD.progress;
    NEW.completed := OLD.completed;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_lesson_completion_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_duration_minutes integer;
  v_required_seconds integer;
  v_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF v_role = 'service_role' THEN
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

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || _html_quiz_record_id::text || ':' || _html_quiz_id, 0)
  );

  SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
  FROM public.quiz_attempts
  WHERE user_id = v_user_id
    AND html_quiz_record_id = _html_quiz_record_id
    AND html_quiz_id = _html_quiz_id;

  INSERT INTO public.quiz_attempts (
    quiz_id,
    user_id,
    score,
    passed,
    answers,
    html_quiz_id,
    html_quiz_record_id,
    lesson_id,
    course_id,
    attempt_number,
    total,
    percentage,
    duration_seconds,
    wrong_ids,
    created_at
  )
  VALUES (
    NULL,
    v_user_id,
    _score,
    false,
    '[]'::jsonb,
    _html_quiz_id,
    _html_quiz_record_id,
    v_quiz.lesson_id,
    v_course_id,
    v_attempt_number,
    _total,
    ROUND((_score::numeric / _total::numeric) * 100),
    _duration_seconds,
    _wrong_ids,
    now()
  )
  RETURNING * INTO v_attempt;

  RETURN v_attempt;
END;
$$;

REVOKE ALL ON FUNCTION public.save_html_quiz_attempt(uuid, text, integer, integer, jsonb, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_html_quiz_attempt(uuid, text, integer, integer, jsonb, integer)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.is_linked_teacher_student(_student_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_students ts
    JOIN public.teacher_applications ta ON ta.id = ts.teacher_id
    WHERE ts.student_user_id = _student_user_id
      AND ta.instructor_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.instructor_can_view_html_quiz(_html_quiz_record_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.html_quizzes q
    LEFT JOIN public.lessons l ON l.id = q.lesson_id
    JOIN public.teacher_students ts ON true
    JOIN public.teacher_applications ta ON ta.id = ts.teacher_id
    JOIN public.enrollments e ON e.user_id = ts.student_user_id
      AND e.course_id = COALESCE(q.course_id, l.course_id)
    WHERE q.id = _html_quiz_record_id
      AND q.is_published = true
      AND ta.instructor_user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_linked_teacher_student(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_linked_teacher_student(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.instructor_can_view_html_quiz(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.instructor_can_view_html_quiz(uuid) TO authenticated;

DROP POLICY IF EXISTS "Instructors can view linked students quiz_attempts" ON public.quiz_attempts;
CREATE POLICY "Instructors can view linked students quiz_attempts"
  ON public.quiz_attempts
  FOR SELECT
  TO authenticated
  USING (
    html_quiz_id IS NOT NULL
    AND public.is_linked_teacher_student(quiz_attempts.user_id)
  );

GRANT SELECT ON public.quiz_attempts TO authenticated;

DROP POLICY IF EXISTS "Users create own attempts" ON public.quiz_attempts;
CREATE POLICY "Users create own attempts"
  ON public.quiz_attempts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND html_quiz_id IS NULL);

DROP POLICY IF EXISTS "Instructors can view linked students html quizzes" ON public.html_quizzes;
CREATE POLICY "Instructors can view linked students html quizzes"
  ON public.html_quizzes
  FOR SELECT
  TO authenticated
  USING (
    is_published = true
    AND public.instructor_can_view_html_quiz(html_quizzes.id)
  );

REVOKE EXECUTE ON FUNCTION public.prevent_enrollment_progress_forgery() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_lesson_completion_threshold() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
