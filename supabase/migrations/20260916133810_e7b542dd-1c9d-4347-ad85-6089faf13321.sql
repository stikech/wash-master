ALTER TABLE public.carpets ADD COLUMN IF NOT EXISTS is_extra boolean NOT NULL DEFAULT false;
ALTER TABLE public.carpets ADD COLUMN IF NOT EXISTS price_locked boolean NOT NULL DEFAULT false;

ALTER TABLE public.carpets DROP CONSTRAINT IF EXISTS carpets_order_id_fkey;
ALTER TABLE public.carpets ADD CONSTRAINT carpets_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.order_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  carpet_id uuid REFERENCES public.carpets(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_services TO authenticated;
GRANT ALL ON public.order_services TO service_role;

ALTER TABLE public.order_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "order_services_select" ON public.order_services FOR SELECT TO authenticated USING (true);
CREATE POLICY "order_services_insert_staff" ON public.order_services FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'washer') OR has_role(auth.uid(),'packer') OR has_role(auth.uid(),'driver'));
CREATE POLICY "order_services_update_staff" ON public.order_services FOR UPDATE TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'washer') OR has_role(auth.uid(),'packer') OR has_role(auth.uid(),'driver'));
CREATE POLICY "order_services_delete_staff" ON public.order_services FOR DELETE TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'washer') OR has_role(auth.uid(),'packer') OR has_role(auth.uid(),'driver'));

CREATE POLICY "carpets_insert_staff" ON public.carpets FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'driver') OR has_role(auth.uid(),'washer') OR has_role(auth.uid(),'packer'));

CREATE POLICY "orders_delete_staff" ON public.orders FOR DELETE TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'driver'));