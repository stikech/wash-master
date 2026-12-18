import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAuth, ROLE_HOME, type AppRole } from "@/hooks/useAuth";
import { EnterpriseProvider, useEnterprise } from "@/hooks/useEnterprise";

export function RoleGuard({
  allow,
  children,
  enterpriseOptional = false,
}: {
  allow: AppRole | AppRole[];
  children: ReactNode;
  enterpriseOptional?: boolean;
}) {
  const { role, name, enterpriseId, loading } = useAuth();
  const allowed = Array.isArray(allow) ? allow : [allow];

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
          Загрузка…
        </div>
      </div>
    );
  }

  if (!role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="panel max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">Нет назначенной роли</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Учётной записи не назначена роль. Обратитесь к администратору.
          </p>
        </div>
      </div>
    );
  }

  const superAdminOnly = allowed.includes("super_admin");
  const denied = superAdminOnly
    ? role !== "super_admin"
    : role !== "admin" && role !== "super_admin" && !allowed.includes(role);

  if (denied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="panel max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">Раздел недоступен</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            У вашей роли нет доступа к этой странице.
          </p>
          <Link to={ROLE_HOME[role]} className="btn btn-primary mt-5">
            В мой раздел
          </Link>
        </div>
      </div>
    );
  }

  return (
    <EnterpriseProvider role={role} homeEnterpriseId={enterpriseId}>
      <GuardedShell role={role} name={name} enterpriseOptional={enterpriseOptional}>
        {children}
      </GuardedShell>
    </EnterpriseProvider>
  );
}

function GuardedShell({
  role,
  name,
  enterpriseOptional,
  children,
}: {
  role: AppRole;
  name: string;
  enterpriseOptional: boolean;
  children: ReactNode;
}) {
  const { activeEnterpriseId, loading } = useEnterprise();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
          Загрузка предприятия…
        </div>
      </div>
    );
  }

  if (!enterpriseOptional && !activeEnterpriseId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="panel max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">Предприятие не выбрано</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {role === "super_admin"
              ? "Выберите предприятие в разделе управления."
              : "Обратитесь к владельцу предприятия."}
          </p>
          {role === "super_admin" && (
            <Link to="/enterprises" className="btn btn-primary mt-5">
              К предприятиям
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <AppShell role={role} name={name}>
      {children}
    </AppShell>
  );
}
