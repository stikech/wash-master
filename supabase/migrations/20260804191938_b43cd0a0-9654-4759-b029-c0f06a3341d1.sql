UPDATE public.user_roles SET role = 'admin' WHERE role = 'founder';
UPDATE public.user_roles SET role = 'driver' WHERE role = 'receiver';
UPDATE public.user_roles SET role = 'washer' WHERE role = 'master';

REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS orders_insert_receiver ON public.orders;
DROP POLICY IF EXISTS orders_update_receiver ON public.orders;
CREATE POLICY orders_insert_admin ON public.orders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY orders_update_staff ON public.orders FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'driver') OR public.has_role(auth.uid(),'washer'));

DROP POLICY IF EXISTS carpets_insert_receiver ON public.carpets;
DROP POLICY IF EXISTS carpets_update_staff ON public.carpets;
CREATE POLICY carpets_insert_admin ON public.carpets FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY carpets_update_staff2 ON public.carpets FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'driver') OR public.has_role(auth.uid(),'washer'));