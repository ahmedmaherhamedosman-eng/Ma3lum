-- Noor lab publish + old Noor course delete + taxonomy (2026-12-18, Ahmed approved)
BEGIN;
-- taxonomy/language/level/category sync (idempotent)
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS language TEXT;

-- NEW course (skip if already created)
INSERT INTO public.courses (title, description, price, is_free, is_published, category, level, language, instructor, image_url, preview_video_url, lessons_count, certificate_requirement)
SELECT 'مختبر تدريس نور البيان', 'مختبر عملي مجاني لمعلمي ومعلمات نور البيان: 22 درسًا بالفيديو، ولكل درس اختبار تفاعلي مرفق لقياس الفهم والتطبيق. الدروس مرتبة من التشخيص وتأسيس الحركات والمدود والسكون والتنوين والشدة واللامين الشمسية والقمرية، حتى عيادة الأخطاء والمشروع الختامي بتقديم حصة مصغّرة. البرنامج مجاني بالكامل ومفتوح للزوار، ولا يمنح شهادة أو اعتمادًا.', 0, true, true, 'لغة عربية', 'مبتدئ', 'العربية', '', 'https://drive.google.com/thumbnail?id=1ZdPc3F8JlPa-aTsYGvEriR87JvbKXrlU&sz=w1200',
 'https://drive.google.com/file/d/1jlYRKUdn_h0OzF6mrVKynQ199MypPC1J/view', 22, 'none'
WHERE NOT EXISTS (SELECT 1 FROM public.courses WHERE title='مختبر تدريس نور البيان');


INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 1: ما الذي أدرّسه في نور البيان', 'درس عملي من مختبر تدريس نور البيان حول: ما الذي أدرّسه في نور البيان. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: ما الذي أدرّسه في نور البيان. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1jlYRKUdn_h0OzF6mrVKynQ199MypPC1J/view', true, true, 1, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=1);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 1 - ما الذي أدرّسه في نور البيان', 'https://drive.google.com/file/d/13q2pxNzElGdxqyfq0Pwvg72jnYWCtI7G/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=1
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 2: شخّص من أين يبدأ الطالب', 'درس عملي من مختبر تدريس نور البيان حول: شخّص من أين يبدأ الطالب. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: شخّص من أين يبدأ الطالب. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/179gP3jwJatS3jxlm79jwHEXNmCcgmo-b/view', true, true, 2, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=2);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 2 - شخّص من أين يبدأ الطالب', 'https://drive.google.com/file/d/1wJAH7yMQF6jKBAUAaG_EiGncjw-lUKx2/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=2
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 3: حصة صغيرة أنا معًا أنت', 'درس عملي من مختبر تدريس نور البيان حول: حصة صغيرة أنا معًا أنت. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: حصة صغيرة أنا معًا أنت. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/138BkoQyBM1GVFhZV08lmqdeh-Ft8hgk8/view', true, true, 3, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=3);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 3 - حصة صغيرة أنا معًا أنت', 'https://drive.google.com/file/d/1nWE17KdL-mR49c0mk4VKIcAKOdQunCay/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=3
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 4: الأشكال المتشابهة', 'درس عملي من مختبر تدريس نور البيان حول: الأشكال المتشابهة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: الأشكال المتشابهة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1Zi3IJ_ZJbx0jsjucW7nGc__9_TTKSqxx/view', true, true, 4, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=4);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 4 - الأشكال المتشابهة', 'https://drive.google.com/file/d/1P-8beQwB6Wvj93t4D8qEsylL_9iu5Kc5/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=4
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 5: الفتحة من اسم الحرف إلى صوته', 'درس عملي من مختبر تدريس نور البيان حول: الفتحة من اسم الحرف إلى صوته. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: الفتحة من اسم الحرف إلى صوته. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1AANmLerQZdX_MpceUf1gws-Yg6oOTaCK/view', true, true, 5, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=5);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 5 - الفتحة من اسم الحرف إلى صوته', 'https://drive.google.com/file/d/1e05-pvgA4zcgnSuGRi8GSiF2hT-NddJV/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=5
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 6: الكسرة اعزلها ثم اخلطها بالفتحة', 'درس عملي من مختبر تدريس نور البيان حول: الكسرة اعزلها ثم اخلطها بالفتحة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: الكسرة اعزلها ثم اخلطها بالفتحة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1t43i93BWKJy3yubc02RNk0h_jv5SDjGx/view', true, true, 6, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=6);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 6 - الكسرة اعزلها ثم اخلطها بالفتحة', 'https://drive.google.com/file/d/1NI0LKoE094h6_TN5yxlhiXVg8Cu4MSxL/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=6
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 7: الضمة درّب على الحركات الثلاث', 'درس عملي من مختبر تدريس نور البيان حول: الضمة درّب على الحركات الثلاث. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: الضمة درّب على الحركات الثلاث. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1xy6KG_DCaFLloeXOeR4hR0YCqALCmEoB/view', true, true, 7, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=7);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 7 - الضمة درّب على الحركات الثلاث', 'https://drive.google.com/file/d/11DKftJcRN-kEaFlj5QOkNiivtdAN5CsH/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=7
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 8: مد الألف', 'درس عملي من مختبر تدريس نور البيان حول: مد الألف. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: مد الألف. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1EqUp-VedD_LmisFRCDyLeeIre-OwMzQP/view', true, true, 8, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=8);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 8 - مد الألف', 'https://drive.google.com/file/d/123r4TUfCePup5_b3gAzguJ1-Lkrgwp8c/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=8
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 9: مد الياء', 'درس عملي من مختبر تدريس نور البيان حول: مد الياء. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: مد الياء. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1h_nsn3DFs40Z-QQkizU4-dGPiQhBBoAx/view', true, true, 9, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=9);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 9 - مد الياء', 'https://drive.google.com/file/d/1iMI0cl9BUANs2rsTFqyCJyXPhbSYrGAa/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=9
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 10: مد الواو ومراجعة المدود الثلاثة', 'درس عملي من مختبر تدريس نور البيان حول: مد الواو ومراجعة المدود الثلاثة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: مد الواو ومراجعة المدود الثلاثة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1aNVrcarZYaIa8gc7F5FUNLi1isgwmHH4/view', true, true, 10, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=10);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 10 - مد الواو ومراجعة المدود الثلاثة', 'https://drive.google.com/file/d/1O6o1WDmLE-m6FUXcDgmZjD5gV9rn6fZP/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=10
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 11: السكون اربط الحرف بما قبله', 'درس عملي من مختبر تدريس نور البيان حول: السكون اربط الحرف بما قبله. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: السكون اربط الحرف بما قبله. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1GsMC3gB0LJlGZ30cU2ztKRb88jP0UsKU/view', true, true, 11, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=11);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 11 - السكون اربط الحرف بما قبله', 'https://drive.google.com/file/d/1AKhDYrxIyFDvEbkrKEhxLZG59Ris5bW8/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=11
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 12: السكون داخل الكلمة من المقطع إلى القراءة المتصلة', 'درس عملي من مختبر تدريس نور البيان حول: السكون داخل الكلمة من المقطع إلى القراءة المتصلة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: السكون داخل الكلمة من المقطع إلى القراءة المتصلة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1kVkZZ1Ub1yrf6sCvJ3jcP7EiXLNTJyby/view', true, true, 12, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=12);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 12 - السكون داخل الكلمة من المقطع إلى القراءة المتصلة', 'https://drive.google.com/file/d/1GBk2ywZlVT-IF9t-rX_rFxbpoeVBhwou/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=12
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 13: اللام القمرية ماذا يتغير عند الوصل', 'درس عملي من مختبر تدريس نور البيان حول: اللام القمرية ماذا يتغير عند الوصل. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: اللام القمرية ماذا يتغير عند الوصل. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1CU5l7XxeDR4O58-Eo38eAqJ78wFcRf8G/view', true, true, 13, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=13);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 13 - اللام القمرية ماذا يتغير عند الوصل', 'https://drive.google.com/file/d/1sZC9C1gxAyo01Xd0xDryPscF8aJJjZCS/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=13
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 14: تنوين الفتح نسمع النون ولا نكتب حرف نون', 'درس عملي من مختبر تدريس نور البيان حول: تنوين الفتح نسمع النون ولا نكتب حرف نون. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: تنوين الفتح نسمع النون ولا نكتب حرف نون. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1kDOb08ogE82E0bAC_SRQaFJ5f3O4rMB6/view', true, true, 14, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=14);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 14 - تنوين الفتح نسمع النون ولا نكتب حرف نون', 'https://drive.google.com/file/d/15L7VRkMdZtMGt5VDnLRdKP7p8Lwsg_rV/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=14
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 15: تنوين الكسر والضم ميّز الصوت والرمز', 'درس عملي من مختبر تدريس نور البيان حول: تنوين الكسر والضم ميّز الصوت والرمز. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: تنوين الكسر والضم ميّز الصوت والرمز. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1KD7LTDlq1DHUjXvuEXMjQ5tvu2yFhwli/view', true, true, 15, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=15);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 15 - تنوين الكسر والضم ميّز الصوت والرمز', 'https://drive.google.com/file/d/1Ir1kHETFewi-CyfJXfx0Vyw8ZllNxrXa/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=15
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 16: مراجعة التنوين لا تضف النون ولا تسقطها', 'درس عملي من مختبر تدريس نور البيان حول: مراجعة التنوين لا تضف النون ولا تسقطها. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: مراجعة التنوين لا تضف النون ولا تسقطها. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/18A3LYOoVjDptwsBHnVWtCtud2UYuUtZL/view', true, true, 16, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=16);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 16 - مراجعة التنوين لا تضف النون ولا تسقطها', 'https://drive.google.com/file/d/1IQGebtF-nRDN4Ye5kBTrIioxvTHVVraX/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=16
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 17: الشدة حرف يكتب مرة ويسمع مضعّفًا', 'درس عملي من مختبر تدريس نور البيان حول: الشدة حرف يكتب مرة ويسمع مضعّفًا. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: الشدة حرف يكتب مرة ويسمع مضعّفًا. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1k5cv8BseQtmTRwwZt0Exu6tJkMd8uddh/view', true, true, 17, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=17);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 17 - الشدة حرف يكتب مرة ويسمع مضعّفًا', 'https://drive.google.com/file/d/1ofbyTVfB1YU_XES9TAon8LBBiEEJf-2t/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=17
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 18: الشدة مع المد والتنوين عالج خطأ واحدًا', 'درس عملي من مختبر تدريس نور البيان حول: الشدة مع المد والتنوين عالج خطأ واحدًا. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: الشدة مع المد والتنوين عالج خطأ واحدًا. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1rM8UUIOISnKEOxnDWIHISijYD18yoJpK/view', true, true, 18, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=18);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 18 - الشدة مع المد والتنوين عالج خطأ واحدًا', 'https://drive.google.com/file/d/1gMlQijcfNBbz58FecfLomwfrZsaSnJpL/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=18
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 19: اللام الشمسية اللام تكتب والحرف التالي يشدّد', 'درس عملي من مختبر تدريس نور البيان حول: اللام الشمسية اللام تكتب والحرف التالي يشدّد. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: اللام الشمسية اللام تكتب والحرف التالي يشدّد. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1iBLBUJxb_vvP11goSeaM3u5nSDoDZTvV/view', true, true, 19, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=19);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 19 - اللام الشمسية اللام تكتب والحرف التالي يشدّد', 'https://drive.google.com/file/d/1qSg-16RuhIyOUeDoaHZR06GiLCAZ38aZ/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=19
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 20: من الكلمة إلى جملة ذات معنى وإملاء قصير', 'درس عملي من مختبر تدريس نور البيان حول: من الكلمة إلى جملة ذات معنى وإملاء قصير. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: من الكلمة إلى جملة ذات معنى وإملاء قصير. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1hOGwUA37_s-RJBjarTmkQ2vie0kqq1xK/view', true, true, 20, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=20);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 20 - من الكلمة إلى جملة ذات معنى وإملاء قصير', 'https://drive.google.com/file/d/1MNvQLk9iKh7qA7TkJg5u_8qQeucFZcT9/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=20
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 21: عيادة الأخطاء ماذا أصحّح أولًا', 'درس عملي من مختبر تدريس نور البيان حول: عيادة الأخطاء ماذا أصحّح أولًا. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: عيادة الأخطاء ماذا أصحّح أولًا. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1Ff211nF0dKQSfj4dwRD79UHH0yq5qwln/view', true, true, 21, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=21);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 21 - عيادة الأخطاء ماذا أصحّح أولًا', 'https://drive.google.com/file/d/1fR_I5UIpcUgvpJRU6waZOV8kh7-mSPBl/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=21
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.chapters (course_id, title, sort_order)
SELECT id, 'دروس المختبر', 1 FROM public.courses WHERE title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.chapters ch JOIN public.courses c ON c.id=ch.course_id WHERE c.title='مختبر تدريس نور البيان');
INSERT INTO public.lessons (course_id, chapter_id, title, description, content, video_url, is_preview, is_published, sort_order, lesson_type, duration_minutes)
SELECT c.id, ch.id, 'الدرس 22: المشروع الختامي قدّم حصة مصغّرة', 'درس عملي من مختبر تدريس نور البيان حول: المشروع الختامي قدّم حصة مصغّرة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'درس عملي من مختبر تدريس نور البيان حول: المشروع الختامي قدّم حصة مصغّرة. شاهد الفيديو ثم حل الاختبار التفاعلي المرفق بالدرس.', 'https://drive.google.com/file/d/1jY0jYagWHwbdBGr1pbnhmR5d_28wrAq8/view', true, true, 22, 'regular', 0
FROM public.courses c JOIN public.chapters ch ON ch.course_id=c.id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.course_id=c.id AND l.sort_order=22);
INSERT INTO public.lesson_resources (lesson_id, title, file_url, file_type, sort_order)
SELECT l.id, 'اختبار الدرس 22 - المشروع الختامي قدّم حصة مصغّرة', 'https://drive.google.com/file/d/1Yp9qbc7CxUM1rt2pfZhdyNnjwiL-SaNq/view', 'html', 1
FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان' AND l.sort_order=22
AND NOT EXISTS (SELECT 1 FROM public.lesson_resources r WHERE r.lesson_id=l.id);

