-- Ma3lum performance indexes (run in Supabase SQL editor)
create index if not exists idx_lessons_course_published_sort on public.lessons (course_id, is_published, sort_order);
create index if not exists idx_posts_status_published on public.posts (status, published_at desc);
create index if not exists idx_enrollments_course on public.enrollments (course_id);
create index if not exists idx_enrollments_user on public.enrollments (user_id);
create index if not exists idx_user_notifications_user_created on public.user_notifications (user_id, created_at desc);
alter table public.posts add column if not exists slug text;
create unique index if not exists idx_posts_slug on public.posts (slug) where slug is not null;
