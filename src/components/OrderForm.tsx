import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { money, type Carpet, type Order, type Tariff } from "@/lib/orders";
import { useEnterprise } from "@/hooks/useEnterprise";

export function OrderForm({ selfPickup, orderId }: { selfPickup: boolean; orderId?: string }) {
  const navigate = useNavigate();
  const { activeEnterpriseId } = useEnterprise();
  const isEdit = Boolean(orderId);

  const tariffQuery = useQuery({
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
  const tariffs = tariffQuery.data ?? [];
  const [tariffId, setTariffId] = useState<string>("");
  const activeTariff = tariffs.find((t) => t.id === tariffId) ?? tariffs[0];

  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    client_phone: "",
    address: "",
    scheduled_date: new Date().toISOString().slice(0, 10),
    comment: "",
  });
  const [count, setCount] = useState("1");

  const existing = useQuery({
    enabled: isEdit,
    queryKey: ["order-edit", orderId],
    queryFn: async () => {
      const [{ data: order }, { data: carpets }] = await Promise.all([
        supabase.from("orders").select("*").eq("id", orderId!).single(),
        supabase.from("carpets").select("*").eq("order_id", orderId!).order("created_at"),
      ]);
      return { order: order as Order | null, carpets: (carpets ?? []) as Carpet[] };
    },
  });

  const isSelfPickup = isEdit ? Boolean(existing.data?.order?.self_pickup) : selfPickup;
  const carpetsCreated = (existing.data?.carpets.length ?? 0) > 0;

  useEffect(() => {
    const o = existing.data?.order;
    if (!o) return;
    setForm({
      client_phone: o.client_phone ?? "",
      address: o.address ?? "",
      scheduled_date: o.scheduled_date ?? new Date().toISOString().slice(0, 10),
      comment: o.comment ?? "",
    });
    if (o.tariff_id) setTariffId(o.tariff_id);
    setCount(String(existing.data?.carpets.length || o.carpet_count || 1));
  }, [existing.data]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) throw new Error("Нет сессии");
      const now = new Date().toISOString();
      const n = Math.max(0, Math.round(Number(count) || 0));

      const base = {
        ...form,
        note: form.comment,
        tariff_id: activeTariff?.id ?? null,
      };

      if (isEdit) {
        const patch = isSelfPickup && !carpetsCreated ? { ...base, carpet_count: n } : base;
        const { error } = await supabase.from("orders").update(patch).eq("id", orderId!);
        if (error) throw new Error(error.message);
        toast.success("Заказ обновлён");
        navigate({ to: "/orders" });
        return;
      }

      const { data: order, error } = await supabase
        .from("orders")
        .insert({
          ...base,
          created_by: uid,
          enterprise_id: activeEnterpriseId,
          self_pickup: selfPickup,
          carpet_count: selfPickup ? n : 0,
          total_price: 0,
          sizes: "",
          status: selfPickup ? "at_washer" : "new",
          at_washer_at: selfPickup ? now : null,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);

      if (selfPickup && n > 0) {
        const { error: cErr } = await supabase.from("carpets").insert(
          Array.from({ length: n }, (_, i) => ({
            order_id: order.id,
            label: `Ковёр ${i + 1}`,
          })),
        );
        if (cErr) throw new Error(cErr.message);
      }

      toast.success(selfPickup ? "Самовывоз оформлен — ковры у стирщика" : "Заказ создан");
      navigate({ to: "/orders" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка сохранения заказа");
    } finally {
      setBusy(false);
    }
  }

  if (isEdit && existing.isLoading) {
    return <p className="panel p-6 text-sm text-muted-foreground">Загрузка…</p>;
  }

  return (
    <form onSubmit={submit} className="panel space-y-4 p-4 sm:space-y-5 sm:p-6">
      <label className="block text-sm font-medium text-foreground">
        Адрес
        <input
          className="field mt-1.5"
          placeholder="Улица, дом, квартира"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          required
          maxLength={200}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-foreground">
          Телефон
          <input
            type="tel"
            inputMode="tel"
            className="field mt-1.5"
            placeholder="+7 700 000 00 00"
            value={form.client_phone}
            onChange={(e) => setForm({ ...form, client_phone: e.target.value })}
            required
            maxLength={30}
          />
        </label>
        <label className="block text-sm font-medium text-foreground">
          Дата
          <input
            type="date"
            className="field mt-1.5"
            value={form.scheduled_date}
            onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })}
            required
          />
        </label>
      </div>

      {isSelfPickup && (!isEdit || !carpetsCreated) && (
        <label className="block text-sm font-medium text-foreground">
          Количество ковров (необязательно)
          <input
            className="field mt-1.5"
            type="number"
            inputMode="numeric"
            min={0}
            step="1"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
      )}

      <label className="block text-sm font-medium text-foreground">
        Тариф за м²
        <select
          className="field mt-1.5"
          value={activeTariff?.id ?? ""}
          onChange={(e) => setTariffId(e.target.value)}
        >
          {tariffs.length === 0 && <option value="">Тарифов нет</option>}
          {tariffs.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} — {money(Number(t.price_per_m2))}/м²
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-start gap-2.5 rounded-xl bg-accent/60 px-4 py-3 text-xs leading-relaxed text-accent-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          {isSelfPickup
            ? "Замеры делает стирщик, итоговая цена считается по тарифу у упаковщика."
            : "Размеры ковров и тариф вносит водитель при заборе — ценник рассчитывается сразу и передаётся стирщику и упаковщику."}
        </p>
      </div>

      <label className="block text-sm font-medium text-foreground">
        Комментарий
        <textarea
          className="field mt-1.5 min-h-24"
          placeholder="Домофон, время звонка, особенности ковров…"
          value={form.comment}
          onChange={(e) => setForm({ ...form, comment: e.target.value })}
          maxLength={500}
        />
      </label>

      <button className="btn btn-primary w-full py-2.5" disabled={busy}>
        <Check className="h-4 w-4" />
        {busy
          ? "Сохранение…"
          : isEdit
            ? "Сохранить изменения"
            : selfPickup
              ? "Оформить самовывоз"
              : "Создать заказ"}
      </button>
    </form>
  );
}
