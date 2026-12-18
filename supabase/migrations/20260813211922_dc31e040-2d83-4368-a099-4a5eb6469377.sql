ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT '';

ALTER TABLE public.orders ALTER COLUMN client_name SET DEFAULT '';
ALTER TABLE public.orders ALTER COLUMN carpet_count SET DEFAULT 0;