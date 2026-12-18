import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  PackageCheck,
  PlusCircle,
  Store,
  Tag,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL, type AppRole } from "@/hooks/useAuth";
import { useEnterprise } from "@/hooks/useEnterprise";
import { BrandMark } from "@/components/BrandMark";
import { InstallAppButton } from "@/components/InstallAppButton";

type NavItem = { to: string; label: string; icon: LucideIcon };

const ADMIN_NAV: NavItem[] = [
  { to: "/dashboard", label: "Дашборд", icon: LayoutDashboard },
  { to: "/new-order", label: "Новый заказ", icon: PlusCircle },
  { to: "/self-pickup", label: "Самовывоз", icon: Store },
  { to: "/orders", label: "Все заказы", icon: ClipboardList },
  { to: "/driver", label: "Рейсы", icon: Truck },
  { to: "/washer", label: "Ковры", icon: Droplets },
  { to: "/packer", label: "Упаковка", icon: PackageCheck },
  { to: "/tariffs", label: "Тарифы", icon: Tag },
];

const NAV: Record<AppRole, NavItem[]> = {
  super_admin: [{ to: "/enterprises", label: "Предприятия", icon: Building2 }, ...ADMIN_NAV],
  admin: ADMIN_NAV,
  driver: [
    { to: "/driver", label: "Мои рейсы", icon: Truck },
    { to: "/orders", label: "Все заказы", icon: ClipboardList },
  ],
  washer: [
    { to: "/washer", label: "Ковры в работе", icon: Droplets },
    { to: "/orders", label: "Все заказы", icon: ClipboardList },
  ],
  packer: [
    { to: "/packer", label: "Упаковка", icon: PackageCheck },
    { to: "/orders", label: "Все заказы", icon: ClipboardList },
  ],
};

const MOBILE_TABS: Record<AppRole, NavItem[]> = {
  super_admin: [
    { to: "/enterprises", label: "Филиалы", icon: Building2 },
    { to: "/dashboard", label: "Дашборд", icon: LayoutDashboard },
    { to: "/orders", label: "Заказы", icon: ClipboardList },
    { to: "/new-order", label: "Новый", icon: PlusCircle },
  ],
  admin: [
    { to: "/dashboard", label: "Дашборд", icon: LayoutDashboard },
    { to: "/orders", label: "Заказы", icon: ClipboardList },
    { to: "/new-order", label: "Новый", icon: PlusCircle },
    { to: "/driver", label: "Рейсы", icon: Truck },
  ],
  driver: [
    { to: "/driver", label: "Рейсы", icon: Truck },
    { to: "/orders", label: "Заказы", icon: ClipboardList },
  ],
  washer: [
    { to: "/washer", label: "Стирка", icon: Droplets },
    { to: "/orders", label: "Заказы", icon: ClipboardList },
  ],
  packer: [
    { to: "/packer", label: "Упаковка", icon: PackageCheck },
    { to: "/orders", label: "Заказы", icon: ClipboardList },
  ],
};

function initialsOf(name: string) {
  const cleaned = name.replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return "U";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

export function AppShell({
  role,
  name,
  children,
}: {
  role: AppRole;
  name: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { enterprises, activeEnterpriseId, activeEnterprise, setActiveEnterpriseId } = useEnterprise();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = NAV[role];
  const mobileTabs = MOBILE_TABS[role];
  const isMoreActive = !mobileTabs.some((t) => t.to === pathname) && navItems.some((t) => t.to === pathname);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Link
          to={role === "super_admin" ? "/enterprises" : "/"}
          onClick={() => setMobileOpen(false)}
          className="transition-opacity hover:opacity-85"
        >
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="btn btn-ghost p-2 lg:hidden"
          aria-label="Закрыть меню"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pb-4">
        {role === "super_admin" && enterprises.length > 0 ? (
          <div className="rounded-xl border border-border bg-background/70 p-2.5">
            <label className="block text-[11px] font-semibold text-muted-foreground">
              Активное предприятие
              <select
                className="field mt-1.5 bg-card py-1.5 text-xs font-medium"
                value={activeEnterpriseId ?? ""}
                onChange={(event) => {
                  setActiveEnterpriseId(event.target.value);
                  qc.clear();
                }}
              >
                {enterprises.map((enterprise) => (
                  <option key={enterprise.id} value={enterprise.id}>
                    {enterprise.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : activeEnterprise ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-background/70 px-3 py-2.5">
            <Building2 className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-muted-foreground">Предприятие</p>
              <p className="text-xs font-semibold leading-snug text-foreground">{activeEnterprise.name}</p>
            </div>
          </div>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-accent font-semibold text-accent-foreground"
                  : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
              }`}
            >
              <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-foreground">
            {initialsOf(name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{ROLE_LABEL[role]}</p>
          </div>
        </div>
        <InstallAppButton className="mt-3 w-full justify-center py-2 text-xs" />
        <button
          type="button"
          className="btn btn-outline mt-2 w-full justify-center py-2 text-xs"
          onClick={handleSignOut}
        >
          <LogOut className="h-3.5 w-3.5" />
          Выйти
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop persistent left sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[296px] max-w-[86vw] border-r border-sidebar-border bg-sidebar pb-safe pt-safe shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-sidebar/95 px-4 py-2.5 pt-safe backdrop-blur-md lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link to={role === "super_admin" ? "/enterprises" : "/"} className="shrink-0">
              <BrandMark compact />
            </Link>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold leading-tight text-foreground">
                {activeEnterprise ? activeEnterprise.name : "WASH МАСТЕР"}
              </p>
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                {ROLE_LABEL[role]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="btn btn-outline h-10 w-10 shrink-0 p-0"
            aria-label="Открыть меню"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-5 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-6 lg:px-10 lg:py-8 lg:pb-8">
          {children}
        </main>

        {/* Mobile bottom navigation bar */}
        <nav
          aria-label="Мобильная навигация"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-sidebar/95 pb-safe backdrop-blur-md lg:hidden"
        >
          <div
            className="mx-auto grid max-w-lg items-stretch"
            style={{ gridTemplateColumns: `repeat(${mobileTabs.length + 1}, minmax(0, 1fr))` }}
          >
            {mobileTabs.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition-colors ${
                    active ? "text-primary" : "text-muted-foreground active:text-foreground"
                  }`}
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      active ? "bg-accent text-primary" : ""
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition-colors ${
                mobileOpen || isMoreActive ? "text-primary" : "text-muted-foreground active:text-foreground"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  mobileOpen || isMoreActive ? "bg-accent text-primary" : ""
                }`}
              >
                <MoreHorizontal className="h-[18px] w-[18px]" />
              </span>
              <span className="max-w-full truncate px-1">Меню</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
