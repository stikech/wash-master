CREATE TABLE public.enterprises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprises TO authenticated;
GRANT ALL ON public.enterprises TO service_role;
ALTER TABLE public.enterprises ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles ADD COLUMN enterprise_id uuid REFERENCES public.enterprises(id);
ALTER TABLE public.orders ADD COLUMN enterprise_id uuid REFERENCES public.enterprises(id);
ALTER TABLE public.tariffs ADD COLUMN enterprise_id uuid REFERENCES public.enterprises(id);
ALTER TABLE public.settings ADD COLUMN enterprise_id uuid REFERENCES public.enterprises(id);

CREATE INDEX profiles_enterprise_id_idx ON public.profiles (enterprise_id);
CREATE INDEX orders_enterprise_id_created_at_idx ON public.orders (enterprise_id, created_at DESC);
CREATE INDEX tariffs_enterprise_id_idx ON public.tariffs (enterprise_id);
CREATE INDEX settings_enterprise_id_idx ON public.settings (enterprise_id);

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role((select auth.uid()), 'super_admin'::public.app_role)
$$;

CREATE OR REPLACE FUNCTION public.current_enterprise_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.enterprise_id FROM public.profiles p WHERE p.id = (select auth.uid())
$$;

REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.current_enterprise_id() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.current_enterprise_id() TO authenticated, service_role;

DO $$
DECLARE
  v_enterprise_id uuid;
BEGIN
  INSERT INTO public.enterprises (name) VALUES ('Clean Контроль') RETURNING id INTO v_enterprise_id;
  UPDATE public.profiles SET enterprise_id = v_enterprise_id WHERE enterprise_id IS NULL;
  UPDATE public.orders SET enterprise_id = v_enterprise_id WHERE enterprise_id IS NULL;
  UPDATE public.tariffs SET enterprise_id = v_enterprise_id WHERE enterprise_id IS NULL;
  UPDATE public.settings SET enterprise_id = v_enterprise_id WHERE enterprise_id IS NULL;
END $$;

CREATE POLICY enterprises_select ON public.enterprises FOR SELECT TO authenticated
USING (public.is_super_admin() OR id = public.current_enterprise_id());
CREATE POLICY enterprises_insert_super_admin ON public.enterprises FOR INSERT TO authenticated
WITH CHECK (public.is_super_admin());
CREATE POLICY enterprises_update_super_admin ON public.enterprises FOR UPDATE TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY enterprises_delete_super_admin ON public.enterprises FOR DELETE TO authenticated
USING (public.is_super_admin());

DROP POLICY profiles_select_authenticated ON public.profiles;
DROP POLICY profiles_update_own ON public.profiles;
CREATE POLICY profiles_select_enterprise ON public.profiles FOR SELECT TO authenticated
USING (public.is_super_admin() OR id = (select auth.uid()) OR enterprise_id = public.current_enterprise_id());
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated
USING (id = (select auth.uid()) OR public.is_super_admin())
WITH CHECK (id = (select auth.uid()) OR public.is_super_admin());

DROP POLICY user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select_enterprise ON public.user_roles FOR SELECT TO authenticated
USING (
  public.is_super_admin()
  OR user_id = (select auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = user_roles.user_id AND p.enterprise_id = public.current_enterprise_id()
  )
);

DROP POLICY orders_select ON public.orders;
DROP POLICY orders_insert_admin ON public.orders;
DROP POLICY orders_update_staff ON public.orders;
DROP POLICY orders_delete_staff ON public.orders;
CREATE POLICY orders_select_enterprise ON public.orders FOR SELECT TO authenticated
USING (public.is_super_admin() OR enterprise_id = public.current_enterprise_id());
CREATE POLICY orders_insert_enterprise ON public.orders FOR INSERT TO authenticated
WITH CHECK (
  created_by = (select auth.uid())
  AND (
    public.is_super_admin()
    OR (public.has_role((select auth.uid()), 'admin'::public.app_role) AND enterprise_id = public.current_enterprise_id())
  )
);
CREATE POLICY orders_update_enterprise ON public.orders FOR UPDATE TO authenticated
USING (
  public.is_super_admin()
  OR (
    enterprise_id = public.current_enterprise_id()
    AND (
      public.has_role((select auth.uid()), 'admin'::public.app_role)
      OR public.has_role((select auth.uid()), 'driver'::public.app_role)
      OR public.has_role((select auth.uid()), 'washer'::public.app_role)
      OR public.has_role((select auth.uid()), 'packer'::public.app_role)
    )
  )
)
WITH CHECK (public.is_super_admin() OR enterprise_id = public.current_enterprise_id());
CREATE POLICY orders_delete_enterprise ON public.orders FOR DELETE TO authenticated
USING (
  public.is_super_admin()
  OR (
    enterprise_id = public.current_enterprise_id()
    AND (
      public.has_role((select auth.uid()), 'admin'::public.app_role)
      OR public.has_role((select auth.uid()), 'driver'::public.app_role)
    )
  )
);

