CREATE TABLE public.tariffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Базовый',
  price_per_m2 numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tariffs TO authenticated;
GRANT ALL ON public.tariffs TO service_role;

ALTER TABLE public.tariffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tariffs_select ON public.tariffs FOR SELECT TO authenticated USING (true);
CREATE POLICY tariffs_insert_admin ON public.tariffs FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY tariffs_update_admin ON public.tariffs FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY tariffs_delete_admin ON public.tariffs FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_tariffs_updated_at BEFORE UPDATE ON public.tariffs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.tariffs (name, price_per_m2, is_active)
SELECT 'Базовый', COALESCE((SELECT value FROM public.settings WHERE key = 'price_per_m2'), 0), true;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tariff_id uuid REFERENCES public.tariffs(id);

ALTER TABLE public.carpets ADD COLUMN IF NOT EXISTS mismatch_reason text NOT NULL DEFAULT '';
ALTER TABLE public.carpets ADD COLUMN IF NOT EXISTS mismatch_by uuid REFERENCES auth.users(id);
ALTER TABLE public.carpets ADD COLUMN IF NOT EXISTS mismatch_at timestamptz;