CREATE OR REPLACE FUNCTION public.handle_waitlist_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.plans; nxt public.seat_requests; taken integer; first_name text; prev text;
BEGIN
 prev := coalesce(current_setting('tagalong.internal', true), 'off');
 PERFORM set_config('tagalong.internal', 'on', true);
 IF OLD.status='waitlisted' AND NEW.status<>'waitlisted' AND OLD.waitlist_position IS NOT NULL THEN
  UPDATE public.seat_requests SET waitlist_position=NULL WHERE request_id=NEW.request_id AND waitlist_position IS NOT NULL;
  UPDATE public.seat_requests SET waitlist_position=waitlist_position-1
   WHERE plan_id=NEW.plan_id AND status='waitlisted' AND waitlist_position>OLD.waitlist_position;
 END IF;
 -- Organizer accepted a student promoted from the waitlist: announce it.
 IF OLD.status='pending' AND NEW.status='accepted' AND NEW.promoted_from_waitlist THEN
  SELECT COALESCE(NULLIF(split_part(trim(name),' ',1),''),'UT student') INTO first_name FROM public.profiles WHERE user_id=NEW.user_id;
  INSERT INTO public.messages(plan_id,user_id,body) VALUES (NEW.plan_id, NEW.user_id, COALESCE(first_name,'UT student') || ' got a seat from the waitlist');
 END IF;
 -- A seat freed, or the organizer declined a promoted request: offer it to the next waitlisted student for review.
 IF (OLD.status='accepted' AND NEW.status<>'accepted') OR (OLD.status='pending' AND NEW.status='declined' AND NEW.promoted_from_waitlist) THEN
  SELECT * INTO p FROM public.plans WHERE plan_id=NEW.plan_id;
  SELECT count(*) INTO taken FROM public.seat_requests WHERE plan_id=NEW.plan_id AND status='accepted';
  IF p.status IN ('open','full') AND taken<p.capacity AND (p.date+p.departure_time) AT TIME ZONE 'America/New_York' > now() THEN
   SELECT * INTO nxt FROM public.seat_requests WHERE plan_id=NEW.plan_id AND status='waitlisted' ORDER BY waitlist_position NULLS LAST, created_at LIMIT 1;
   IF FOUND THEN
    UPDATE public.seat_requests SET status='pending', promoted_from_waitlist=true WHERE request_id=nxt.request_id;
   END IF;
  END IF;
 END IF;
 PERFORM set_config('tagalong.internal', prev, true);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_waitlist_changes() FROM public, anon, authenticated;