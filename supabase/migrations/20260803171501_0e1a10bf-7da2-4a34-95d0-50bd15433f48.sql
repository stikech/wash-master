
CREATE TYPE public.app_role AS ENUM ('founder','receiver','master');
CREATE TYPE public.carpet_status AS ENUM ('accepted','in_progress','cleaned','returned');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE POLICY "profiles_select_authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "user_roles_select" ON public.user_roles FOR SELECT TO authenticated USING (true);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no serial NOT NULL,
  client_name text NOT NULL,
  client_phone text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  total_price numeric NOT NULL DEFAULT 0,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "orders_insert_receiver" ON public.orders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by AND (public.has_role(auth.uid(),'receiver') OR public.has_role(auth.uid(),'founder')));
CREATE POLICY "orders_update_receiver" ON public.orders FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'receiver') OR public.has_role(auth.uid(),'founder'));

CREATE TABLE public.carpets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text,'-',''),
  label text NOT NULL DEFAULT '',
  area numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  status public.carpet_status NOT NULL DEFAULT 'accepted',
  master_id uuid REFERENCES auth.users(id),
  started_at timestamptz,
  finished_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX carpets_order_idx ON public.carpets(order_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.carpets TO authenticated;
GRANT ALL ON public.carpets TO service_role;
ALTER TABLE public.carpets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "carpets_select" ON public.carpets FOR SELECT TO authenticated USING (true);
CREATE POLICY "carpets_insert_receiver" ON public.carpets FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'receiver') OR public.has_role(auth.uid(),'founder'));
CREATE POLICY "carpets_update_staff" ON public.carpets FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'receiver') OR public.has_role(auth.uid(),'master') OR public.has_role(auth.uid(),'founder'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name',''), COALESCE(NEW.email,''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
