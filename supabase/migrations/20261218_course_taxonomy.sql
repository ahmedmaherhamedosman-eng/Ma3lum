-- Course taxonomy backfill (2026-12-18 audit fixes).
-- The app already derives canonical category/subject/language/level in code
-- (src/lib/courseSubject.ts) and reads `language` when present, so this
-- migration makes the database match what the UI shows. Safe to re-run.

-- 1) Real language column instead of guessing from the title.
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS language TEXT;
UPDATE public.courses
SET language = CASE
  WHEN title ~* 'saat|english' THEN 'English'
  ELSE 'العربية'
END
WHERE language IS NULL OR language = '';

-- 2) Every published course gets a level (Tahsili/SAAT had none, so the
--    level filter hid them).
UPDATE public.courses
SET level = 'جميع المستويات'
WHERE is_published AND (level IS NULL OR btrim(level) = '');

-- 3) Canonical free-text category, matching the UI taxonomy:
--    bio/chem/physics -> علوم, math -> رياضيات, English -> لغات,
--    Noor Al-Bayan -> لغة عربية, digital -> تطوير ذاتي.
UPDATE public.courses SET category = 'علوم'
WHERE title ~* 'أحياء|احياء|بيئة|biology|كيمياء|chemistry|فيزياء|physics';
UPDATE public.courses SET category = 'رياضيات'
WHERE title ~* 'رياضيات|math';
UPDATE public.courses SET category = 'لغات'
WHERE title ~* 'professional english|english from zero';
UPDATE public.courses SET category = 'لغة عربية'
WHERE title ~* 'نور البيان';
UPDATE public.courses SET category = 'تطوير ذاتي'
WHERE title ~* 'تحول رقمي|الذكاء الاصطناعي';

-- 4) Keep the categories + course_categories join in sync with the
--    canonical category (admin/other surfaces may still read it).
INSERT INTO public.categories (name, slug, icon, sort_order)
VALUES
  ('علوم', 'science', 'Atom', 1),
  ('رياضيات', 'math', 'Calculator', 2),
  ('لغات', 'languages', 'Languages', 3),
  ('لغة عربية', 'arabic', 'BookOpen', 4),
  ('تطوير ذاتي', 'self-development', 'Sparkles', 5)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon;

DELETE FROM public.course_categories cc
USING public.courses c
WHERE cc.course_id = c.id AND c.is_published;

INSERT INTO public.course_categories (course_id, category_id)
SELECT c.id, cat.id
FROM public.courses c
JOIN public.categories cat ON cat.name = c.category
WHERE c.is_published
ON CONFLICT DO NOTHING;
