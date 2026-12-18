import type { CarpetStatus, OrderStatus } from "@/lib/orders";

export const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  new: "bg-sky-50 text-sky-800 border border-sky-200/80",
  driver_accepted: "bg-indigo-50 text-indigo-800 border border-indigo-200/80",
  at_washer: "bg-amber-50 text-amber-800 border border-amber-200/80",
  packing: "bg-violet-50 text-violet-800 border border-violet-200/80",
  ready: "bg-emerald-50 text-emerald-800 border border-emerald-200/80",
  return_accepted: "bg-teal-50 text-teal-800 border border-teal-200/80",
  delivered: "bg-lime-50 text-lime-800 border border-lime-200/80",
  closed: "bg-stone-100 text-stone-600 border border-stone-200/80",
};

export const CARPET_STATUS_BADGE: Record<CarpetStatus, string> = {
  accepted: "bg-stone-100 text-stone-700 border border-stone-200/80",
  in_progress: "bg-amber-50 text-amber-800 border border-amber-200/80",
  cleaned: "bg-emerald-50 text-emerald-800 border border-emerald-200/80",
  returned: "bg-sky-50 text-sky-800 border border-sky-200/80",
};
