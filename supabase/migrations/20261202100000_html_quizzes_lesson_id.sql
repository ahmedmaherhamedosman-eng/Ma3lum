-- Link html_quizzes optionally to a specific lesson
alter table public.html_quizzes
  add column if not exists lesson_id uuid references public.lessons(id) on delete set null;

create index if not exists idx_html_quizzes_lesson_id
  on public.html_quizzes(lesson_id);

notify pgrst, 'reload schema';