DROP POLICY carpets_select ON public.carpets;
DROP POLICY carpets_insert_admin ON public.carpets;
DROP POLICY carpets_insert_staff ON public.carpets;
DROP POLICY carpets_update_staff2 ON public.carpets;
DROP POLICY carpets_delete_admin ON public.carpets;
CREATE POLICY carpets_select_enterprise ON public.carpets FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = carpets.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));
CREATE POLICY carpets_insert_enterprise ON public.carpets FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = carpets.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));
CREATE POLICY carpets_update_enterprise ON public.carpets FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = carpets.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = carpets.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));
CREATE POLICY carpets_delete_enterprise ON public.carpets FOR DELETE TO authenticated
USING (
  public.is_super_admin()
  OR (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = carpets.order_id AND o.enterprise_id = public.current_enterprise_id()
    )
  )
);

DROP POLICY order_services_select ON public.order_services;
DROP POLICY order_services_insert_staff ON public.order_services;
DROP POLICY order_services_update_staff ON public.order_services;
DROP POLICY order_services_delete_staff ON public.order_services;
CREATE POLICY order_services_select_enterprise ON public.order_services FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = order_services.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));
CREATE POLICY order_services_insert_enterprise ON public.order_services FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = order_services.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));
CREATE POLICY order_services_update_enterprise ON public.order_services FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = order_services.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = order_services.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));
CREATE POLICY order_services_delete_enterprise ON public.order_services FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  WHERE o.id = order_services.order_id AND (public.is_super_admin() OR o.enterprise_id = public.current_enterprise_id())
));

DROP POLICY tariffs_select ON public.tariffs;
DROP POLICY tariffs_insert_admin ON public.tariffs;
DROP POLICY tariffs_update_admin ON public.tariffs;
DROP POLICY tariffs_delete_admin ON public.tariffs;
CREATE POLICY tariffs_select_enterprise ON public.tariffs FOR SELECT TO authenticated
USING (public.is_super_admin() OR enterprise_id = public.current_enterprise_id());
CREATE POLICY tariffs_insert_enterprise ON public.tariffs FOR INSERT TO authenticated
WITH CHECK (
  public.is_super_admin()
  OR (public.has_role((select auth.uid()), 'admin'::public.app_role) AND enterprise_id = public.current_enterprise_id())
);
CREATE POLICY tariffs_update_enterprise ON public.tariffs FOR UPDATE TO authenticated
USING (
  public.is_super_admin()
  OR (public.has_role((select auth.uid()), 'admin'::public.app_role) AND enterprise_id = public.current_enterprise_id())
)
WITH CHECK (public.is_super_admin() OR enterprise_id = public.current_enterprise_id());
CREATE POLICY tariffs_delete_enterprise ON public.tariffs FOR DELETE TO authenticated
USING (
  public.is_super_admin()
  OR (public.has_role((select auth.uid()), 'admin'::public.app_role) AND enterprise_id = public.current_enterprise_id())
);

DROP POLICY settings_select ON public.settings;
DROP POLICY settings_update_admin ON public.settings;
DROP POLICY settings_write_admin ON public.settings;
CREATE POLICY settings_select_enterprise ON public.settings FOR SELECT TO authenticated
USING (public.is_super_admin() OR enterprise_id = public.current_enterprise_id());
CREATE POLICY settings_update_enterprise ON public.settings FOR UPDATE TO authenticated
USING (
  public.is_super_admin()
  OR (public.has_role((select auth.uid()), 'admin'::public.app_role) AND enterprise_id = public.current_enterprise_id())
)
WITH CHECK (public.is_super_admin() OR enterprise_id = public.current_enterprise_id());
CREATE POLICY settings_insert_enterprise ON public.settings FOR INSERT TO authenticated
WITH CHECK (
  public.is_super_admin()
  OR (public.has_role((select auth.uid()), 'admin'::public.app_role) AND enterprise_id = public.current_enterprise_id())
);

CREATE TRIGGER enterprises_updated_at BEFORE UPDATE ON public.enterprises
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();