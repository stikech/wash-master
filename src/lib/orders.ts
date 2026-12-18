import type { Database } from "@/integrations/supabase/types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];

export type Order = Database["public"]["Tables"]["orders"]["Row"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "Новый",
  driver_accepted: "Принят водителем",
  at_washer: "У стирщика",
  packing: "Упаковка",
  ready: "Готов",
  return_accepted: "На доставке",
  delivered: "Доставлен",
  closed: "Закрыт",
};

export const STATUS_SHORT: Record<OrderStatus, string> = {
  new: "Новый",
  driver_accepted: "У водителя",
  at_washer: "У стирщика",
  packing: "Упаковка",
  ready: "Готов",
  return_accepted: "На доставке",
  delivered: "Доставлен",
  closed: "Закрыт",
};

export const STATUS_ORDER: OrderStatus[] = [
  "new",
  "driver_accepted",
  "at_washer",
  "packing",
  "ready",
  "return_accepted",
  "delivered",
  "closed",
];

/** Кто сейчас держит заказ (где он «завис»). */
export function stageOwner(
  status: OrderStatus,
): "Водитель" | "Стирщик" | "Упаковщик" | "Админ" | "—" {
  switch (status) {
    case "new":
    case "driver_accepted":
    case "ready":
    case "return_accepted":
      return "Водитель";
    case "at_washer":
      return "Стирщик";
    case "packing":
      return "Упаковщик";
    case "delivered":
      return "Админ";
    default:
      return "—";
  }
}

export function statusTimestamp(order: Order): string | null {
  switch (order.status) {
    case "new":
      return order.created_at;
    case "driver_accepted":
      return order.accepted_at;
    case "at_washer":
      return order.at_washer_at;
    case "packing":
      return order.at_washer_at;
    case "ready":
      return order.ready_at;
    case "return_accepted":
      return order.return_accepted_at;
    case "delivered":
      return order.delivered_at;
    case "closed":
      return order.closed_at;
    default:
      return order.updated_at;
  }
}

/** Сколько часов заказ висит на текущем этапе. */
export function hoursOnStage(order: Order): number {
  const ts = statusTimestamp(order) ?? order.created_at;
  return (Date.now() - new Date(ts).getTime()) / 36e5;
}

export function money(n: number) {
  return new Intl.NumberFormat("ru-RU").format(Math.round(n)) + " ₸";
}

export function dateRu(v: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("ru-RU");
}

export function dateTimeRu(v: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type Carpet = Database["public"]["Tables"]["carpets"]["Row"];

export type CarpetStatus = Database["public"]["Enums"]["carpet_status"];

export const CARPET_STATUS_LABEL: Record<CarpetStatus, string> = {
  accepted: "Свободен",
  in_progress: "В работе",
  cleaned: "Чистый",
  returned: "Отдан",
};

export function carpetSize(c: { width: number | null; length: number | null }) {
  const w = Number(c.width ?? 0);
  const l = Number(c.length ?? 0);
  if (!w && !l) return "—";
  return `${w} × ${l} м`;
}

export function carpetRealSize(c: { real_width: number | null; real_length: number | null }) {
  const w = Number(c.real_width ?? 0);
  const l = Number(c.real_length ?? 0);
  if (!w && !l) return "—";
  return `${w} × ${l} м`;
}

export function sizeMismatch(c: {
  width: number | null;
  length: number | null;
  real_width: number | null;
  real_length: number | null;
}) {
  const w = Number(c.width ?? 0), l = Number(c.length ?? 0);
  const rw = Number(c.real_width ?? 0), rl = Number(c.real_length ?? 0);
  if (!rw && !rl) return false;
  if (!w && !l) return false;
  return Math.abs(w - rw) > 0.05 || Math.abs(l - rl) > 0.05;
}

export type Tariff = Database["public"]["Tables"]["tariffs"]["Row"];
