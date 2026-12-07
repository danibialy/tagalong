CREATE OR REPLACE FUNCTION public.announce_plan_chat_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  sender_name text;
BEGIN
  IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' THEN
    SELECT COALESCE(NULLIF(split_part(trim(p.name), ' ', 1), ''), 'UT student')
    INTO sender_name
    FROM public.profiles p
    WHERE p.user_id = NEW.user_id;

    INSERT INTO public.messages (plan_id, user_id, body)
    VALUES (NEW.plan_id, NEW.user_id, COALESCE(sender_name, 'UT student') || ' cancelled this plan');
  ELSIF ROW(
    NEW.title, NEW.destination, NEW.plan_type, NEW.date, NEW.departure_time,
    NEW.estimated_return, NEW.capacity, NEW.cost_per_person, NEW.meeting_point,
    NEW.car_type, NEW.language_exchange, NEW.description, NEW.accommodation_link
  ) IS DISTINCT FROM ROW(
    OLD.title, OLD.destination, OLD.plan_type, OLD.date, OLD.departure_time,
    OLD.estimated_return, OLD.capacity, OLD.cost_per_person, OLD.meeting_point,
    OLD.car_type, OLD.language_exchange, OLD.description, OLD.accommodation_link
  ) THEN
    SELECT COALESCE(NULLIF(split_part(trim(p.name), ' ', 1), ''), 'UT student')
    INTO sender_name
    FROM public.profiles p
    WHERE p.user_id = NEW.user_id;

    INSERT INTO public.messages (plan_id, user_id, body)
    VALUES (NEW.plan_id, NEW.user_id, COALESCE(sender_name, 'UT student') || ' updated the plan');
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER announce_plan_chat_change
AFTER UPDATE ON public.plans
FOR EACH ROW
EXECUTE FUNCTION public.announce_plan_chat_change();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END;
$$;