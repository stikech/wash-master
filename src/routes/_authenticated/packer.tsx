import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, PackageCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { BRAND_NAME } from "@/lib/brand";
import {
  money,
  dateRu,
  carpetSize,
  carpetRealSize,
  sizeMismatch,
  type Carpet,
  type Order,
  type Tariff,
} from "@/lib/orders";
import { recalcOrder, roundUp50 } from "@/lib/pricing";
import { useEnterprise } from "@/hooks/useEnterprise";

export const Route = createFileRoute("/_authenticated/packer")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Упаковка — ${BRAND_NAME}` },
      { name: "description", content: "Упаковщик сверяет замеры ковров с заказом, указывает причину расхождений и подтверждает готовность." },
      { property: "og:title", content: `Упаковка — ${BRAND_NAME}` },
      { property: "og:description", content: "Сверка замеров, причины расхождений и подтверждение готовности заказа." },
    ],
  }),
  component: () => (
    <RoleGuard allow="packer">
      <PackerPage />
    </RoleGuard>
  ),
});

const area = (w: unknown, l: unknown) => (Number(w) || 0) * (Number(l) || 0);

type Service = { id: string; order_id: string; title: string; price: number };

function PackerPage() {
  const qc = useQueryClient();
  const { activeEnterpriseId } = useEnterprise();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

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
  const tariffMap = new Map((tariffsData ?? []).map((t) => [t.id, t]));

  const { data } = useQuery({
    queryKey: ["packing", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data: orders } = await supabase
        .from("orders")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!)
        .eq("status", "packing")
        .order("at_washer_at", { ascending: true });
      const list = (orders ?? []) as Order[];
      if (list.length === 0) return [] as { order: Order; carpets: Carpet[]; services: Service[] }[];
      const ids = list.map((o) => o.id);
      const [{ data: carpets }, { data: services }] = await Promise.all([
        supabase.from("carpets").select("*").in("order_id", ids).order("created_at", { ascending: true }),
        supabase.from("order_services").select("id, order_id, title, price").in("order_id", ids),
      ]);
      return list.map((o) => ({
        order: o,
        carpets: ((carpets ?? []) as Carpet[]).filter((c) => c.order_id === o.id),
        services: ((services ?? []) as Service[]).filter((s) => s.order_id === o.id),
      }));
    },
    refetchInterval: 15000,
  });

  const groups = data ?? [];

  async function ready(o: Order, carpets: Carpet[]) {
    const problem = carpets.filter((c) => sizeMismatch(c));
    const missing = problem.filter(
      (c) => !(reasons[c.id] ?? c.mismatch_reason ?? "").trim(),
    );
    if (missing.length > 0) {
      toast.error("Укажите причину расхождения по каждому ковру");
      return;
    }
    setBusy(o.id);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    for (const c of problem) {
      const reason = (reasons[c.id] ?? c.mismatch_reason).trim();
      if (reason === c.mismatch_reason) continue;
      const { error } = await supabase
        .from("carpets")
        .update({ mismatch_reason: reason, mismatch_by: uid, mismatch_at: new Date().toISOString() })
        .eq("id", c.id);
      if (error) {
        setBusy(null);
        toast.error(error.message);
        return;
      }
    }
    for (const c of carpets) {
      const raw = prices[c.id];
      if (raw === undefined) continue;
      const value = roundUp50(Number(raw) || 0);
      if (value === Number(c.price)) continue;
      const { error } = await supabase
        .from("carpets")
        .update({ price: value, price_locked: true })
        .eq("id", c.id);
      if (error) {
        setBusy(null);
        toast.error(error.message);
        return;
      }
    }
    await recalcOrder(o.id);
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("orders")
      .update(
        o.self_pickup
          ? { status: "delivered" as const, ready_at: now, return_accepted_at: now, delivered_at: now }
          : { status: "ready" as const, ready_at: now },
      )
      .eq("id", o.id);
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(
      o.self_pickup ? "Упаковано — заказ ушёл админу на подтверждение" : "Заказ упакован и готов к доставке",
    );
    qc.invalidateQueries();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">На упаковке</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Сверка фактических замеров, корректировка стоимости и передача заказа в доставку.
          </p>
        </div>
        <span className="chip bg-secondary text-secondary-foreground tabular-nums">
          Заказов: {groups.length}
        </span>
      </div>

      <div className="space-y-4">
        {groups.map(({ order: o, carpets, services }) => {
          const mismatches = carpets.filter((c) => sizeMismatch(c)).length;
          const tariff = o.tariff_id ? tariffMap.get(o.tariff_id) : undefined;
          const orderArea = carpets.reduce((s, c) => s + area(c.width, c.length), 0);
          const realArea = carpets.reduce(
            (s, c) => s + (area(c.real_width, c.real_length) || area(c.width, c.length)),
            0,
          );
          return (
            <div key={o.id} className="panel space-y-4 p-4 text-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-base font-bold text-foreground">№{o.order_no}</span>
                  {o.self_pickup && (
                    <span className="chip bg-secondary text-secondary-foreground">Самовывоз</span>
                  )}
                  <span className="text-muted-foreground">
                    {carpets.length} ковр. · {o.address} · {dateRu(o.scheduled_date)}
                  </span>
                </div>
                {mismatches ? (
                  <span className="chip border border-rose-200 bg-rose-50 text-rose-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Расхождений: {mismatches}
                  </span>
                ) : (
                  <span className="chip border border-emerald-200/80 bg-emerald-50 text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Все замеры совпали
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-background/70 px-3.5 py-3 text-xs text-muted-foreground sm:justify-start sm:gap-5 sm:px-4">
                <span>
                  Тариф:{" "}
                  <strong className="font-semibold text-foreground">
                    {tariff ? `${tariff.name} (${money(Number(tariff.price_per_m2))}/м²)` : "—"}
                  </strong>
                </span>
                <span>
                  Сумма: <strong className="text-sm font-bold tabular-nums text-foreground">{money(Number(o.total_price))}</strong>
                </span>
                <span>
                  Площадь: <strong className="font-mono text-foreground">{orderArea.toFixed(2)} м² → {realArea.toFixed(2)} м²</strong>
                </span>
              </div>

              {/* Mobile carpet cards */}
              <div className="space-y-3 md:hidden">
                {carpets.map((c) => {
                  const bad = sizeMismatch(c);
                  const a1 = area(c.width, c.length);
                  const a2 = area(c.real_width, c.real_length);
                  const dw = (Number(c.real_width) || 0) - (Number(c.width) || 0);
                  const dl = (Number(c.real_length) || 0) - (Number(c.length) || 0);
                  return (
                    <div
                      key={c.id}
                      className={`space-y-3 rounded-xl border p-3.5 ${
                        bad ? "border-rose-200 bg-rose-50/45" : "border-border bg-background/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{c.label}</span>
                        <span className="text-sm font-bold tabular-nums text-foreground">
                          {money(Number(c.price))}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-card p-2.5 border border-border/70">
                          <span className="block text-[11px] text-muted-foreground">В заказе</span>
                          <span className="mt-0.5 block font-mono font-medium text-foreground">{carpetSize(c)}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">{a1.toFixed(2)} м²</span>
                        </div>
                        <div className="rounded-lg bg-card p-2.5 border border-border/70">
                          <span className="block text-[11px] text-muted-foreground">У стирщика</span>
                          <span className="mt-0.5 block font-mono font-medium text-foreground">{carpetRealSize(c)}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {a2 ? a2.toFixed(2) + " м²" : "—"}
                          </span>
                        </div>
                      </div>

                      {bad && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-xs font-semibold text-destructive">
                          Разница: {dw >= 0 ? "+" : ""}
                          {dw.toFixed(2)} × {dl >= 0 ? "+" : ""}
                          {dl.toFixed(2)} м ({a2 - a1 >= 0 ? "+" : ""}
                          {(a2 - a1).toFixed(2)} м²)
                        </div>
                      )}

                      <label className="block text-xs font-semibold text-muted-foreground">
                        Цена, ₸
                        <input
                          className="field mt-1"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step="50"
                          value={prices[c.id] ?? String(Number(c.price) || 0)}
                          onChange={(e) => setPrices({ ...prices, [c.id]: e.target.value })}
                        />
                      </label>

                      {bad && (
                        <label className="block text-xs font-semibold text-muted-foreground">
                          Причина расхождения
                          <input
                            className="field mt-1"
                            placeholder="Укажите причину"
                            maxLength={200}
                            value={reasons[c.id] ?? c.mismatch_reason ?? ""}
                            onChange={(e) => setReasons({ ...reasons, [c.id]: e.target.value })}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop carpet table */}
              <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-3.5 py-2.5">Ковёр</th>
                      <th className="px-3.5 py-2.5">Замер в заказе</th>
                      <th className="px-3.5 py-2.5">Замер стирщика</th>
                      <th className="px-3.5 py-2.5">Разница</th>
                      <th className="px-3.5 py-2.5">Цена, ₸</th>
                      <th className="px-3.5 py-2.5">Причина расхождения</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {carpets.map((c) => {
                      const bad = sizeMismatch(c);
                      const a1 = area(c.width, c.length);
                      const a2 = area(c.real_width, c.real_length);
                      const dw = (Number(c.real_width) || 0) - (Number(c.width) || 0);
                      const dl = (Number(c.real_length) || 0) - (Number(c.length) || 0);
                      return (
                        <tr key={c.id} className={bad ? "bg-rose-50/40" : ""}>
                          <td className="px-3.5 py-3">
                            <span className="font-semibold text-foreground">{c.label}</span>
                            <span className="block text-xs tabular-nums text-muted-foreground">
                              {money(Number(c.price))}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 font-mono text-xs">
                            <span className="text-foreground">{carpetSize(c)}</span>
                            <span className="block text-muted-foreground">{a1.toFixed(2)} м²</span>
                          </td>
                          <td className="px-3.5 py-3 font-mono text-xs">
                            <span className="text-foreground">{carpetRealSize(c)}</span>
                            <span className="block text-muted-foreground">
                              {a2 ? a2.toFixed(2) + " м²" : "—"}
                            </span>
                          </td>
                          <td className={`px-3.5 py-3 font-mono text-xs ${bad ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
                            {bad ? (
                              <>
                                {dw >= 0 ? "+" : ""}
                                {dw.toFixed(2)} × {dl >= 0 ? "+" : ""}
                                {dl.toFixed(2)} м
                                <span className="block">
                                  {a2 - a1 >= 0 ? "+" : ""}
                                  {(a2 - a1).toFixed(2)} м²
                                </span>
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              className="field w-28"
                              type="number"
                              min={0}
                              step="50"
                              value={prices[c.id] ?? String(Number(c.price) || 0)}
                              onChange={(e) => setPrices({ ...prices, [c.id]: e.target.value })}
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            {bad ? (
                              <input
                                className="field min-w-40"
                                placeholder="Укажите причину"
                                maxLength={200}
                                value={reasons[c.id] ?? c.mismatch_reason ?? ""}
                                onChange={(e) => setReasons({ ...reasons, [c.id]: e.target.value })}
                              />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {services.length > 0 && (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {services.map((s) => (
                    <li key={s.id} className="flex items-center justify-between rounded-lg bg-secondary/45 px-3 py-2">
                      <span>Доп. услуга: {s.title}</span>
                      <span className="font-semibold tabular-nums text-foreground">{money(Number(s.price))}</span>
                    </li>
                  ))}
                </ul>
              )}
              {(o.comment || o.note) && (
                <p className="rounded-xl bg-background/70 px-3.5 py-2.5 text-xs text-muted-foreground">
                  {o.comment || o.note}
                </p>
              )}

              <button
                className="btn btn-primary w-full py-2.5"
                disabled={busy === o.id}
                onClick={() => ready(o, carpets)}
              >
                <PackageCheck className="h-4 w-4" />
                {busy === o.id
                  ? "Сохранение…"
                  : o.self_pickup
                    ? "Готово — клиент забирает"
                    : "Готово — передать водителю"}
              </button>
            </div>
          );
        })}
        {groups.length === 0 && (
          <div className="panel flex flex-col items-center justify-center p-10 text-center">
            <PackageCheck className="h-7 w-7 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-medium text-muted-foreground">Нет заказов на упаковке</p>
          </div>
        )}
      </div>
    </div>
  );
}
