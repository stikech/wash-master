import { supabase } from "@/integrations/supabase/client";
import type { Carpet } from "@/lib/orders";

/** Округление вверх до 50 ₸ (если больше 50 — до следующей сотни). */
export function roundUp50(n: number) {
  return Math.ceil((Number(n) || 0) / 50) * 50;
}

/** Цена ковра по фактическим замерам и тарифу заказа. */
export function carpetPrice(
  c: Pick<Carpet, "real_width" | "real_length" | "width" | "length">,
  pricePerM2: number,
) {
  const w = Number(c.real_width) || Number(c.width) || 0;
  const l = Number(c.real_length) || Number(c.length) || 0;
  return roundUp50(w * l * pricePerM2);
}

export async function tariffPrice(tariffId: string | null): Promise<number> {
  if (!tariffId) return 0;
  const { data } = await supabase.from("tariffs").select("price_per_m2").eq("id", tariffId).maybeSingle();
  return Number(data?.price_per_m2 ?? 0);
}

/** Пересчитывает цены ковров по тарифу и обновляет сумму заказа (с доп. услугами). */
export async function recalcOrder(orderId: string) {
  const [{ data: order }, { data: carpets }, { data: services }] = await Promise.all([
    supabase.from("orders").select("id, tariff_id").eq("id", orderId).maybeSingle(),
    supabase.from("carpets").select("*").eq("order_id", orderId).order("created_at"),
    supabase.from("order_services").select("price").eq("order_id", orderId),
  ]);
  if (!order) return 0;
  const rate = await tariffPrice(order.tariff_id);
  const list = (carpets ?? []) as Carpet[];
  let total = 0;
  for (const c of list) {
    const price =
      c.price_locked || c.is_extra || rate <= 0
        ? roundUp50(Number(c.price) || 0)
        : carpetPrice(c, rate);
    total += price;
    if (price !== Number(c.price)) {
      await supabase.from("carpets").update({ price }).eq("id", c.id);
    }
  }
  for (const s of services ?? []) total += Number(s.price) || 0;

  const sizes = list
    .filter((c) => !c.is_extra)
    .map((c) => `${Number(c.real_width) || Number(c.width) || 0}×${Number(c.real_length) || Number(c.length) || 0}`)
    .join(", ");
  await supabase.from("orders").update({ total_price: total, sizes }).eq("id", orderId);
  return total;
}
