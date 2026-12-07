CREATE OR REPLACE FUNCTION public.announce_deposit_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  payer_name text;
  chat_plan_id uuid;
  payer_id uuid;
BEGIN
  IF NEW.status <> 'succeeded' OR (TG_OP = 'UPDATE' AND OLD.status = 'succeeded') THEN
    RETURN NEW;
  END IF;

  SELECT r.plan_id, r.user_id
  INTO chat_plan_id, payer_id
  FROM public.seat_requests r
  WHERE r.request_id = NEW.request_id;

  SELECT COALESCE(NULLIF(split_part(trim(p.name), ' ', 1), ''), 'UT student')
  INTO payer_name
  FROM public.profiles p
  WHERE p.user_id = payer_id;

  IF chat_plan_id IS NOT NULL AND payer_id IS NOT NULL THEN
    INSERT INTO public.messages (plan_id, user_id, body)
    VALUES (
      chat_plan_id,
      payer_id,
      COALESCE(payer_name, 'UT student') || ' paid the deposit. Seat confirmed!'
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER announce_deposit_confirmation_on_insert
AFTER INSERT ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.announce_deposit_confirmation();

CREATE TRIGGER announce_deposit_confirmation_on_status_update
AFTER UPDATE OF status ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.announce_deposit_confirmation();