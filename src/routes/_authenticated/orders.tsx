import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Fragment, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Pencil,
  Phone,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/hooks/useAuth";
import { useEnterprise } from "@/hooks/useEnterprise";
import { BRAND_NAME } from "@/lib/brand";
import { CARPET_STATUS_BADGE, ORDER_STATUS_BADGE } from "@/lib/status-styles";
import {
  STATUS_LABEL,
  STATUS_SHORT,
  STATUS_ORDER,
  stageOwner,
  hoursOnStage,
  money,
  dateRu,
  dateTimeRu,
  carpetSize,
  carpetRealSize,
  CARPET_STATUS_LABEL,
  type Carpet,
  type Order,
  type OrderStatus,
  type Tariff,
} from "@/lib/orders";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Все заказы прачечной — ${BRAND_NAME}` },
      { name: "description", content: "Список всех заказов прачечной ковров: фильтры по дате, статусу, водителю и стирщику, детали по каждому ковру." },
      { property: "og:title", content: `Все заказы прачечной — ${BRAND_NAME}` },
      { property: "og:description", content: "Даты, статусы, ответственные и детали каждого заказа." },
    ],
  }),
  component: () => (
    <RoleGuard allow={["admin", "driver", "washer", "packer"]}>
      <OrdersPage />
    </RoleGuard>
  ),
});

const canEditOrder = (o: Order) => o.status !== "closed";

type Person = { id: string; full_name: string; email: string; role: string };

function OrdersPage() {
  const qc = useQueryClient();
  const { role } = useAuth();
  const hidePhone = role === "washer";
  const canManageOrders = role === "super_admin" || role === "admin";
  const colCount = hidePhone ? 8 : 9;
  const { activeEnterpriseId } = useEnterprise();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function removeOrder(o: Order) {
    if (!confirm(`Удалить заказ №${o.order_no}? Действие необратимо.`)) return;
    setBusyId(o.id);
    try {
      await supabase.from("order_services").delete().eq("order_id", o.id);
      await supabase.from("carpets").delete().eq("order_id", o.id);
      const { error } = await supabase.from("orders").delete().eq("id", o.id);
      if (error) throw new Error(error.message);
      toast.success("Заказ удалён");
      qc.invalidateQueries({ queryKey: ["orders"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось удалить заказ");
    } finally {
      setBusyId(null);
    }
  }

  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [driverId, setDriverId] = useState("all");
  const [washerId, setWasherId] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFiltersCount =
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (driverId !== "all" ? 1 : 0) +
    (washerId !== "all" ? 1 : 0);

  const { data, isLoading } = useQuery({
    queryKey: ["orders", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!)
        .order("created_at", { ascending: false });
      return (data ?? []) as Order[];
    },
    refetchInterval: 20000,
  });

  const { data: staff } = useQuery({
    queryKey: ["staff-people", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const [{ data: profiles }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email").eq("enterprise_id", activeEnterpriseId!),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      const roleMap = new Map((roles ?? []).map((r) => [r.user_id, r.role as string]));
      return (profiles ?? []).map((p) => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        role: roleMap.get(p.id) ?? "",
      })) as Person[];
    },
  });

  const { data: tariffsData } = useQuery({
    queryKey: ["tariffs", "all", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data } = await supabase
        .from("tariffs")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!);
      return (data ?? []) as Tariff[];
    },
  });
  const tariffMap = useMemo(
    () => new Map((tariffsData ?? []).map((t) => [t.id, t])),
    [tariffsData],
  );
  const tariffOf = (id: string | null) => {
    if (!id) return "—";
    const t = tariffMap.get(id);
    return t ? `${t.name} (${money(Number(t.price_per_m2))}/м²)` : "—";
  };

  const people = useMemo(() => new Map((staff ?? []).map((p) => [p.id, p])), [staff]);
  const nameOf = (id: string | null) => {
    if (!id) return null;
    const p = people.get(id);
    return p ? p.full_name || p.email : "—";
  };

  const drivers = (staff ?? []).filter((p) => p.role === "driver");
  const washers = (staff ?? []).filter((p) => p.role === "washer");

  const orders = (data ?? []).filter((o) => {
    if (filter !== "all" && o.status !== filter) return false;
    if (dateFrom && o.scheduled_date < dateFrom) return false;
    if (dateTo && o.scheduled_date > dateTo) return false;
    if (driverId !== "all" && o.driver_id !== driverId) return false;
    if (washerId !== "all" && o.washer_id !== washerId) return false;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      const hay = [
        o.order_no,
        o.client_name,
        ...(hidePhone ? [] : [o.client_phone]),
        o.address,
        o.comment,
        o.note,
        o.sizes,
        nameOf(o.driver_id),
        nameOf(o.washer_id),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });

  const resetAll = () => {
    setFilter("all");
    setQ("");
    setDateFrom("");
    setDateTo("");
    setDriverId("all");
    setWasherId("all");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Все заказы</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Поиск, фильтрация по этапам и история движения каждого заказа.
          </p>
        </div>
        <span className="chip bg-secondary text-secondary-foreground tabular-nums">
          Найдено: {orders.length}
        </span>
      </div>

      {/* Status filter pills */}
      <div className="-mx-3.5 flex flex-nowrap gap-1.5 overflow-x-auto px-3.5 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        <button
          className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:py-1.5 ${
            filter === "all"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
          onClick={() => setFilter("all")}
        >
          Все
        </button>
        {STATUS_ORDER.map((s) => (
          <button
            key={s}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:py-1.5 ${
              filter === s
                ? "bg-primary text-primary-foreground shadow-xs"
                : "border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
            onClick={() => setFilter(s)}
          >
            {STATUS_SHORT[s]}
          </button>
        ))}
      </div>

      {/* Filter panel */}
      <div className="panel space-y-3.5 p-3.5 sm:p-4">
        <div className="flex items-end gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
            Поиск
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="field pl-9"
                placeholder={hidePhone ? "№, клиент, адрес, сотрудник" : "№, клиент, телефон, адрес, сотрудник"}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </label>
          <button
            type="button"
            className={`btn shrink-0 px-3 sm:hidden ${
              filtersOpen || activeFiltersCount > 0 ? "btn-primary" : "btn-outline"
            }`}
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFiltersCount > 0 && <span className="tabular-nums">{activeFiltersCount}</span>}
          </button>
        </div>

        <div className={`${filtersOpen ? "grid" : "hidden"} gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4`}>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
            Дата с
            <input className="field" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
            Дата по
            <input className="field" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
            Водитель
            <select className="field" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
              <option value="all">Все</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name || d.email}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted-foreground">
            Стирщик
            <select className="field" value={washerId} onChange={(e) => setWasherId(e.target.value)}>
              <option value="all">Все</option>
              {washers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.full_name || w.email}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between pt-1 sm:col-span-2 lg:col-span-4">
            <button className="btn btn-outline w-full py-1.5 text-xs sm:w-auto" onClick={resetAll}>
              <RotateCcw className="h-3.5 w-3.5" />
              Сбросить фильтры
            </button>
          </div>
        </div>
      </div>

      {/* Mobile order cards */}
      <div className="space-y-3 md:hidden">
        {orders.map((o) => {
          const isOpen = open === o.id;
          const stuck = o.status !== "closed" && hoursOnStage(o) >= 24;
          return (
            <div key={o.id} className="panel overflow-hidden">
              <div className="space-y-3 p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-base font-bold text-foreground">№{o.order_no}</span>
                    <span className={`chip ${ORDER_STATUS_BADGE[o.status]}`}>
                      {STATUS_SHORT[o.status]}
                    </span>
                    {stuck && (
                      <span className="chip border border-rose-200 bg-rose-50 text-rose-700">
                        завис {Math.floor(hoursOnStage(o))} ч
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-base font-extrabold tabular-nums text-foreground">
                    {money(Number(o.total_price))}
                  </span>
                </div>

                <div className="space-y-1.5 rounded-xl bg-background/70 p-3 text-xs">
                  <p className="flex items-start gap-2 font-medium text-foreground">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="break-words">{o.address || (o.self_pickup ? "Самовывоз" : "—")}</span>
                  </p>
                  {!hidePhone && o.client_phone && (
                    <a
                      href={`tel:${o.client_phone.replace(/[^+\d]/g, "")}`}
                      className="flex items-center gap-2 font-medium text-primary"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      <span>{o.client_phone}</span>
                    </a>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-muted-foreground">
                    <span>{dateRu(o.scheduled_date)}</span>
                    <span>· {o.carpet_count} ковр.</span>
                    <span>· {stageOwner(o.status)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    className="btn btn-outline flex-1 py-2 text-xs"
                    onClick={() => setOpen(isOpen ? null : o.id)}
                  >
                    {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    {isOpen ? "Скрыть детали" : "Детали заказа"}
                  </button>
                  {canManageOrders && canEditOrder(o) && (
                    <Link
                      to="/edit-order/$id"
                      params={{ id: o.id }}
                      className="btn btn-outline w-11 shrink-0 p-0"
                      title="Изменить"
                      aria-label="Изменить"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                  )}
                  {canManageOrders && (
                    <button
                      className="btn btn-danger w-11 shrink-0 p-0"
                      disabled={busyId === o.id}
                      onClick={() => removeOrder(o)}
                      title={busyId === o.id ? "Удаление…" : "Удалить"}
                      aria-label="Удалить"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-border bg-background/70 p-3.5">
                  <OrderDetails order={o} nameOf={nameOf} tariffLabel={tariffOf(o.tariff_id)} hidePhone={hidePhone} />
                </div>
              )}
            </div>
          );
        })}
        {!isLoading && orders.length === 0 && (
          <div className="panel p-8 text-center text-sm text-muted-foreground">
            Заказов не найдено
          </div>
        )}
      </div>

      {/* Desktop orders table */}
      <div className="panel hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-3 py-3">№</th>
                <th className="px-3 py-3">Дата</th>
                <th className="px-3 py-3">Адрес</th>
                {!hidePhone && <th className="px-3 py-3">Телефон</th>}
                <th className="px-3 py-3 text-center">Ковров</th>
                <th className="px-3 py-3">Этап</th>
                <th className="px-3 py-3">Отвечает</th>
                <th className="px-3 py-3 text-right">Сумма</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => {
                const isOpen = open === o.id;
                const stuck = o.status !== "closed" && hoursOnStage(o) >= 24;
                return (
                  <Fragment key={o.id}>
                    <tr className={`transition-colors hover:bg-secondary/35 ${isOpen ? "bg-secondary/35" : ""}`}>
                      <td className="px-3 py-3 font-mono font-semibold text-foreground">
                        {o.order_no}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                        {dateRu(o.scheduled_date)}
                      </td>
                      <td className="max-w-44 truncate px-3 py-3 font-medium text-foreground" title={o.address || (o.self_pickup ? "Самовывоз" : "—")}>
                        {o.address || (o.self_pickup ? "Самовывоз" : "—")}
                      </td>
                      {!hidePhone && (
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                          {o.client_phone || "—"}
                        </td>
                      )}
                      <td className="px-3 py-3 text-center tabular-nums text-foreground">{o.carpet_count}</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className={`chip ${ORDER_STATUS_BADGE[o.status]}`}>
                            {STATUS_SHORT[o.status]}
                          </span>
                          {stuck && (
                            <span className="chip border border-rose-200 bg-rose-50 text-rose-700">
                              завис {Math.floor(hoursOnStage(o))} ч
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{stageOwner(o.status)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-foreground">
                        {money(Number(o.total_price))}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {canManageOrders && canEditOrder(o) && (
                            <Link
                              to="/edit-order/$id"
                              params={{ id: o.id }}
                              className="btn btn-outline p-1.5"
                              title="Изменить"
                              aria-label="Изменить"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Link>
                          )}
                          <button
                            className="btn btn-outline px-2.5 py-1.5 text-xs"
                            onClick={() => setOpen(isOpen ? null : o.id)}
                          >
                            {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            {isOpen ? "Скрыть" : "Детали"}
                          </button>
                          {canManageOrders && (
                            <button
                              className="btn btn-danger p-1.5"
                              disabled={busyId === o.id}
                              onClick={() => removeOrder(o)}
                              title={busyId === o.id ? "Удаление…" : "Удалить"}
                              aria-label="Удалить"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-background/70">
                        <td colSpan={colCount} className="p-5">
                          <OrderDetails order={o} nameOf={nameOf} tariffLabel={tariffOf(o.tariff_id)} hidePhone={hidePhone} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {!isLoading && orders.length === 0 && (
                <tr>
                  <td className="p-8 text-center text-muted-foreground" colSpan={colCount}>
                    Заказов не найдено
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function OrderDetails({
  order,
  nameOf,
  tariffLabel,
  hidePhone = false,
}: {
  order: Order;
  nameOf: (id: string | null) => string | null;
  tariffLabel: string;
  hidePhone?: boolean;
}) {
  const driver = nameOf(order.driver_id) ?? "не назначен";
  const washer = nameOf(order.washer_id) ?? "не назначен";
  const admin = nameOf(order.created_by) ?? "админ";

  const timeline: { label: string; value: string | null; who: string; role: string }[] = [
    { label: "Заказ создан", value: order.created_at, who: admin, role: "Админ" },
    { label: "Принят водителем", value: order.accepted_at, who: driver, role: "Водитель" },
    { label: "Привезён стирщику", value: order.at_washer_at, who: order.self_pickup ? admin : driver, role: order.self_pickup ? "Самовывоз" : "Водитель" },
    { label: "Готов после чистки", value: order.ready_at, who: washer, role: "Стирщик" },
    { label: "Принят на доставку", value: order.return_accepted_at, who: driver, role: "Водитель" },
    { label: "Доставлен клиенту", value: order.delivered_at, who: driver, role: "Водитель" },
    { label: "Закрыт", value: order.closed_at, who: admin, role: "Админ" },
  ];

  const meta: [string, string][] = [
    ["Адрес", order.address || (order.self_pickup ? "Самовывоз" : "—")],
    ...(!hidePhone ? ([["Телефон", order.client_phone || "—"]] as [string, string][]) : []),
    ["Дата заказа", dateRu(order.scheduled_date)],
    ["Тариф", tariffLabel],
    ["Размеры", order.sizes ? `${order.sizes} м` : "—"],
    ["Ковров", String(order.carpet_count)],
    ["Ценник", money(Number(order.total_price))],
    ["Оплата", order.payment_method || "—"],
    ["Самовывоз", order.self_pickup ? "да" : "нет"],
    ["Водитель", driver],
    ["Стирщик", washer],
    ["Комментарий", order.comment || order.note || "—"],
    ["Текущий этап", `${STATUS_LABEL[order.status]} · отвечает ${stageOwner(order.status)}`],
  ];

  return (
    <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
      <div className="rounded-xl border border-border bg-card p-4 text-sm sm:p-5">
        <p className="font-mono text-base font-bold text-foreground">Заказ №{order.order_no}</p>
        <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:mt-4 sm:gap-x-6">
          {meta.map(([label, val]) => (
            <div
              key={label}
              className={
                label === "Адрес" || label === "Комментарий" || label === "Текущий этап"
                  ? "col-span-2"
                  : ""
              }
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-words font-medium text-foreground">{val}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <p className="text-sm font-bold text-foreground">Хронология этапов</p>
        <ol className="relative mt-4 space-y-3.5 border-l border-border pl-5 text-sm">
          {timeline.map((t) => {
            const done = Boolean(t.value);
            return (
              <li key={t.label} className="relative">
                <span
                  className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 ${
                    done ? "border-primary bg-primary" : "border-border bg-card"
                  }`}
                />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className={done ? "font-medium text-foreground" : "text-muted-foreground"}>
                    {t.label}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">{dateTimeRu(t.value)}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.role}: {done ? t.who : "—"}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="md:col-span-2">
        <CarpetList orderId={order.id} nameOf={nameOf} total={Number(order.total_price)} />
      </div>
    </div>
  );
}

