import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { BRAND_NAME } from "@/lib/brand";
import { registerServiceWorker } from "@/hooks/usePwaInstall";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="panel max-w-md p-8 text-center">
        <p className="font-mono text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">Страница не найдена</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Запрошенный раздел не существует или был перемещён.
        </p>
        <div className="mt-6">
          <Link to="/" className="btn btn-primary">
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="panel max-w-md p-8 text-center">
        <h1 className="text-xl font-bold text-foreground">Не удалось загрузить страницу</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Произошла ошибка. Попробуйте обновить экран или вернуться на главную.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn btn-primary"
          >
            Повторить
          </button>
          <a href="/" className="btn btn-outline">
            На главную
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#1d5c4a" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: BRAND_NAME },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: `${BRAND_NAME} — управление прачечной ковров` },
      {
        name: "twitter:description",
        content: `Рабочая система прачечной ковров «${BRAND_NAME}»: приёмка заказов, учёт ковров, работа мастеров и финансовый дашборд.`,
      },
    ],
    links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    registerServiceWorker();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
