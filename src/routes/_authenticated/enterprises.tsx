import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Building2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGuard } from "@/components/RoleGuard";
import { useEnterprise } from "@/hooks/useEnterprise";
import { createEnterpriseWithOwner } from "@/lib/enterprises.functions";
import { demoCreateEnterpriseWithOwner } from "@/integrations/supabase/localDemoClient";
import { BRAND_NAME } from "@/lib/brand";
import { dateRu } from "@/lib/orders";

const IS_LOCAL_DEMO = import.meta.env["VITE_LOCAL_DEMO"] === "true";

export const Route = createFileRoute("/_authenticated/enterprises")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Предприятия — ${BRAND_NAME}` },
      { name: "description", content: "Создание предприятий, доступы владельцев и контроль всех рабочих пространств." },
      { property: "og:title", content: `Предприятия — ${BRAND_NAME}` },
      { property: "og:description", content: "Супер‑админ создаёт предприятия и открывает любое из них." },
    ],
  }),
  component: () => (
    <RoleGuard allow="super_admin" enterpriseOptional>
      <EnterprisesPage />
    </RoleGuard>
  ),
});

function EnterprisesPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { activeEnterpriseId, setActiveEnterpriseId } = useEnterprise();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", ownerName: "", ownerEmail: "", ownerPassword: "" });

  const enterprises = useQuery({
    queryKey: ["enterprises"],
    queryFn: async () => {
      const { data, error } = await supabase.from("enterprises").select("*").order("created_at");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const owners = useQuery({
    queryKey: ["enterprise-owners"],
    queryFn: async () => {
      const [{ data: profiles }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email, enterprise_id"),
        supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
      ]);
      const adminIds = new Set((roles ?? []).map((row) => row.user_id));
      return (profiles ?? []).filter((profile) => adminIds.has(profile.id));
    },
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (IS_LOCAL_DEMO) {
        await demoCreateEnterpriseWithOwner(form);
      } else {
        await createEnterpriseWithOwner({ data: form });
      }
      toast.success("Предприятие и доступ владельца созданы");
      setForm({ name: "", ownerName: "", ownerEmail: "", ownerPassword: "" });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["enterprises"] }),
        qc.invalidateQueries({ queryKey: ["enterprise-owners"] }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось создать предприятие");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Предприятия</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Создавайте отдельные рабочие пространства и открывайте любое предприятие для контроля.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">Все предприятия</h2>
            <span className="chip bg-secondary text-secondary-foreground tabular-nums">
              {(enterprises.data ?? []).length}
            </span>
          </div>
          <div className="panel divide-y divide-border">
            {(enterprises.data ?? []).map((enterprise) => {
              const owner = (owners.data ?? []).find((profile) => profile.enterprise_id === enterprise.id);
              const isCurrent = activeEnterpriseId === enterprise.id;
              return (
                <div key={enterprise.id} className="flex flex-col gap-3.5 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                      <Building2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-bold text-foreground">{enterprise.name}</p>
                        {isCurrent && (
                          <span className="chip bg-accent text-accent-foreground">Активно</span>
                        )}
                      </div>
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        Владелец: {owner ? `${owner.full_name} · ${owner.email}` : "не назначен"} · создано {dateRu(enterprise.created_at)}
                      </p>
                    </div>
                  </div>
                  <button
                    className={`btn w-full sm:w-auto ${isCurrent ? "btn-outline" : "btn-primary"}`}
                    onClick={() => {
                      setActiveEnterpriseId(enterprise.id);
                      qc.clear();
                      void navigate({ to: "/dashboard" });
                    }}
                  >
                    {isCurrent ? "Перейти" : "Открыть"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
            {!enterprises.isLoading && enterprises.data?.length === 0 && (
              <p className="p-6 text-center text-sm text-muted-foreground">Предприятий пока нет</p>
            )}
          </div>
        </section>

        <section className="space-y-3 lg:col-span-5">
          <h2 className="text-lg font-bold text-foreground">Новое предприятие и владелец</h2>
          <form onSubmit={submit} className="panel space-y-4 p-5">
            <label className="block text-xs font-semibold text-muted-foreground">
              Название предприятия
              <input
                className="field mt-1.5"
                placeholder="Например, WASH МАСТЕР — Север"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                maxLength={120}
              />
            </label>
            <label className="block text-xs font-semibold text-muted-foreground">
              Имя владельца
              <input
                className="field mt-1.5"
                placeholder="Имя и фамилия"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                required
                maxLength={100}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-muted-foreground">
                Email владельца
                <input
                  className="field mt-1.5"
                  type="email"
                  placeholder="owner@washmaster.local"
                  value={form.ownerEmail}
                  onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                  required
                />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">
                Пароль владельца
                <input
                  className="field mt-1.5"
                  type="text"
                  placeholder="Мин. 6 символов"
                  value={form.ownerPassword}
                  onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                  required
                  minLength={6}
                  maxLength={72}
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Передайте владельцу его email и пароль. Минимальная длина пароля — 6 символов.
            </p>
            <button className="btn btn-primary w-full py-2.5" disabled={busy}>
              <Plus className="h-4 w-4" />
              {busy ? "Создание…" : "Создать предприятие и доступ"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
