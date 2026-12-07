ALTER TABLE public.seat_requests ADD COLUMN promoted_from_waitlist boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.guard_seat_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.plans; actor uuid := auth.uid(); taken integer;
BEGIN
 -- Waitlist joins, promotions and position shifts are validated by the functions that make them.
 IF current_setting('tagalong.internal', true) = 'on' THEN RETURN NEW; END IF;
 SELECT * INTO p FROM public.plans WHERE plan_id=NEW.plan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plan not found'; END IF;
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in to manage seat requests'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.plan_id IS DISTINCT FROM OLD.plan_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.request_id IS DISTINCT FROM OLD.request_id OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.waitlist_position IS DISTINCT FROM OLD.waitlist_position OR NEW.promoted_from_waitlist IS DISTINCT FROM OLD.promoted_from_waitlist THEN RAISE EXCEPTION 'Request details cannot be changed'; END IF;
 ELSIF NEW.waitlist_position IS NOT NULL OR NEW.promoted_from_waitlist THEN RAISE EXCEPTION 'Request details cannot be changed';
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

CREATE OR REPLACE FUNCTION public.handle_waitlist_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.plans; nxt public.seat_requests; taken integer; first_name text; prev text;
BEGIN
 prev := coalesce(current_setting('tagalong.internal', true), 'off');
 PERFORM set_config('tagalong.internal', 'on', true);
 -- Someone left the waitlist (or was promoted): everyone behind moves up.
 IF OLD.status='waitlisted' AND NEW.status<>'waitlisted' AND OLD.waitlist_position IS NOT NULL THEN
  UPDATE public.seat_requests SET waitlist_position=NULL WHERE request_id=NEW.request_id AND waitlist_position IS NOT NULL;
  UPDATE public.seat_requests SET waitlist_position=waitlist_position-1
   WHERE plan_id=NEW.plan_id AND status='waitlisted' AND waitlist_position>OLD.waitlist_position;
 END IF;
 -- An accepted student left: give the freed seat to the first student on the waitlist.
 IF OLD.status='accepted' AND NEW.status<>'accepted' THEN
  SELECT * INTO p FROM public.plans WHERE plan_id=NEW.plan_id;
  SELECT count(*) INTO taken FROM public.seat_requests WHERE plan_id=NEW.plan_id AND status='accepted';
  IF p.status IN ('open','full') AND taken<p.capacity AND (p.date+p.departure_time) AT TIME ZONE 'America/New_York' > now() THEN
   SELECT * INTO nxt FROM public.seat_requests WHERE plan_id=NEW.plan_id AND status='waitlisted' ORDER BY waitlist_position NULLS LAST, created_at LIMIT 1;
   IF FOUND THEN
    UPDATE public.seat_requests SET status='accepted', promoted_from_waitlist=true WHERE request_id=nxt.request_id;
    SELECT COALESCE(NULLIF(split_part(trim(name),' ',1),''),'UT student') INTO first_name FROM public.profiles WHERE user_id=nxt.user_id;
    INSERT INTO public.messages(plan_id,user_id,body) VALUES (NEW.plan_id, nxt.user_id, COALESCE(first_name,'UT student') || ' got a seat from the waitlist');
   END IF;
  END IF;
 END IF;
 PERFORM set_config('tagalong.internal', prev, true);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_waitlist_changes() FROM public, anon, authenticated;
CREATE TRIGGER handle_waitlist_changes AFTER UPDATE OF status ON public.seat_requests FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION public.handle_waitlist_changes();

CREATE OR REPLACE FUNCTION public.manage_seat_request(_plan_id uuid, _action text, _request_id uuid DEFAULT NULL::uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result uuid; actor uuid:=auth.uid(); existing public.seat_requests; p public.plans; pos integer;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in to manage seat requests'; END IF;
 -- Serialize all decisions for a plan before locking its requests.
 SELECT * INTO p FROM public.plans WHERE plan_id=_plan_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plan not found'; END IF;
 IF _action='request' THEN
  SELECT * INTO existing FROM public.seat_requests WHERE plan_id=_plan_id AND user_id=actor;
  IF FOUND THEN
   IF existing.status NOT IN ('cancelled','declined') THEN RAISE EXCEPTION 'You already have a request for this plan'; END IF;
   UPDATE public.seat_requests SET status='pending' WHERE request_id=existing.request_id RETURNING request_id INTO result;
  ELSE
   INSERT INTO public.seat_requests(plan_id,user_id,status) VALUES(_plan_id,actor,'pending') RETURNING request_id INTO result;
  END IF;
 ELSIF _action='waitlist' THEN
  IF p.user_id=actor THEN RAISE EXCEPTION 'You cannot join the waitlist of your own plan'; END IF;
  IF NOT public.is_verified(actor) THEN RAISE EXCEPTION 'Only verified students can join a waitlist'; END IF;
  IF p.status<>'full' THEN RAISE EXCEPTION 'Only full plans have a waitlist'; END IF;
  IF (p.date+p.departure_time) AT TIME ZONE 'America/New_York' <= now() THEN RAISE EXCEPTION 'This plan has already departed'; END IF;
  SELECT * INTO existing FROM public.seat_requests WHERE plan_id=_plan_id AND user_id=actor;
  IF FOUND AND existing.status NOT IN ('cancelled','declined') THEN RAISE EXCEPTION 'You already have a request for this plan'; END IF;
  SELECT COALESCE(max(waitlist_position),0)+1 INTO pos FROM public.seat_requests WHERE plan_id=_plan_id AND status='waitlisted';
  PERFORM set_config('tagalong.internal','on',true);
  IF FOUND AND existing.request_id IS NOT NULL THEN
   UPDATE public.seat_requests SET status='waitlisted', waitlist_position=pos, promoted_from_waitlist=false WHERE request_id=existing.request_id RETURNING request_id INTO result;
  ELSE
   INSERT INTO public.seat_requests(plan_id,user_id,status,waitlist_position) VALUES(_plan_id,actor,'waitlisted',pos) RETURNING request_id INTO result;
  END IF;
  PERFORM set_config('tagalong.internal','off',true);
 ELSIF _action='leave_waitlist' THEN
  PERFORM set_config('tagalong.internal','on',true);
  UPDATE public.seat_requests SET status='cancelled' WHERE plan_id=_plan_id AND user_id=actor AND status='waitlisted' RETURNING request_id INTO result;
  PERFORM set_config('tagalong.internal','off',true);
 ELSIF _action='leave' THEN
  UPDATE public.seat_requests SET status='cancelled' WHERE plan_id=_plan_id AND user_id=actor AND status IN ('pending','accepted') RETURNING request_id INTO result;
 ELSIF _action IN ('accept','decline') THEN
  UPDATE public.seat_requests SET status=CASE WHEN _action='accept' THEN 'accepted'::public.seat_request_status ELSE 'declined'::public.seat_request_status END WHERE request_id=_request_id AND plan_id=_plan_id AND status='pending' RETURNING request_id INTO result;
 ELSE RAISE EXCEPTION 'Unknown action'; END IF;
 IF result IS NULL THEN RAISE EXCEPTION 'This request is no longer available'; END IF;
 RETURN result;
END $$;