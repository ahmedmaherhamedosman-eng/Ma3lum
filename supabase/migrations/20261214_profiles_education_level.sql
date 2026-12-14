-- Allow primary-school level (ابتدائي) in student profiles.
alter table public.profiles drop constraint if exists profiles_education_level_check;
alter table public.profiles add constraint profiles_education_level_check
  check (education_level is null or education_level in ('ابتدائي','إعدادي','ثانوي','جامعة'));
