alter table public.teacher_applications add column if not exists birth_date date;
comment on column public.teacher_applications.birth_date is 'Teacher date of birth collected at signup/application';