INSERT INTO public.lesson_video_sources (lesson_id, video_url)
SELECT l.id, l.video_url FROM public.lessons l JOIN public.courses c ON c.id=l.course_id
WHERE c.title='مختبر تدريس نور البيان'
AND NOT EXISTS (SELECT 1 FROM public.lesson_video_sources v WHERE v.lesson_id=l.id);
UPDATE public.courses SET lessons_count=22, is_published=true, is_free=true, price=0 WHERE title='مختبر تدريس نور البيان';
INSERT INTO public.categories (name, slug, icon, sort_order) VALUES
 ('علوم','science','Atom',1),('رياضيات','math','Calculator',2),('لغات','languages','Languages',3),('لغة عربية','arabic','BookOpen',4),('تطوير ذاتي','self-development','Sparkles',5)
ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, icon=EXCLUDED.icon;
-- taxonomy backfills
UPDATE public.courses SET language=CASE WHEN title ~* 'saat|english' THEN 'English' ELSE 'العربية' END WHERE language IS NULL OR language='';
UPDATE public.courses SET level='جميع المستويات' WHERE is_published AND (level IS NULL OR btrim(level)='');
UPDATE public.courses SET category='علوم' WHERE title ~* 'أحياء|احياء|بيئة|biology|كيمياء|chemistry|فيزياء|physics';
UPDATE public.courses SET category='رياضيات' WHERE title ~* 'رياضيات|math';
UPDATE public.courses SET category='لغات' WHERE title ~* 'professional english|english from zero';
UPDATE public.courses SET category='لغة عربية' WHERE title ~* 'نور البيان';
UPDATE public.courses SET category='تطوير ذاتي' WHERE title ~* 'تحول رقمي|الذكاء الاصطناعي';
DELETE FROM public.course_categories cc USING public.courses c WHERE cc.course_id=c.id AND c.is_published;
INSERT INTO public.course_categories (course_id, category_id)
SELECT c.id, cat.id FROM public.courses c JOIN public.categories cat ON cat.name=c.category WHERE c.is_published
ON CONFLICT DO NOTHING;
-- students_count = real enrollments (card vs course page consistency)
UPDATE public.courses c SET students_count=(SELECT count(*) FROM public.enrollments e WHERE e.course_id=c.id);
-- DELETE old Noor course permanently (dependents first)
DO $$
DECLARE old_id uuid := '36acdcda-59bf-48be-a712-2625588689f6'; t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['lesson_video_sources','lesson_resources','lesson_comments','lesson_progress','html_quiz_attempts','quiz_attempts'] LOOP
    IF to_regclass('public.'||t) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE lesson_id IN (SELECT id FROM public.lessons WHERE course_id=$1)',t) USING old_id;
    END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY['cart_items','certificates','course_reviews','enrollments','html_quizzes','live_sessions','payments','quizzes','course_categories','lessons','chapters'] LOOP
    IF to_regclass('public.'||t) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE course_id=$1',t) USING old_id;
    END IF;
  END LOOP;
  DELETE FROM public.courses WHERE id=old_id;
END $$;
COMMIT;
-- verify
SELECT id,title,price,is_free,is_published,lessons_count FROM public.courses WHERE title LIKE '%نور البيان%';
SELECT count(*) AS lab_lessons FROM public.lessons l JOIN public.courses c ON c.id=l.course_id WHERE c.title='مختبر تدريس نور البيان';
SELECT count(*) AS published_courses FROM public.courses WHERE is_published;
