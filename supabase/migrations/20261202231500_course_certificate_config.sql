-- Add per-course certificate customization config
ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS certificate_config JSONB DEFAULT NULL;
