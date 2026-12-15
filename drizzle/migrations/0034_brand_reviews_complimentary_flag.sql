ALTER TABLE public.brand_reviews ADD COLUMN IF NOT EXISTS complimentary boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.brand_reviews.complimentary IS 'Admin-set: reviewer received their piece free; shown as "Received a complimentary piece".';
GRANT SELECT (complimentary) ON public.brand_reviews TO anon, authenticated;
GRANT UPDATE (complimentary) ON public.brand_reviews TO authenticated;