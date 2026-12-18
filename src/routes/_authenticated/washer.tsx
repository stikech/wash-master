import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Droplets, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/hooks/useAuth";
import { useEnterprise } from "@/hooks/useEnterprise";
import { recalcOrder } from "@/lib/pricing";
import { BRAND_NAME } from "@/lib/brand";
import { CARPET_STATUS_BADGE } from "@/lib/status-styles";
import {
  dateRu,
  money,
  carpetSize,
  carpetRealSize,
  CARPET_STATUS_LABEL,
  type Carpet,
  type Order,
  type Tariff,
} from "@/lib/orders";

export const Route = createFileRoute("/_authenticated/washer")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Ковры в работе — ${BRAND_NAME}` },
      { name: "description", content: "Стирщик берёт ковры в работу, замеряет их сам и отмечает выполненными." },
      { property: "og:title", content: `Ковры в работе — ${BRAND_NAME}` },
      { property: "og:description", content: "Заказы списком: видно, сколько ковров из заказа уже готово." },
    ],
  }),
  component: () => (
    <RoleGuard allow="washer">
      <WasherPage />
    </RoleGuard>
  ),
});

function WasherPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeEnterpriseId } = useEnterprise();
  const seen = useRef<Set<string> | null>(null);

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
    queryKey: ["washer-carpets", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data: orders } = await supabase
        .from("orders")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!)
        .eq("status", "at_washer")
        .order("at_washer_at", { ascending: true });
      const list = (orders ?? []) as Order[];
      if (list.length === 0) return [] as { order: Order; carpets: Carpet[] }[];
      const { data: carpets } = await supabase
        .from("carpets")
        .select("*")
        .in("order_id", list.map((o) => o.id))
        .order("created_at", { ascending: true });
      return list.map((o) => ({
        order: o,
        carpets: ((carpets ?? []) as Carpet[]).filter((c) => c.order_id === o.id),
      }));
    },
    refetchInterval: 15000,
  });

  const groups = data ?? [];

  useEffect(() => {
    const ids = new Set(groups.map((g) => g.order.id));
    if (seen.current === null) {
      seen.current = ids;
      return;
    }
    const fresh = [...ids].filter((id) => !seen.current!.has(id));
    if (fresh.length) toast.info(`Новые заказы: ${fresh.length}`);
    seen.current = ids;
  }, [groups]);

  async function take(c: Carpet) {
    const { error } = await supabase
      .from("carpets")
      .update({ status: "in_progress", master_id: user?.id ?? null, started_at: new Date().toISOString() })
      .eq("id", c.id)
      .eq("status", "accepted");
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Ковёр взят в работу");
    qc.invalidateQueries();
  }

  async function finish(c: Carpet) {
    const { error } = await supabase
      .from("carpets")
      .update({
        status: "cleaned",
        real_width: c.real_width || c.width || 0,
        real_length: c.real_length || c.length || 0,
        finished_at: new Date().toISOString(),
      })
      .eq("id", c.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await recalcOrder(c.order_id);
    const { data: orderCarpets } = await supabase
      .from("carpets")
      .select("status")
      .eq("order_id", c.order_id);
    const allDone =
      (orderCarpets ?? []).length > 0 &&
      (orderCarpets ?? []).every((row) => row.status === "cleaned" || row.status === "returned");
    if (allDone) {
      await supabase
        .from("orders")
        .update({ status: "packing", washer_id: user?.id ?? null })
        .eq("id", c.order_id)
        .eq("status", "at_washer");
      toast.success("Заказ выполнен — передан упаковщику");
    } else {
      toast.success("Ковёр выполнен");
    }
    qc.invalidateQueries();
  }

  async function addCarpet(o: Order, count: number, isExtra: boolean, label: string, price: number) {
    const { error } = await supabase.from("carpets").insert({
      order_id: o.id,
      label: isExtra ? label || "Доп. объект" : `Ковёр ${count + 1}`,
      is_extra: isExtra,
      price_locked: isExtra,
      price: isExtra ? price : 0,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("orders").update({ carpet_count: count + 1 }).eq("id", o.id);
    await recalcOrder(o.id);
    toast.success(isExtra ? "Доп. объект добавлен" : "Ковёр добавлен");
    qc.invalidateQueries();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Заказы в стирке</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Берите ковры в работу и отмечайте их выполненными.
          </p>
        </div>
        <span className="chip bg-secondary text-secondary-foreground tabular-nums">
          Активных: {groups.length}
        </span>
      </div>

      <div className="space-y-4">
        {groups.map(({ order: o, carpets }) => {
          const done = carpets.filter((c) => c.status === "cleaned" || c.status === "returned").length;
          const tariff = o.tariff_id ? tariffMap.get(o.tariff_id) : undefined;
          return (
            <div key={o.id} className="panel space-y-4 p-4 text-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-base font-bold text-foreground">№{o.order_no}</span>
                  <span className="text-muted-foreground">
                    {carpets.length} ковр. · {o.address} · {dateRu(o.scheduled_date)}
                    {o.self_pickup ? " · самовывоз" : ""}
                  </span>
                </div>
                <span
                  className={`chip ${
                    done === carpets.length
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                      : "bg-amber-50 text-amber-800 border border-amber-200/80"
                  }`}
                >
                  Готово {done} из {carpets.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-background/70 px-3.5 py-2.5 text-xs text-muted-foreground">
                <span>
                  Тариф:{" "}
                  <strong className="font-semibold text-foreground">
                    {tariff ? `${tariff.name} (${money(Number(tariff.price_per_m2))}/м²)` : "—"}
                  </strong>
                </span>
                {o.sizes && (
                  <span>
                    Размеры: <strong className="font-mono text-foreground">{o.sizes} м</strong>
                  </span>
                )}
                <span>
                  Ценник:{" "}
                  <strong className="font-bold tabular-nums text-foreground">
                    {money(Number(o.total_price))}
                  </strong>
                </span>
              </div>

              {(o.comment || o.note) && (
                <p className="rounded-xl bg-background/70 px-3.5 py-2.5 text-sm text-foreground">
                  {o.comment || o.note}
                </p>
              )}

              <div className="divide-y divide-border rounded-xl border border-border bg-background/40">
                {carpets.map((c, i) => (
                  <CarpetRow
                    key={c.id}
                    index={i + 1}
                    carpet={c}
                    mine={c.master_id === user?.id}
                    onTake={take}
                    onFinish={finish}
                  />
                ))}
              </div>

              <AddItem onAdd={(isExtra, label, price) => addCarpet(o, carpets.length, isExtra, label, price)} />
            </div>
          );
        })}
        {groups.length === 0 && (
          <div className="panel flex flex-col items-center justify-center p-10 text-center">
            <Droplets className="h-7 w-7 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-medium text-muted-foreground">В цеху пока нет заказов</p>
          </div>
        )}
      </div>
    </div>
  );
}

function CarpetRow({
  index,
  carpet: c,
  mine,
  onTake,
  onFinish,
}: {
  index: number;
  carpet: Carpet;
  mine: boolean;
  onTake: (c: Carpet) => void;
  onFinish: (c: Carpet) => void;
}) {
  return (
    <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:p-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary font-mono text-xs font-semibold text-muted-foreground sm:h-7 sm:w-7">
          {index}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-foreground">{c.label}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {c.status === "cleaned" || c.status === "returned"
              ? `Замер: ${carpetRealSize(c)}`
              : `От водителя: ${carpetSize(c)}`}
            {Number(c.price) > 0 ? ` · ${money(Number(c.price))}` : ""}
          </p>
        </div>
        {c.status === "in_progress" && !mine && (
          <span className={`chip shrink-0 ${CARPET_STATUS_BADGE.in_progress}`}>У другого</span>
        )}
        {(c.status === "cleaned" || c.status === "returned") && (
          <span className={`chip shrink-0 ${CARPET_STATUS_BADGE[c.status]}`}>
            {CARPET_STATUS_LABEL[c.status]}
          </span>
        )}
      </div>

      {c.status === "accepted" && (
        <button className="btn btn-outline w-full sm:w-auto" onClick={() => onTake(c)}>
          Взять в работу
        </button>
      )}

      {c.status === "in_progress" && mine && (
        <button className="btn btn-primary w-full sm:w-auto" onClick={() => onFinish(c)}>
          <Check className="h-4 w-4" />
          Выполнил
        </button>
      )}
    </div>
  );
}

function AddItem({
  onAdd,
}: {
  onAdd: (isExtra: boolean, label: string, price: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [price, setPrice] = useState("");

  if (!open) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button className="btn btn-outline text-xs" onClick={() => onAdd(false, "", 0)}>
          <Plus className="h-3.5 w-3.5" />
          Ковёр
        </button>
        <button className="btn btn-outline text-xs" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Доп. объект
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-2.5 rounded-xl border border-border bg-background/65 p-3.5 sm:flex sm:flex-wrap sm:items-end">
      <label className="text-xs font-semibold text-muted-foreground">
        Что это
        <input
          className="field mt-1 sm:w-44"
          placeholder="Плед, дорожка…"
          maxLength={100}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </label>
      <label className="text-xs font-semibold text-muted-foreground">
        Цена, ₸
        <input
          className="field mt-1 sm:w-28"
          type="number"
          inputMode="numeric"
          min={0}
          step="50"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <button
          className="btn btn-primary"
          disabled={!label.trim() || !(Number(price) > 0)}
          onClick={() => {
            onAdd(true, label.trim(), Number(price));
            setLabel("");
            setPrice("");
            setOpen(false);
          }}
        >
          Добавить
        </button>
        <button className="btn btn-outline" onClick={() => setOpen(false)}>
          Отмена
        </button>
      </div>
    </div>
  );
}
