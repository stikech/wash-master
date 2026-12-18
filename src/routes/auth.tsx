import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Droplets,
  PackageCheck,
  Truck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, ROLE_HOME, ROLE_LABEL } from "@/hooks/useAuth";
import { claimAdmin } from "@/lib/staff.functions";
import { DEMO_ACCOUNTS } from "@/integrations/supabase/localDemoClient";
import { BRAND_NAME } from "@/lib/brand";
import { BrandMark } from "@/components/BrandMark";
import { InstallAppButton } from "@/components/InstallAppButton";

const IS_LOCAL_DEMO = import.meta.env["VITE_LOCAL_DEMO"] === "true";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Вход для сотрудников — ${BRAND_NAME}` },
      { name: "description", content: `Вход в рабочую систему прачечной ковров «${BRAND_NAME}».` },
      { property: "og:title", content: `Вход для сотрудников — ${BRAND_NAME}` },
      { property: "og:description", content: "Рабочий вход: администратор, водитель, стирщик, упаковщик." },
    ],
  }),
  component: AuthPage,
});

const ROLE_ICON_MAP = {
  super_admin: Building2,
  admin: BarChart3,
  driver: Truck,
  washer: Droplets,
  packer: PackageCheck,
} as const;

function AuthPage() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "admin">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && role) navigate({ to: ROLE_HOME[role], replace: true });
  }, [loading, user, role, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw new Error("Неверный email или пароль");
      } else {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
        });
        if (err) throw new Error(err.message);
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) throw new Error("Подтвердите email и войдите заново");
        if (!IS_LOCAL_DEMO) {
          await claimAdmin();
        }
        window.location.href = "/dashboard";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background px-3.5 py-5 pb-safe pt-safe sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            На главную
          </Link>
          <InstallAppButton className="px-3 py-1.5 text-xs" label="Установить" />
        </div>

        <div className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:grid-cols-12">
          {/* Calm botanical brand panel */}
          <div className="hidden flex-col justify-between bg-primary p-8 text-primary-foreground md:col-span-5 md:flex">
            <div>
              <div className="inline-flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="4" width="16" height="16" rx="4" />
                    <path d="M8.5 9.5h7" />
                    <path d="M8.5 13h4.5" />
                    <circle cx="15.5" cy="14.5" r="1.25" fill="currentColor" stroke="none" />
                  </svg>
                </span>
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  {BRAND_NAME}
                </span>
              </div>

              <h2 className="mt-8 text-2xl font-bold leading-snug text-white">
                Единый ритм для всей команды прачечной
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                От заявки и забора ковров до замеров в цеху, упаковки и финального отчёта по выручке.
              </p>
            </div>

            <ul className="mt-8 space-y-2.5 text-xs text-white/85">
              <li className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 shrink-0 text-white/75" />
                Несколько предприятий в одном контуре
              </li>
              <li className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-white/75" />
                Рейсы забора и возврата по датам
              </li>
              <li className="flex items-center gap-2.5">
                <Droplets className="h-4 w-4 shrink-0 text-white/75" />
                Учёт замеров и доп. услуг по каждому ковру
              </li>
              <li className="flex items-center gap-2.5">
                <PackageCheck className="h-4 w-4 shrink-0 text-white/75" />
                Сверка размеров и контроль расхождений
              </li>
            </ul>
          </div>

          {/* Auth form column */}
          <div className="p-5 sm:p-8 md:col-span-7">
            <div className="mb-6 md:hidden">
              <BrandMark />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  {mode === "login" ? "Вход в систему" : "Регистрация администратора"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mode === "login"
                    ? "Введите данные вашей учётной записи"
                    : "Первичная настройка владельца предприятия"}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 rounded-xl bg-secondary p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-2 transition-colors ${
                  mode === "login"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Вход
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("admin");
                  setError(null);
                }}
                className={`rounded-lg py-2 transition-colors ${
                  mode === "admin"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Первый запуск
              </button>
            </div>

            <form onSubmit={submit} className="mt-5 space-y-4">
              {mode === "admin" && (
                <label className="block text-sm font-medium text-foreground">
                  Имя
                  <input
                    className="field mt-1.5"
                    placeholder="Как к вам обращаться"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    maxLength={100}
                  />
                </label>
              )}
              <label className="block text-sm font-medium text-foreground">
                Email
                <input
                  type="email"
                  className="field mt-1.5"
                  placeholder="name@washmaster.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label className="block text-sm font-medium text-foreground">
                Пароль
                <input
                  type="password"
                  className="field mt-1.5"
                  placeholder="Минимум 6 символов"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </label>

              {error && (
                <p className="rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">
                  {error}
                </p>
              )}
              {!loading && user && !role && (
                <p className="rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">
                  Учётной записи не назначена роль. Обратитесь к администратору.
                </p>
              )}

              <button type="submit" disabled={busy} className="btn btn-primary w-full py-2.5">
                {busy ? "Подождите…" : mode === "login" ? "Войти" : "Создать администратора"}
              </button>
            </form>

            {IS_LOCAL_DEMO && (
              <div className="mt-6 border-t border-border pt-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Локальные тестовые аккаунты
                  </p>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    пароль: 123456
                  </span>
                </div>
                <div className="mt-3 grid gap-2">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const Icon = ROLE_ICON_MAP[acc.role as keyof typeof ROLE_ICON_MAP] ?? Building2;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setError(null);
                          setBusy(true);
                          try {
                            const { error: err } = await supabase.auth.signInWithPassword({
                              email: acc.email,
                              password: acc.password,
                            });
                            if (err) throw new Error(err.message);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Ошибка");
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="group flex items-center gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-left transition-colors hover:border-primary/35 hover:bg-accent/50 disabled:opacity-50"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-2xs">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-3">
                          <span className="truncate text-xs font-semibold text-foreground">
                            {ROLE_LABEL[acc.role as keyof typeof ROLE_LABEL] ?? acc.role}
                          </span>
                          <span className="truncate font-mono text-[11px] text-muted-foreground">
                            {acc.email}
                          </span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