function CarpetList({
  orderId,
  nameOf,
  total,
}: {
  orderId: string;
  nameOf: (id: string | null) => string | null;
  total: number;
}) {
  const { data } = useQuery({
    queryKey: ["carpets", orderId],
    queryFn: async () => {
      const { data } = await supabase
        .from("carpets")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });
      return (data ?? []) as Carpet[];
    },
  });
  const carpets = data ?? [];
  if (carpets.length === 0) return null;

  const displaySize = (c: Carpet) => {
    const initial = carpetSize(c);
    const actual = carpetRealSize(c);
    if (actual !== "—" && actual !== initial && initial !== "—") {
      return `${initial} → ${actual}`;
    }
    return actual !== "—" ? actual : initial;
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {/* Mobile carpet list */}
      <div className="divide-y divide-border sm:hidden">
        {carpets.map((c) => (
          <div key={c.id} className="space-y-1.5 p-3.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">{c.label}</span>
              <span className="font-bold tabular-nums text-foreground">
                {money(Number(c.price))}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-muted-foreground">{displaySize(c)}</span>
              <span className={`chip ${CARPET_STATUS_BADGE[c.status]}`}>
                {CARPET_STATUS_LABEL[c.status]}
              </span>
            </div>
            {c.master_id && (
              <p className="text-xs text-muted-foreground">
                Стирщик: <span className="text-foreground">{nameOf(c.master_id) ?? "—"}</span>
              </p>
            )}
          </div>
        ))}
        <div className="flex items-center justify-between bg-secondary/25 px-3.5 py-3">
          <span className="font-bold text-foreground">Итого</span>
          <span className="text-base font-extrabold tabular-nums text-foreground">{money(total)}</span>
        </div>
      </div>

      {/* Desktop carpet table */}
      <table className="hidden w-full text-sm sm:table">
        <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5">Ковёр</th>
            <th className="px-4 py-2.5">Размер</th>
            <th className="px-4 py-2.5">Статус</th>
            <th className="px-4 py-2.5">Стирщик</th>
            <th className="px-4 py-2.5 text-right">Цена</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {carpets.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-2.5 font-medium text-foreground">{c.label}</td>
              <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{displaySize(c)}</td>
              <td className="px-4 py-2.5">
                <span className={`chip ${CARPET_STATUS_BADGE[c.status]}`}>
                  {CARPET_STATUS_LABEL[c.status]}
                </span>
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{nameOf(c.master_id) ?? "—"}</td>
              <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-foreground">
                {money(Number(c.price))}
              </td>
            </tr>
          ))}
          <tr className="bg-secondary/25">
            <td className="px-4 py-3 font-bold text-foreground" colSpan={4}>
              Итого
            </td>
            <td className="px-4 py-3 text-right text-base font-extrabold tabular-nums text-foreground">
              {money(total)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
