ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS baths text,
  ADD COLUMN IF NOT EXISTS amenities jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS video_tour_url text,
  ADD COLUMN IF NOT EXISTS overview text NOT NULL DEFAULT '';