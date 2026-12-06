CREATE OR REPLACE FUNCTION public.guard_seat_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.plans; actor uuid := auth.uid(); taken integer;
BEGIN
 SELECT * INTO p FROM public.plans WHERE plan_id=NEW.plan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plan not found'; END IF;
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in to manage seat requests'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.plan_id IS DISTINCT FROM OLD.plan_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.request_id IS DISTINCT FROM OLD.request_id OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.waitlist_position IS DISTINCT FROM OLD.waitlist_position THEN RAISE EXCEPTION 'Request details cannot be changed'; END IF;
 END IF;
 IF NEW.user_id=p.user_id THEN RAISE EXCEPTION 'You cannot request your own plan'; END IF;
 IF TG_OP='INSERT' OR NEW.status='pending' THEN
  IF actor<>NEW.user_id OR NOT public.is_verified(actor) OR NEW.status<>'pending' THEN RAISE EXCEPTION 'Only the student can request a seat'; END IF;
  IF TG_OP='UPDATE' AND OLD.status NOT IN ('cancelled','declined') THEN RAISE EXCEPTION 'You already have a request for this plan'; END IF;
  IF p.status<>'open' THEN RAISE EXCEPTION 'This plan is not open'; END IF;
  IF (p.date+p.departure_time) AT TIME ZONE 'America/New_York' <= now() THEN RAISE EXCEPTION 'This plan has already departed'; END IF;
 ELSIF NEW.status IN ('accepted','declined') THEN
  IF actor<>p.user_id OR OLD.status<>'pending' THEN RAISE EXCEPTION 'Only the organizer can accept or decline pending requests'; END IF;
  IF p.status NOT IN ('open','full') OR (p.date+p.departure_time) AT TIME ZONE 'America/New_York' <= now() THEN RAISE EXCEPTION 'This plan is no longer available'; END IF;
 ELSIF NEW.status='cancelled' THEN
  IF actor<>NEW.user_id OR OLD.status NOT IN ('pending','accepted') THEN RAISE EXCEPTION 'Only the student can leave a pending or accepted request'; END IF;
 ELSE RAISE EXCEPTION 'Invalid request status change';
 END IF;
 IF NEW.status IN ('pending','accepted') THEN
  SELECT count(*) INTO taken FROM public.seat_requests WHERE plan_id=p.plan_id AND status='accepted' AND request_id<>NEW.request_id;
  IF taken>=p.capacity THEN RAISE EXCEPTION 'No seats left'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_seat_request BEFORE INSERT OR UPDATE ON public.seat_requests FOR EACH ROW EXECUTE FUNCTION public.guard_seat_request();
CREATE OR REPLACE FUNCTION public.sync_plan_seats() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.plans SET status=CASE WHEN (SELECT count(*) FROM public.seat_requests WHERE plan_id=NEW.plan_id AND status='accepted')>=capacity THEN 'full'::public.plan_status ELSE 'open'::public.plan_status END WHERE plan_id=NEW.plan_id AND status IN ('open','full');
 RETURN NEW;
END $$;
CREATE TRIGGER sync_plan_seats AFTER INSERT OR UPDATE ON public.seat_requests FOR EACH ROW EXECUTE FUNCTION public.sync_plan_seats();
CREATE OR REPLACE FUNCTION public.guard_plan_seats() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE taken integer;
BEGIN
 IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'The organizer cannot be changed'; END IF;
 SELECT count(*) INTO taken FROM public.seat_requests WHERE plan_id=NEW.plan_id AND status='accepted';
 IF NEW.capacity<taken THEN RAISE EXCEPTION 'Capacity cannot be less than accepted requests'; END IF;
 IF NEW.status IN ('open','full') THEN NEW.status:=CASE WHEN taken>=NEW.capacity THEN 'full'::public.plan_status ELSE 'open'::public.plan_status END; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_plan_seats BEFORE UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.guard_plan_seats();
CREATE OR REPLACE FUNCTION public.manage_seat_request(_plan_id uuid, _action text, _request_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE result uuid; actor uuid:=auth.uid(); existing public.seat_requests;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in to manage seat requests'; END IF;
 -- Serialize all decisions for a plan before locking its requests.
 PERFORM plan_id FROM public.plans WHERE plan_id=_plan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plan not found'; END IF;
 IF _action='request' THEN
  SELECT * INTO existing FROM public.seat_requests WHERE plan_id=_plan_id AND user_id=actor;
  IF FOUND THEN
   IF existing.status NOT IN ('cancelled','declined') THEN RAISE EXCEPTION 'You already have a request for this plan'; END IF;
   UPDATE public.seat_requests SET status='pending' WHERE request_id=existing.request_id RETURNING request_id INTO result;
  ELSE
   INSERT INTO public.seat_requests(plan_id,user_id,status) VALUES(_plan_id,actor,'pending') RETURNING request_id INTO result;
  END IF;
 ELSIF _action='leave' THEN
  UPDATE public.seat_requests SET status='cancelled' WHERE plan_id=_plan_id AND user_id=actor AND status IN ('pending','accepted') RETURNING request_id INTO result;
 ELSIF _action IN ('accept','decline') THEN
  UPDATE public.seat_requests SET status=CASE WHEN _action='accept' THEN 'accepted'::public.seat_request_status ELSE 'declined'::public.seat_request_status END WHERE request_id=_request_id AND plan_id=_plan_id AND status='pending' RETURNING request_id INTO result;
 ELSE RAISE EXCEPTION 'Unknown action'; END IF;
 IF result IS NULL THEN RAISE EXCEPTION 'This request is no longer available'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.manage_seat_request(uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_seat_request(uuid,text,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.guard_seat_request(), public.sync_plan_seats(), public.guard_plan_seats() FROM PUBLIC, anon, authenticated;