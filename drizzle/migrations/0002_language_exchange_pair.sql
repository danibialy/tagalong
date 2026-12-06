ALTER TABLE public.plans ADD COLUMN language_exchange_pair text;
COMMENT ON COLUMN public.plans.language_exchange IS 'DEPRECATED: replaced by language_exchange_pair';