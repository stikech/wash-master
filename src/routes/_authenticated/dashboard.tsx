import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Layers,
  Receipt,
  Store,
  Trash2,
  UserPlus,
  Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { createStaffAccount, deleteStaffAccount } from "@/lib/staff.functions";
import { demoCreateStaffAccount, demoDeleteStaffAccount } from "@/integrations/supabase/localDemoClient";
import { ROLE_LABEL, useAuth, type AppRole } from "@/hooks/useAuth";
import { useEnterprise } from "@/hooks/useEnterprise";
import { assignableRolesFor, canDeleteStaffMember, ROLE_RANK } from "@/lib/enterprise-access";
import { BRAND_NAME } from "@/lib/brand";
import { ORDER_STATUS_BADGE } from "@/lib/status-styles";
import {
  STATUS_SHORT,
  STATUS_ORDER,
  stageOwner,
  money,
  dateRu,
  dateTimeRu,
  carpetSize,
  carpetRealSize,
  type Carpet,
  type Order,
  type OrderStatus,
  type Tariff,
} from "@/lib/orders";

const IS_LOCAL_DEMO = import.meta.env["VITE_LOCAL_DEMO"] === "true";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Дашборд администратора — ${BRAND_NAME}` },
      { name: "description", content: "Выручка, аналитика заказов и управление сотрудниками прачечной." },
      { property: "og:title", content: `Дашборд администратора — ${BRAND_NAME}` },
      { property: "og:description", content: "Выручка, этапы заказов и учётные записи." },
    ],
  }),
  component: () => (
    <RoleGuard allow="admin">
      <Dashboard />
    </RoleGuard>
  ),
});

function Dashboard() {
  const qc = useQueryClient();
  const { activeEnterpriseId } = useEnterprise();

  const ordersQuery = useQuery({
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

  const tariffsQuery = useQuery({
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
  const tariffMap = new Map((tariffsQuery.data ?? []).map((t) => [t.id, t]));

  const staff = useQuery({
    queryKey: ["staff", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const [{ data: profiles }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email, enterprise_id").eq("enterprise_id", activeEnterpriseId!).order("created_at"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      return (profiles ?? []).map((p) => {
        const userRoles = (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role as AppRole);
        const primaryRole = userRoles.includes("super_admin") ? "super_admin" : userRoles[0];
        return {
          ...p,
          role: primaryRole,
        };
      });
    },
  });

  const orders = ordersQuery.data ?? [];
  const revenue = orders.reduce((s, o) => s + Number(o.total_price), 0);
  const closedRevenue = orders
    .filter((o) => o.status === "closed")
    .reduce((s, o) => s + Number(o.total_price), 0);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthRevenue = orders
    .filter((o) => new Date(o.created_at) >= monthStart)
    .reduce((s, o) => s + Number(o.total_price), 0);
  const carpets = orders.reduce((s, o) => s + Number(o.carpet_count), 0);
  const active = orders.filter((o) => o.status !== "closed");
  const avgCheck = orders.length ? revenue / orders.length : 0;

  const moneyCards = [
    { label: "Выручка всего", value: money(revenue), icon: Wallet },
    { label: "Выручка за месяц", value: money(monthRevenue), icon: CalendarDays },
    { label: "Закрытые заказы", value: money(closedRevenue), icon: Banknote },
    { label: "Средний чек", value: money(avgCheck), icon: Receipt },
  ];

  const countCards = [
    { label: "Заказов", value: String(orders.length), icon: ClipboardList },
    { label: "В работе", value: String(active.length), icon: Clock },
    { label: "Ковров всего", value: String(carpets), icon: Layers },
    { label: "Самовывоз", value: String(orders.filter((o) => o.self_pickup).length), icon: Store },
  ];

  const byStatus = STATUS_ORDER.map((s) => ({
    status: s,
    count: orders.filter((o) => o.status === s).length,
  }));

  async function confirmClose(id: string) {
    const { error } = await supabase
      .from("orders")
      .update({ status: "closed" as OrderStatus, closed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Заказ закрыт");
    qc.invalidateQueries({ queryKey: ["orders"] });
  }

  const toConfirm = orders.filter((o) => o.status === "delivered");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Дашборд и аналитика</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Финансовые показатели, распределение по этапам и команда предприятия.
        </p>
      </div>

      {/* Primary financial KPIs */}
      <section className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {moneyCards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="panel p-3.5 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-semibold leading-snug text-muted-foreground sm:text-xs">{c.label}</p>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-primary sm:h-8 sm:w-8">
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </span>
                </div>
                <p className="mt-2.5 truncate text-lg font-extrabold tracking-tight tabular-nums text-foreground sm:mt-3 sm:text-2xl">
                  {c.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
          {countCards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="panel flex items-center justify-between gap-2 px-3.5 py-3 sm:px-4 sm:py-3.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate text-xs font-medium text-muted-foreground sm:text-sm">{c.label}</span>
                </div>
                <span className="shrink-0 text-base font-bold tabular-nums text-foreground sm:text-lg">{c.value}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Expandable stages breakdown */}
      <details className="panel group p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 select-none">
          <div>
            <h2 className="text-lg font-bold text-foreground">Заказы по этапам</h2>
            <p className="text-xs text-muted-foreground">Нажмите, чтобы раскрыть распределение по всем статусам</p>
          </div>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground transition-transform group-open:rotate-180">
            <ChevronDown className="h-4 w-4" />
          </span>
        </summary>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {byStatus.map((s) => (
            <div key={s.status} className="rounded-xl border border-border bg-background/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className={`chip ${ORDER_STATUS_BADGE[s.status]}`}>
                  {STATUS_SHORT[s.status]}
                </span>
                <span className="text-xl font-bold tabular-nums text-foreground">{s.count}</span>
              </div>
              <p className="mt-2.5 text-xs text-muted-foreground">
                Отвечает: <span className="font-medium text-foreground">{stageOwner(s.status)}</span>
              </p>
            </div>
          ))}
        </div>
      </details>

      {/* Orders awaiting confirmation */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-foreground">Ожидают подтверждения выполнения</h2>
          <span className="chip bg-secondary text-secondary-foreground tabular-nums">
            {toConfirm.length}
          </span>
        </div>
        <div className="panel divide-y divide-border">
          {toConfirm.map((o) => {
            const tariff = o.tariff_id ? tariffMap.get(o.tariff_id) : undefined;
            const tariffLabel = tariff
              ? `${tariff.name} (${money(Number(tariff.price_per_m2))}/м²)`
              : "—";
            return (
              <ConfirmCard
                key={o.id}
                order={o}
                tariffLabel={tariffLabel}
                onConfirm={() => confirmClose(o.id)}
              />
            );
          })}
          {toConfirm.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">Нет заказов к подтверждению</p>
          )}
        </div>
      </section>

      <StaffSection staff={staff.data ?? []} enterpriseId={activeEnterpriseId!} />
    </div>
  );
}

function initialsOf(value: string) {
  const cleaned = value.replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return "—";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

function roleBadgeClass(role?: AppRole) {
  if (role === "super_admin") return "bg-primary text-primary-foreground";
  if (role === "admin") return "bg-accent text-accent-foreground";
  return "bg-secondary text-secondary-foreground";
}

function StaffSection({
  staff,
  enterpriseId,
}: {
  staff: { id: string; full_name: string; email: string; enterprise_id?: string | null; role?: AppRole | undefined }[];
  enterpriseId: string;
}) {
  const qc = useQueryClient();
  const { user, role: callerRole, enterpriseId: callerEnterpriseId } = useAuth();
  const allowedRoles = assignableRolesFor(callerRole);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "driver" as AppRole,
  });
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const sortedStaff = [...staff].sort((a, b) => {
    const rankA = a.role ? ROLE_RANK[a.role] : 0;
    const rankB = b.role ? ROLE_RANK[b.role] : 0;
    return rankB - rankA;
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (IS_LOCAL_DEMO) {
        await demoCreateStaffAccount({
          ...form,
          enterpriseId,
        });
      } else {
        await createStaffAccount({ data: { ...form, enterpriseId } });
      }
      toast.success("Учётная запись создана");
      setForm({ fullName: "", email: "", password: "", role: "driver" });
      qc.invalidateQueries({ queryKey: ["staff"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка создания");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">Сотрудники</h2>
            <p className="text-xs text-muted-foreground">
              {callerRole === "super_admin"
                ? "Супер‑админ может добавлять и увольнять сотрудников любой роли"
                : "Владелец может добавлять и увольнять всех сотрудников, кроме супер‑админа"}
            </p>
          </div>
          <span className="chip bg-secondary text-secondary-foreground tabular-nums">{staff.length}</span>
        </div>
        <div className="panel divide-y divide-border">
          {sortedStaff.map((s) => {
            const isSelf = s.id === user?.id;
            const canFire = canDeleteStaffMember({
              callerRole,
              callerUserId: user?.id,
              callerEnterpriseId,
              targetRole: s.role,
              targetUserId: s.id,
              targetEnterpriseId: s.enterprise_id ?? enterpriseId,
            });
            return (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-foreground">
                    {initialsOf(s.full_name || s.email)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-semibold text-foreground">{s.full_name || "—"}</p>
                      {isSelf && (
                        <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          Вы
                        </span>
                      )}
                    </div>
                    <p className="truncate font-mono text-xs text-muted-foreground">{s.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`chip ${roleBadgeClass(s.role)}`}>
                    {s.role ? ROLE_LABEL[s.role] : "без роли"}
                  </span>
                  {canFire && (
                    <button
                      className="btn btn-danger px-2.5 py-1.5 text-xs"
                      disabled={removing === s.id}
                      onClick={async () => {
                        if (!confirm(`Уволить ${s.full_name || s.email}?`)) return;
                        setRemoving(s.id);
                        try {
                          if (IS_LOCAL_DEMO) {
                            await demoDeleteStaffAccount(s.id);
                          } else {
                            await deleteStaffAccount({ data: { userId: s.id } });
                          }
                          toast.success("Сотрудник уволен");
                          qc.invalidateQueries({ queryKey: ["staff"] });
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Ошибка увольнения");
                        } finally {
                          setRemoving(null);
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Уволить
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 lg:col-span-5">
        <h2 className="text-lg font-bold text-foreground">Новая учётная запись</h2>
        <form onSubmit={submit} className="panel space-y-3.5 p-5">
          <label className="block text-xs font-semibold text-muted-foreground">
            Имя сотрудника
            <input
              className="field mt-1"
              placeholder="Имя и фамилия"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
              maxLength={100}
            />
          </label>
          <label className="block text-xs font-semibold text-muted-foreground">
            Email
            <input
              className="field mt-1"
              type="email"
              placeholder="employee@washmaster.local"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </label>
          <label className="block text-xs font-semibold text-muted-foreground">
            Пароль
            <input
              className="field mt-1"
              type="text"
              placeholder="Минимум 6 символов"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              minLength={6}
            />
          </label>
          <label className="block text-xs font-semibold text-muted-foreground">
            Роль
            <select
              className="field mt-1"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as AppRole })}
            >
              {allowedRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary mt-1 w-full py-2.5" disabled={busy}>
            <UserPlus className="h-4 w-4" />
            {busy ? "Создание…" : "Добавить сотрудника"}
          </button>
        </form>
      </div>
    </section>
  );
}

function ConfirmCard({
  order: o,
  tariffLabel,
  onConfirm,
}: {
  order: Order;
  tariffLabel: string;
  onConfirm: () => void;
}) {
  const carpets = useQuery({
    queryKey: ["order-carpets", o.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("carpets")
        .select("*")
        .eq("order_id", o.id)
        .order("created_at");
      return (data ?? []) as Carpet[];
    },
  });

  const rows: [string, string][] = [
    ["Адрес", o.self_pickup ? "Самовывоз" : o.address || "—"],
    ["Телефон", o.client_phone || "—"],
    ["Тариф", tariffLabel],
    ["Размеры", o.sizes ? `${o.sizes} м` : "—"],
    ["Дата заказа", dateRu(o.created_at)],
    ["Плановая дата", dateRu(o.scheduled_date)],
    ["Ковров", String(o.carpet_count)],
    ["Оплата", o.payment_method || "—"],
    ["Комментарий", o.comment || o.note || "—"],
    ["Забран водителем", dateTimeRu(o.accepted_at)],
    ["У стирщика", dateTimeRu(o.at_washer_at)],
    ["Готов", dateTimeRu(o.ready_at)],
    ["Доставлен", dateTimeRu(o.delivered_at)],
  ];

  return (
    <div className="space-y-4 p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-base font-bold text-foreground">№{o.order_no}</span>
          <span className={`chip ${ORDER_STATUS_BADGE[o.status]}`}>Доставлен</span>
        </div>
        <span className="text-lg font-extrabold tabular-nums text-foreground">
          {money(Number(o.total_price))}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-background/65 p-3.5 sm:gap-x-8 sm:p-4 lg:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k} className={k === "Адрес" || k === "Комментарий" ? "col-span-2 lg:col-span-1" : ""}>
            <span className="block text-xs text-muted-foreground">{k}</span>
            <span className="break-words font-medium text-foreground">{v}</span>
          </div>
        ))}
      </div>

      {(carpets.data ?? []).length > 0 && (
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          {(carpets.data ?? []).map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/45 px-3 py-2">
              <span className="font-medium text-foreground">
                {i + 1}. {c.label || "Ковёр"}
                <span className="ml-2 font-normal text-muted-foreground">
                  {carpetRealSize(c) === "—" ? carpetSize(c) : carpetRealSize(c)}
                </span>
                {c.mismatch_reason ? (
                  <span className="ml-2 text-xs text-destructive">расхождение: {c.mismatch_reason}</span>
                ) : null}
              </span>
              <span className="font-semibold tabular-nums text-foreground">{money(Number(c.price))}</span>
            </li>
          ))}
        </ul>
      )}

      <div>
        <button className="btn btn-primary w-full sm:w-auto" onClick={onConfirm}>
          <CheckCircle2 className="h-4 w-4" />
          Подтвердить выполнение
        </button>
      </div>
    </div>
  );
}
