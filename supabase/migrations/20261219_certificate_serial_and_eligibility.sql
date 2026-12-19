-- Certificate serials + eligibility: lessons 100% AND comprehensive final >=50%.
-- Serial format MA-YYYY-NNNNNN stored in certificates.verification_code (UNIQUE).
CREATE OR REPLACE FUNCTION public.is_eligible_for_certificate(_user_id uuid, _course_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_req text; v_progress integer := 0; v_best numeric;
BEGIN
  SELECT certificate_requirement INTO v_req FROM public.courses WHERE id = _course_id;
  IF v_req IS NULL OR v_req = 'none' THEN RETURN false; END IF;
  SELECT COALESCE(progress_percentage,0) INTO v_progress
  FROM public.enrollments WHERE user_id=_user_id AND course_id=_course_id;
  SELECT MAX(percentage) INTO v_best FROM public.quiz_attempts
  WHERE user_id=_user_id AND course_id=_course_id
    AND html_quiz_id='full' AND lesson_id IS NULL;
  RETURN v_progress >= 100 AND COALESCE(v_best,0) >= 50;
END $$;
GRANT EXECUTE ON FUNCTION public.is_eligible_for_certificate(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_html_attempt_passed()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.html_quiz_id IS NOT NULL THEN
    NEW.passed := COALESCE(NEW.percentage,0) >= 50;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_set_html_attempt_passed ON public.quiz_attempts;
CREATE TRIGGER trg_set_html_attempt_passed
BEFORE INSERT OR UPDATE ON public.quiz_attempts
FOR EACH ROW EXECUTE FUNCTION public.set_html_attempt_passed();

UPDATE public.courses SET certificate_requirement='both'
WHERE is_published=true AND certificate_requirement NOT IN ('none','both');
