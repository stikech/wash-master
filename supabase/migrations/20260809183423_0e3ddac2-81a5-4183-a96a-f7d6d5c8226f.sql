CREATE TABLE IF NOT EXISTS public.settings (
  key text PRIMARY KEY,
  value numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.settings TO authenticated;
GRANT UPDATE, INSERT ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY settings_select ON public.settings FOR SELECT TO authenticated USING (true);
CREATE POLICY settings_write_admin ON public.settings FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY settings_update_admin ON public.settings FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
INSERT INTO public.settings(key, value) VALUES ('price_per_m2', 1500) ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.carpets
  ADD COLUMN IF NOT EXISTS real_width numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS real_length numeric NOT NULL DEFAULT 0;

DROP POLICY IF EXISTS carpets_update_staff2 ON public.carpets;
CREATE POLICY carpets_update_staff2 ON public.carpets FOR UPDATE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'driver'::app_role) OR has_role(auth.uid(),'washer'::app_role) OR has_role(auth.uid(),'packer'::app_role));

DROP POLICY IF EXISTS orders_update_staff ON public.orders;
CREATE POLICY orders_update_staff ON public.orders FOR UPDATE TO authenticated
USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'driver'::app_role) OR has_role(auth.uid(),'washer'::app_role) OR has_role(auth.uid(),'packer'::app_role));

CREATE OR REPLACE FUNCTION public.sync_order_from_carpets()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  total int;
  cleaned int;
  ord public.orders%ROWTYPE;
BEGIN
  SELECT * INTO ord FROM public.orders WHERE id = NEW.order_id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  SELECT count(*), count(*) FILTER (WHERE status IN ('cleaned','returned'))
    INTO total, cleaned
  FROM public.carpets WHERE order_id = NEW.order_id;

  IF total > 0 AND cleaned = total AND ord.status = 'at_washer' THEN
    UPDATE public.orders
      SET status = 'packing', washer_id = COALESCE(NEW.master_id, washer_id)
      WHERE id = NEW.order_id;
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.sync_order_from_carpets() FROM public, authenticated, anon;