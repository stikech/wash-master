import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Droplets,
  PackageCheck,
  Truck,
} from "lucide-react";
import { useAuth, ROLE_HOME } from "@/hooks/useAuth";
import { BRAND_NAME } from "@/lib/brand";
import { BrandMark } from "@/components/BrandMark";
import { InstallAppButton } from "@/components/InstallAppButton";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `${BRAND_NAME} — управление прачечной ковров` },
      {
        name: "description",
        content: `Рабочая система прачечной ковров «${BRAND_NAME}»: приёмка заказов, учёт ковров, работа мастеров и финансовый дашборд.`,
      },
      { property: "og:title", content: `${BRAND_NAME} — управление прачечной ковров` },
      {
        property: "og:description",
        content: `Рабочая система прачечной ковров «${BRAND_NAME}»: приёмка заказов, учёт ковров, работа мастеров и финансовый дашборд.`,
      },
    ],
  }),
  component: Index,
});

const ROLES = [
  {
    icon: Building2,
    title: "Супер‑админ",
    desc: "Создаёт предприятия и доступы владельцев, открывает любое рабочее пространство для контроля.",
  },
  {
    icon: BarChart3,
    title: "Владелец",
    desc: "Управляет сотрудниками, тарифами и заказами предприятия, следит за выручкой и подтверждает выполнение.",
  },
  {
    icon: Truck,
    title: "Водитель",
    desc: "Забирает и возвращает ковры клиентам, фиксирует количество, доп. объекты и способ оплаты.",
  },
  {
    icon: Droplets,
    title: "Стирщик",
    desc: "Работает с каждым ковром отдельно, вводит фактические замеры и дополнительные услуги.",
  },
  {
    icon: PackageCheck,
    title: "Упаковщик",
    desc: "Сверяет замеры и цены, фиксирует расхождения и подтверждает готовность заказа к выдаче.",
  },
];

function Index() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user && role) navigate({ to: ROLE_HOME[role], replace: true });
  }, [loading, user, role, navigate]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="px-3.5 pt-4 pt-safe sm:px-6 sm:pt-5">
        <div className="panel mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5">
          <BrandMark />
          <Link to="/auth" className="btn btn-primary shrink-0 px-4">
            Войти
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-9 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <span className="chip bg-accent text-accent-foreground">
            Внутренняя платформа прачечной
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-[1.12] tracking-tight text-foreground sm:mt-5 sm:text-5xl">
            Спокойный порядок на каждом этапе чистки ковров
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:mt-5 sm:text-lg">
            Учёт заказов, контроль забора, чистки, упаковки и доставки, прозрачные тарифы и выручка —
            отдельные предприятия и понятный интерфейс для каждой роли.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8">
            <Link to="/auth" className="btn btn-primary w-full px-6 py-3 text-sm sm:w-auto">
              Войти в рабочую систему
              <ArrowRight className="h-4 w-4" />
            </Link>
            <InstallAppButton className="w-full px-5 py-3 text-sm sm:w-auto" />
          </div>
        </div>

        <section className="mt-10 sm:mt-14">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Роли в системе
          </p>
          <div className="mt-3.5 grid gap-3 sm:mt-4 sm:grid-cols-2 sm:gap-4 lg:grid-cols-6">
            {ROLES.map((item, idx) => {
              const Icon = item.icon;
              const spanClass = idx < 2 ? "lg:col-span-3" : "lg:col-span-2";
              return (
                <div key={item.title} className={`panel p-5 sm:p-6 ${spanClass}`}>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-foreground">{item.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="py-8 text-center text-xs text-muted-foreground">
        {BRAND_NAME} · внутренняя рабочая система
      </footer>
    </div>
  );
}
