ALTER TABLE public.carpets
  ADD COLUMN IF NOT EXISTS width numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS length numeric NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.sync_order_from_carpets()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
      SET status = 'ready', ready_at = now(), washer_id = COALESCE(NEW.master_id, washer_id)
      WHERE id = NEW.order_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS carpets_sync_order ON public.carpets;
CREATE TRIGGER carpets_sync_order
AFTER UPDATE OF status ON public.carpets
FOR EACH ROW EXECUTE FUNCTION public.sync_order_from_carpets();