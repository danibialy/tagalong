
CREATE TYPE public.app_role AS ENUM ('student','admin');
CREATE TYPE public.student_type AS ENUM ('international','local');
CREATE TYPE public.car_status AS ENUM ('own_car','can_rent','no_car');
CREATE TYPE public.language_type AS ENUM ('speaks','wants_to_practice');
CREATE TYPE public.language_level AS ENUM ('beginner','intermediate','advanced','native');
CREATE TYPE public.plan_type AS ENUM ('errand','day_trip','overnight');
CREATE TYPE public.car_type AS ENUM ('own_car','rental_car');
CREATE TYPE public.plan_status AS ENUM ('open','full','cancelled','removed');
CREATE TYPE public.seat_request_status AS ENUM ('pending','accepted','declined','cancelled','waitlisted');
CREATE TYPE public.deposit_status AS ENUM ('pending','succeeded','failed','refunded');
CREATE TYPE public.expense_category AS ENUM ('gas','tolls','parking','rental','accommodation','other');

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  email text NOT NULL UNIQUE,
  photo_url text,
  student_type public.student_type,
  car_status public.car_status,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (name, photo_url, student_type, car_status) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users view profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.user_roles (
  role_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.user_languages (
  user_language_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  language text NOT NULL,
  type public.language_type NOT NULL,
  level public.language_level NOT NULL,
  UNIQUE (user_id, language, type)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_languages TO authenticated;
GRANT ALL ON public.user_languages TO service_role;
ALTER TABLE public.user_languages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View languages" ON public.user_languages FOR SELECT TO authenticated USING (true);
CREATE POLICY "Manage own languages" ON public.user_languages FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.interests (
  interest_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.interests TO authenticated;
GRANT ALL ON public.interests TO service_role;
ALTER TABLE public.interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View interests" ON public.interests FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage interests" ON public.interests FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.user_interests (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  interest_id uuid NOT NULL REFERENCES public.interests(interest_id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, interest_id)
);
GRANT SELECT, INSERT, DELETE ON public.user_interests TO authenticated;
GRANT ALL ON public.user_interests TO service_role;
ALTER TABLE public.user_interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View user interests" ON public.user_interests FOR SELECT TO authenticated USING (true);
CREATE POLICY "Add own interests" ON public.user_interests FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Remove own interests" ON public.user_interests FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.plans (
  plan_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  title text NOT NULL,
  destination text NOT NULL,
  plan_type public.plan_type NOT NULL,
  date date NOT NULL,
  departure_time time NOT NULL,
  estimated_return timestamptz,
  capacity integer NOT NULL CHECK (capacity > 0),
  cost_per_person numeric(10,2) NOT NULL CHECK (cost_per_person >= 0),
  meeting_point text NOT NULL,
  car_type public.car_type NOT NULL,
  language_exchange boolean NOT NULL DEFAULT false,
  description text,
  accommodation_link text,
  status public.plan_status NOT NULL DEFAULT 'open',
  removal_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.plans (user_id);
CREATE INDEX ON public.plans (date);
GRANT SELECT, INSERT, UPDATE ON public.plans TO authenticated;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.seat_requests (
  request_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.plans(plan_id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  status public.seat_request_status NOT NULL DEFAULT 'pending',
  waitlist_position integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, user_id)
);
GRANT SELECT, INSERT, UPDATE ON public.seat_requests TO authenticated;
GRANT ALL ON public.seat_requests TO service_role;
ALTER TABLE public.seat_requests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_verified(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_verified FROM public.profiles WHERE user_id = _user_id), false)
$$;
CREATE OR REPLACE FUNCTION public.is_plan_organizer(_plan_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.plans WHERE plan_id = _plan_id AND user_id = _user_id)
$$;
CREATE OR REPLACE FUNCTION public.is_chat_member(_plan_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_plan_organizer(_plan_id, _user_id)
      OR EXISTS (SELECT 1 FROM public.seat_requests WHERE plan_id = _plan_id AND user_id = _user_id AND status = 'accepted')
$$;

CREATE POLICY "View plans" ON public.plans FOR SELECT TO authenticated
  USING (status <> 'removed' OR user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Verified users create own plans" ON public.plans FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_verified(auth.uid()) AND status = 'open');
CREATE POLICY "Organizer or admin updates plan" ON public.plans FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE POLICY "Requester or organizer views requests" ON public.seat_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_plan_organizer(plan_id, auth.uid()));
CREATE POLICY "Verified users request seats" ON public.seat_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_verified(auth.uid())
    AND status IN ('pending','waitlisted') AND NOT public.is_plan_organizer(plan_id, auth.uid()));
CREATE POLICY "Requester or organizer updates requests" ON public.seat_requests FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_plan_organizer(plan_id, auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_plan_organizer(plan_id, auth.uid()));

CREATE TABLE public.deposits (
  deposit_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.seat_requests(request_id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL DEFAULT 5.00,
  service_fee numeric(10,2) NOT NULL DEFAULT 1.00,
  stripe_payment_id text UNIQUE,
  status public.deposit_status NOT NULL DEFAULT 'pending',
  refunded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.deposits TO authenticated;
GRANT ALL ON public.deposits TO service_role;
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payer or organizer views deposit" ON public.deposits FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.seat_requests r WHERE r.request_id = deposits.request_id
    AND (r.user_id = auth.uid() OR public.is_plan_organizer(r.plan_id, auth.uid()))));

CREATE TABLE public.messages (
  message_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.plans(plan_id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.messages (plan_id, created_at);
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Chat members read" ON public.messages FOR SELECT TO authenticated USING (public.is_chat_member(plan_id, auth.uid()));
CREATE POLICY "Chat members write" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_chat_member(plan_id, auth.uid()));

CREATE TABLE public.expenses (
  expense_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.plans(plan_id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  category public.expense_category NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view expenses" ON public.expenses FOR SELECT TO authenticated USING (public.is_chat_member(plan_id, auth.uid()));
CREATE POLICY "Members add own expenses" ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_chat_member(plan_id, auth.uid()));
CREATE POLICY "Payer edits own expenses" ON public.expenses FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Payer deletes own expenses" ON public.expenses FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.saved_plans (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.plans(plan_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, plan_id)
);
GRANT SELECT, INSERT, DELETE ON public.saved_plans TO authenticated;
GRANT ALL ON public.saved_plans TO service_role;
ALTER TABLE public.saved_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own saves view" ON public.saved_plans FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own saves add" ON public.saved_plans FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own saves remove" ON public.saved_plans FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text := lower(NEW.email);
BEGIN
  IF e IS NULL OR NOT (e LIKE '%@ut.edu' OR e LIKE '%@spartans.ut.edu') THEN
    RAISE EXCEPTION 'Only @ut.edu and @spartans.ut.edu emails can join Tagalong';
  END IF;
  INSERT INTO public.profiles (user_id, email, name, is_verified)
  VALUES (NEW.id, e, COALESCE(NEW.raw_user_meta_data->>'name', ''), true);
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student');
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_verified(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_plan_organizer(uuid, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_chat_member(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_verified(uuid), public.is_plan_organizer(uuid, uuid), public.is_chat_member(uuid, uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
