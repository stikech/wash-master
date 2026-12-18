import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Save, Tag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { BRAND_NAME } from "@/lib/brand";
import { money, dateRu, type Tariff } from "@/lib/orders";
import { useEnterprise } from "@/hooks/useEnterprise";

export const Route = createFileRoute("/_authenticated/tariffs")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Тарифы за м² — ${BRAND_NAME}` },
      { name: "description", content: "Управление тарифами за квадратный метр: создание, изменение и деактивация." },
      { property: "og:title", content: `Тарифы за м² — ${BRAND_NAME}` },
      { property: "og:description", content: "Создание, изменение и деактивация тарифов за м²." },
    ],
  }),
  component: () => (
    <RoleGuard allow="admin">
      <TariffsPage />
    </RoleGuard>
  ),
});

function TariffsPage() {
  const qc = useQueryClient();
  const { activeEnterpriseId } = useEnterprise();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Record<string, string>>({});

  const { data } = useQuery({
    queryKey: ["tariffs", activeEnterpriseId],
    enabled: Boolean(activeEnterpriseId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tariffs")
        .select("*")
        .eq("enterprise_id", activeEnterpriseId!)
        .order("is_active", { ascending: false })
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Tariff[];
    },
  });

  const list = data ?? [];

  const refresh = () => qc.invalidateQueries({ queryKey: ["tariffs"] });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase
      .from("tariffs")
      .insert({ name: name || "Тариф", price_per_m2: Number(price) || 0, is_active: true, enterprise_id: activeEnterpriseId });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setName("");
    setPrice("");
    toast.success("Тариф создан");
    refresh();
  }

  async function save(t: Tariff) {
    const patch: Partial<Tariff> = {};
    const n = edit[`n-${t.id}`];
    const p = edit[`p-${t.id}`];
    if (n !== undefined) patch.name = n;
    if (p !== undefined) patch.price_per_m2 = Number(p) || 0;
    if (Object.keys(patch).length === 0) return;
    const { error } = await supabase.from("tariffs").update(patch).eq("id", t.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Сохранено");
    refresh();
  }

  async function toggle(t: Tariff) {
    const { error } = await supabase.from("tariffs").update({ is_active: !t.is_active }).eq("id", t.id);
    if (error) { toast.error(error.message); return; }
    refresh();
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Тарифы за м²</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Настройте расценки за квадратный метр для автоматического расчёта стоимости заказов.
        </p>
      </div>

      <form onSubmit={create} className="panel grid items-end gap-3.5 p-4 sm:grid-cols-12 sm:p-5">
        <label className="text-xs font-semibold text-muted-foreground sm:col-span-5">
          Название тарифа
          <input
            className="field mt-1.5"
            placeholder="Например, Деликатный"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
          />
        </label>
        <label className="text-xs font-semibold text-muted-foreground sm:col-span-4">
          Цена за м², ₸
          <input
            className="field mt-1.5"
            type="number"
            inputMode="numeric"
            min={0}
            step="1"
            placeholder="1500"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </label>
        <div className="sm:col-span-3">
          <button className="btn btn-primary w-full py-2.5" disabled={busy}>
            <Plus className="h-4 w-4" />
            {busy ? "Создание…" : "Добавить"}
          </button>
        </div>
      </form>

      <div className="panel divide-y divide-border">
        {list.map((t) => (
          <div key={t.id} className="space-y-3 p-4 text-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`chip ${t.is_active ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80" : "bg-stone-100 text-stone-600 border border-stone-200/80"}`}>
                  {t.is_active ? "Активен" : "Отключён"}
                </span>
                <span className="font-bold tabular-nums text-foreground">{money(Number(t.price_per_m2))}/м²</span>
                <span className="text-xs text-muted-foreground">от {dateRu(t.created_at)}</span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
              <label className="text-xs font-semibold text-muted-foreground sm:col-span-5">
                Название
                <input
                  className="field mt-1"
                  defaultValue={t.name}
                  onChange={(e) => setEdit({ ...edit, [`n-${t.id}`]: e.target.value })}
                  maxLength={60}
                />
              </label>
              <label className="text-xs font-semibold text-muted-foreground sm:col-span-3">
                Цена, ₸/м²
                <input
                  className="field mt-1"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step="1"
                  defaultValue={String(t.price_per_m2)}
                  onChange={(e) => setEdit({ ...edit, [`p-${t.id}`]: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                <button type="button" className="btn btn-primary w-full" onClick={() => save(t)}>
                  <Save className="h-4 w-4" />
                  Сохранить
                </button>
                <button type="button" className="btn btn-outline w-full" onClick={() => toggle(t)}>
                  {t.is_active ? "Откл." : "Вкл."}
                </button>
              </div>
            </div>
          </div>
        ))}
        {list.length === 0 && (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Tag className="h-7 w-7 text-muted-foreground/60" />
            <p className="mt-2 text-sm text-muted-foreground">Тарифов пока нет</p>
          </div>
        )}
      </div>
    </div>
  );
}
