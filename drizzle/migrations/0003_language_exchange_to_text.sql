ALTER TABLE public.plans ALTER COLUMN language_exchange DROP DEFAULT;
ALTER TABLE public.plans ALTER COLUMN language_exchange DROP NOT NULL;
ALTER TABLE public.plans ALTER COLUMN language_exchange TYPE text USING NULL;
COMMENT ON COLUMN public.plans.language_exchange IS NULL;
ALTER TABLE public.plans DROP COLUMN language_exchange_pair;