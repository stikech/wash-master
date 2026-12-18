import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  MapPin,
  Phone,
  Plus,
  Ruler,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { useEnterprise } from "@/hooks/useEnterprise";
import { BRAND_NAME } from "@/lib/brand";
import { recalcOrder, roundUp50 } from "@/lib/pricing";
import {
  dateRu,
  money,
  carpetSize,
  carpetRealSize,
  type Carpet,
  type Order,
  type Tariff,
} from "@/lib/orders";

export const Route = createFileRoute("/_authenticated/driver")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Рейсы водителя — ${BRAND_NAME}` },
      { name: "description", content: "Забор и доставка ковров: количество при заборе, способ оплаты при развозе." },
      { property: "og:title", content: `Рейсы водителя — ${BRAND_NAME}` },
      { property: "og:description", content: "Забор и доставка ковров по датам." },
    ],
  }),
  component: () => (
    <RoleGuard allow="driver">
      <DriverPage />
    </RoleGuard>
  ),
});

const PAYMENTS = ["Наличные", "Kaspi перевод", "Карта", "Оплачено заранее"];

type Service = { id: string; order_id: string; title: string; price: number };
type CarpetDraft = { width: string; length: string };
type Extra = { label: string; price: string };

function DriverPage() {
  const qc = useQueryClient();
  const { activeEnterpriseId } = useEnterprise();
  const seen = useRef<Set<string> | null>(null);
  const [tab, setTab] = useState<"pickup" | "delivery">("pickup");
  const [busy, setBusy] = useState<string | null>(null);

  const { data: tariffsData } = useQuery({
    queryKey: ["tariffs", "active", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data } = await supabase
        .from("tariffs")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!)
        .eq("is_active", true)
        .order("created_at", { ascending: true });
      return (data ?? []) as Tariff[];
    },
  });
  const tariffs = tariffsData ?? [];
  const tariffMap = new Map(tariffs.map((t) => [t.id, t]));

  const { data } = useQuery({
    queryKey: ["driver-orders", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data: orders } = await supabase
        .from("orders")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!)
        .in("status", ["new", "driver_accepted", "ready", "return_accepted"]);
      const list = (orders ?? []) as Order[];
      if (list.length === 0) return { list, carpets: [] as Carpet[], services: [] as Service[] };
      const ids = list.map((o) => o.id);
      const [{ data: carpets }, { data: services }] = await Promise.all([
        supabase.from("carpets").select("*").in("order_id", ids).order("created_at", { ascending: true }),
        supabase.from("order_services").select("id, order_id, title, price").in("order_id", ids),
      ]);
      return { list, carpets: (carpets ?? []) as Carpet[], services: (services ?? []) as Service[] };
    },
    refetchInterval: 15000,
  });

  const orders = data?.list ?? [];
  const carpets = data?.carpets ?? [];
  const services = data?.services ?? [];
  const pickup = orders
    .filter((o) => o.status === "new" || o.status === "driver_accepted")
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const delivery = orders
    .filter((o) => o.status === "ready" || o.status === "return_accepted")
    .sort((a, b) => (a.ready_at ?? a.updated_at).localeCompare(b.ready_at ?? b.updated_at));

  useEffect(() => {
    const ids = new Set([...pickup, ...delivery].map((o) => o.id));
    if (seen.current === null) {
      seen.current = ids;
      return;
    }
    const fresh = [...ids].filter((id) => !seen.current!.has(id));
    if (fresh.length) toast.info(`Новые задания: ${fresh.length}`);
    seen.current = ids;
  }, [pickup, delivery]);

  async function cancel(o: Order) {
    if (!confirm(`Отменить заказ №${o.order_no}? Он будет удалён из рейсов.`)) return;
    setBusy(o.id);
    const { error } = await supabase.from("orders").delete().eq("id", o.id);
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Заказ отменён");
    qc.invalidateQueries();
  }

  async function accept(
    o: Order,
    tariffId: string,
    carpetDrafts: CarpetDraft[],
    comment: string,
    extras: Extra[],
  ) {
    const tariff = tariffMap.get(tariffId);
    if (!tariff) {
      toast.error("Выберите тариф");
      return;
    }
    const validCarpets = carpetDrafts.filter((c) => Number(c.width) > 0 && Number(c.length) > 0);
    if (validCarpets.length !== carpetDrafts.length) {
      toast.error("Укажите ширину и длину для каждого ковра");
      return;
    }
    const items = extras.filter((e) => e.label.trim() && Number(e.price) > 0);
    if (validCarpets.length === 0 && items.length === 0) {
      toast.error("Добавьте хотя бы один ковёр с размерами");
      return;
    }
    setBusy(o.id);
    const now = new Date().toISOString();
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? o.driver_id;
    const rate = Number(tariff.price_per_m2) || 0;

    const carpetRows = validCarpets.map((c, i) => {
      const w = Number(c.width);
      const l = Number(c.length);
      return {
        order_id: o.id,
        label: `Ковёр ${i + 1}`,
        width: w,
        length: l,
        price: roundUp50(w * l * rate),
      };
    });
    const extraRows = items.map((e) => ({
      order_id: o.id,
      label: e.label.trim(),
      is_extra: true,
      price_locked: true,
      price: roundUp50(Number(e.price)),
    }));

    const { error: cErr } = await supabase.from("carpets").insert([...carpetRows, ...extraRows]);
    if (cErr) {
      setBusy(null);
      toast.error(cErr.message);
      return;
    }

    const sizes = validCarpets.map((c) => `${Number(c.width)}×${Number(c.length)}`).join(", ");
    const totalPrice =
      carpetRows.reduce((s, r) => s + r.price, 0) + extraRows.reduce((s, r) => s + r.price, 0);

    const { error } = await supabase
      .from("orders")
      .update({
        status: "at_washer",
        driver_id: uid,
        tariff_id: tariffId,
        carpet_count: carpetRows.length + extraRows.length,
        sizes,
        total_price: totalPrice,
        comment: comment || o.comment,
        accepted_at: o.accepted_at ?? now,
        at_washer_at: now,
      })
      .eq("id", o.id);
    if (error) {
      setBusy(null);
      toast.error(error.message);
      return;
    }
    const finalTotal = await recalcOrder(o.id);
    setBusy(null);
    toast.success(`Принято · ${money(finalTotal || totalPrice)} — отправлено в цех`);
    qc.invalidateQueries();
  }

  async function deliver(o: Order, payment: string) {
    if (!payment) {
      toast.error("Выберите способ оплаты");
      return;
    }
    setBusy(o.id);
    const now = new Date().toISOString();
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("orders")
      .update({
        status: "delivered",
        driver_id: userData.user?.id ?? o.driver_id,
        payment_method: payment,
        return_accepted_at: o.return_accepted_at ?? now,
        delivered_at: now,
      })
      .eq("id", o.id);
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Доставлено");
    qc.invalidateQueries();
  }

  const list = tab === "pickup" ? pickup : delivery;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Рейсы водителя</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Забор ковров у клиентов и развоз готовых заказов.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 rounded-xl border border-border bg-card p-1 shadow-2xs sm:inline-flex sm:w-auto">
          <button
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors sm:py-2 ${
              tab === "pickup"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setTab("pickup")}
          >
            Забрать ({pickup.length})
          </button>
          <button
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors sm:py-2 ${
              tab === "delivery"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setTab("delivery")}
          >
            Развоз ({delivery.length})
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((o) =>
          tab === "pickup" ? (
            <PickupCard
              key={o.id}
              order={o}
              tariffs={tariffs}
              busy={busy === o.id}
              onAccept={accept}
              onCancel={cancel}
            />
          ) : (
            <DeliveryCard
              key={o.id}
              order={o}
              tariff={o.tariff_id ? tariffMap.get(o.tariff_id) : undefined}
              carpets={carpets.filter((c) => c.order_id === o.id)}
              services={services.filter((s) => s.order_id === o.id)}
              busy={busy === o.id}
              onDeliver={deliver}
              onCancel={cancel}
            />
          ),
        )}
        {list.length === 0 && (
          <div className="panel col-span-full flex flex-col items-center justify-center p-10 text-center">
            <Truck className="h-7 w-7 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-medium text-muted-foreground">Заданий нет</p>
          </div>
        )}
      </div>
    </div>
  );
}

function PickupCard({
  order: o,
  tariffs,
  busy,
  onAccept,
  onCancel,
}: {
  order: Order;
  tariffs: Tariff[];
  busy: boolean;
  onAccept: (
    o: Order,
    tariffId: string,
    carpets: CarpetDraft[],
    comment: string,
    extras: Extra[],
  ) => void;
  onCancel: (o: Order) => void;
}) {
  const [tariffId, setTariffId] = useState(o.tariff_id ?? "");
  const [carpetDrafts, setCarpetDrafts] = useState<CarpetDraft[]>([{ width: "", length: "" }]);
  const [comment, setComment] = useState("");
  const [extras, setExtras] = useState<Extra[]>([]);

  const activeTariffId = tariffs.some((t) => t.id === tariffId) ? tariffId : "";
  const selectedTariff = tariffs.find((t) => t.id === activeTariffId);
  const rate = Number(selectedTariff?.price_per_m2 ?? 0);

  const carpetsReady =
    carpetDrafts.length > 0 &&
    carpetDrafts.every((c) => Number(c.width) > 0 && Number(c.length) > 0);
  const extrasOk = extras.every((e) => e.label.trim() && Number(e.price) > 0);
  const canSubmit = Boolean(selectedTariff) && carpetsReady && extrasOk;

  const totalArea = carpetDrafts.reduce((sum, c) => {
    const w = Number(c.width) || 0;
    const l = Number(c.length) || 0;
    return sum + (w > 0 && l > 0 ? w * l : 0);
  }, 0);

  const carpetsTotal = carpetDrafts.reduce((sum, c) => {
    const w = Number(c.width) || 0;
    const l = Number(c.length) || 0;
    if (!(w > 0 && l > 0) || rate <= 0) return sum;
    return sum + roundUp50(w * l * rate);
  }, 0);

  const extrasTotal = extras.reduce((sum, e) => {
    const p = Number(e.price) || 0;
    return sum + (p > 0 ? roundUp50(p) : 0);
  }, 0);

  const grandTotal = carpetsTotal + extrasTotal;

  return (
    <div className="panel flex flex-col gap-4 p-4 text-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-base font-bold text-foreground">№{o.order_no}</span>
        <span className="chip bg-sky-50 text-sky-800 border border-sky-200/80">
          <Calendar className="h-3.5 w-3.5" />
          Забрать: {dateRu(o.scheduled_date)}
        </span>
      </div>

      <div className="space-y-2 rounded-xl bg-background/70 p-3.5">
        <p className="flex items-start gap-2 font-medium text-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{o.address}</span>
        </p>
        <p className="flex items-center gap-2 text-muted-foreground">
          <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>{o.client_phone}</span>
        </p>
        {(o.comment || o.note) && (
          <p className="border-t border-border/70 pt-2 text-xs text-muted-foreground">
            {o.comment || o.note}
          </p>
        )}
      </div>

      {o.client_phone && (
        <a
          className="btn btn-outline w-full"
          href={`tel:${o.client_phone.replace(/[^+\d]/g, "")}`}
        >
          <Phone className="h-4 w-4 text-primary" />
          Позвонить клиенту
        </a>
      )}

      <div className="space-y-3.5 border-t border-border pt-3">
        <label className="block text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-primary" />
            Тариф за м² *
          </span>
          <select
            className="field mt-1"
            value={activeTariffId}
            onChange={(e) => setTariffId(e.target.value)}
            required
          >
            <option value="">Выберите тариф…</option>
            {tariffs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} — {money(Number(t.price_per_m2))}/м²
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Ruler className="h-3.5 w-3.5 text-primary" />
              Размеры ковров, м *
            </p>
            <span className="font-mono text-[11px] text-muted-foreground">
              {carpetDrafts.length} шт.
            </span>
          </div>

          {carpetDrafts.map((c, i) => {
            const w = Number(c.width) || 0;
            const l = Number(c.length) || 0;
            const itemArea = w > 0 && l > 0 ? w * l : 0;
            const itemPrice = itemArea > 0 && rate > 0 ? roundUp50(itemArea * rate) : 0;
            return (
              <div key={i} className="space-y-2 rounded-xl border border-border bg-background/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">Ковёр {i + 1}</span>
                  <div className="flex items-center gap-2">
                    {itemArea > 0 && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {itemArea.toFixed(2)} м²
                        {itemPrice > 0 ? ` · ${money(itemPrice)}` : ""}
                      </span>
                    )}
                    {carpetDrafts.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost h-7 min-h-0 w-7 p-0 text-muted-foreground"
                        onClick={() => setCarpetDrafts(carpetDrafts.filter((_, j) => j !== i))}
                        aria-label={`Убрать ковёр ${i + 1}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Ширина, м
                    <input
                      className="field mt-1"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      placeholder="2.0"
                      value={c.width}
                      onChange={(ev) =>
                        setCarpetDrafts(
                          carpetDrafts.map((x, j) => (j === i ? { ...x, width: ev.target.value } : x)),
                        )
                      }
                    />
                  </label>
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Длина, м
                    <input
                      className="field mt-1"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      placeholder="3.0"
                      value={c.length}
                      onChange={(ev) =>
                        setCarpetDrafts(
                          carpetDrafts.map((x, j) => (j === i ? { ...x, length: ev.target.value } : x)),
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            className="btn btn-outline w-full text-xs"
            onClick={() => setCarpetDrafts([...carpetDrafts, { width: "", length: "" }])}
          >
            <Plus className="h-3.5 w-3.5" />
            Добавить ещё ковёр
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Доп. объекты со своей ценой</p>
          {extras.map((e, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_5.5rem_auto] gap-2">
              <input
                className="field min-w-0"
                placeholder="Плед, дорожка…"
                maxLength={100}
                value={e.label}
                onChange={(ev) =>
                  setExtras(extras.map((x, j) => (j === i ? { ...x, label: ev.target.value } : x)))
                }
              />
              <input
                className="field min-w-0"
                type="number"
                inputMode="numeric"
                min={0}
                step="50"
                placeholder="Цена"
                value={e.price}
                onChange={(ev) =>
                  setExtras(extras.map((x, j) => (j === i ? { ...x, price: ev.target.value } : x)))
                }
              />
              <button
                type="button"
                className="btn btn-outline w-11 px-0"
                onClick={() => setExtras(extras.filter((_, j) => j !== i))}
                aria-label="Убрать объект"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-outline w-full text-xs"
            onClick={() => setExtras([...extras, { label: "", price: "" }])}
          >
            <Plus className="h-3.5 w-3.5" />
            Доп. объект
          </button>
        </div>

        {/* Live price quote */}
        <div className="space-y-1.5 rounded-xl border border-primary/20 bg-accent/65 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-accent-foreground">Ценник заказа</span>
            <span className="text-lg font-extrabold tabular-nums text-foreground">
              {grandTotal > 0 ? money(grandTotal) : "—"}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
            <span>
              {selectedTariff
                ? `${selectedTariff.name} · ${money(rate)}/м²`
                : "Выберите тариф"}
            </span>
            <span className="font-mono">
              {totalArea > 0 ? `${totalArea.toFixed(2)} м²` : "Укажите размеры"}
            </span>
          </div>
        </div>

        <label className="block text-xs font-semibold text-muted-foreground">
          Комментарий
          <input
            className="field mt-1"
            placeholder="Заметка для цеха"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
          />
        </label>
      </div>

      <div className="mt-auto space-y-2 pt-1">
        <button
          className="btn btn-primary w-full"
          disabled={busy || !canSubmit}
          onClick={() => onAccept(o, activeTariffId, carpetDrafts, comment, extras)}
        >
          <Check className="h-4 w-4" />
          {busy
            ? "Сохранение…"
            : grandTotal > 0
              ? `Принял · ${money(grandTotal)} — в цех`
              : "Принял — отправить в цех"}
        </button>
        <button className="btn btn-danger w-full text-xs" disabled={busy} onClick={() => onCancel(o)}>
          Отменить заказ
        </button>
      </div>
    </div>
  );
}

function DeliveryCard({
  order: o,
  tariff,
  carpets,
  services,
  busy,
  onDeliver,
  onCancel,
}: {
  order: Order;
  tariff: Tariff | undefined;
  carpets: Carpet[];
  services: Service[];
  busy: boolean;
  onDeliver: (o: Order, payment: string) => void;
  onCancel: (o: Order) => void;
}) {
  const [payment, setPayment] = useState(o.payment_method || "Наличные");

  return (
    <div className="panel flex flex-col gap-4 p-4 text-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-base font-bold text-foreground">№{o.order_no}</span>
        <span className="chip bg-emerald-50 text-emerald-800 border border-emerald-200/80">
          <Calendar className="h-3.5 w-3.5" />
          Отвезти: {dateRu(o.ready_at ?? o.scheduled_date)}
        </span>
      </div>

      <div className="space-y-2 rounded-xl bg-background/70 p-3.5">
        <p className="flex items-start gap-2 font-medium text-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{o.address}</span>
        </p>
        <p className="flex items-center gap-2 text-muted-foreground">
          <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>
            {o.carpet_count} ковр. · {o.client_phone}
          </span>
        </p>
        {(o.comment || o.note) && (
          <p className="border-t border-border/70 pt-2 text-xs text-muted-foreground">
            {o.comment || o.note}
          </p>
        )}
      </div>

      {o.client_phone && (
        <a
          className="btn btn-outline w-full"
          href={`tel:${o.client_phone.replace(/[^+\d]/g, "")}`}
        >
          <Phone className="h-4 w-4 text-primary" />
          Позвонить клиенту
        </a>
      )}

      <div className="flex items-center justify-between rounded-xl bg-accent/65 px-4 py-3">
        <div>
          <span className="block text-xs font-semibold text-accent-foreground">К оплате</span>
          {tariff && (
            <span className="text-[11px] text-muted-foreground">
              Тариф: {tariff.name} ({money(Number(tariff.price_per_m2))}/м²)
            </span>
          )}
        </div>
        <span className="text-lg font-extrabold tabular-nums text-foreground">
          {money(Number(o.total_price))}
        </span>
      </div>

      {(carpets.length > 0 || services.length > 0) && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {carpets.map((c, i) => (
            <li key={c.id} className="flex items-center justify-between gap-2">
              <span>
                {i + 1}. {c.label}
                {c.is_extra
                  ? " (доп. объект)"
                  : ` — ${carpetRealSize(c) === "—" ? carpetSize(c) : carpetRealSize(c)}`}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {money(Number(c.price))}
              </span>
            </li>
          ))}
          {services.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2">
              <span>Доп. услуга: {s.title}</span>
              <span className="font-semibold tabular-nums text-foreground">
                {money(Number(s.price))}
              </span>
            </li>
          ))}
        </ul>
      )}

      <label className="block text-xs font-semibold text-muted-foreground">
        Способ оплаты
        <select className="field mt-1" value={payment} onChange={(e) => setPayment(e.target.value)}>
          {PAYMENTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-auto space-y-2 pt-1">
        <button
          className="btn btn-primary w-full"
          disabled={busy}
          onClick={() => onDeliver(o, payment)}
        >
          <Check className="h-4 w-4" />
          {busy ? "Сохранение…" : "Доставил"}
        </button>
        <button className="btn btn-danger w-full text-xs" disabled={busy} onClick={() => onCancel(o)}>
          Отменить заказ
        </button>
      </div>
    </div>
  );
}
