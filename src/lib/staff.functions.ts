import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  canAssignRole,
  canDeleteStaffMember,
  canManageEnterprise,
  type StaffRole,
} from "@/lib/enterprise-access";

const schema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(72),
  fullName: z.string().trim().min(2).max(100),
  role: z.enum(["super_admin", "admin", "driver", "washer", "packer"]),
  enterpriseId: z.string().uuid(),
});

async function callerAccess(context: { userId: string; supabase: any }) {
  const [{ data: isAdmin }, { data: isSuperAdmin }, { data: profile }] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("is_super_admin"),
    context.supabase.from("profiles").select("enterprise_id").eq("id", context.userId).maybeSingle(),
  ]);
  if (!isAdmin && !isSuperAdmin) throw new Error("Недостаточно прав");
  return { isSuperAdmin: Boolean(isSuperAdmin), enterpriseId: profile?.enterprise_id as string | null };
}

export const createStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }) => {
    const access = await callerAccess(context);
    const callerRole: StaffRole = access.isSuperAdmin ? "super_admin" : "admin";
    if (!canAssignRole({ callerRole, targetRole: data.role })) {
      throw new Error("Только супер‑админ может назначать роль супер‑админа");
    }
    const enterpriseId = access.isSuperAdmin ? data.enterpriseId : access.enterpriseId;
    if (!canManageEnterprise({
      isSuperAdmin: access.isSuperAdmin,
      callerEnterpriseId: access.enterpriseId,
      targetEnterpriseId: enterpriseId,
    }) || enterpriseId !== data.enterpriseId) {
      throw new Error("Нельзя создать сотрудника в другом предприятии");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Не удалось создать пользователя");

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      id: created.user.id,
      full_name: data.fullName,
      email: data.email,
      enterprise_id: enterpriseId,
    });
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.user.id, role: data.role });
    if (profileError || roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error(profileError?.message ?? roleError?.message ?? "Не удалось назначить доступ");
    }

    return { id: created.user.id };
  });

export const deleteStaffAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const access = await callerAccess(context);
    if (data.userId === context.userId) throw new Error("Нельзя удалить себя");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: roles }, { data: targetProfile }] = await Promise.all([
      supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId),
      supabaseAdmin.from("profiles").select("enterprise_id").eq("id", data.userId).maybeSingle(),
    ]);
    const roleList = (roles ?? []).map((row) => row.role as StaffRole);
    const targetRole: StaffRole | null = roleList.includes("super_admin")
      ? "super_admin"
      : (roleList[0] ?? null);
    const callerRole: StaffRole = access.isSuperAdmin ? "super_admin" : "admin";

    if (!access.isSuperAdmin && targetRole === "super_admin") {
      throw new Error("Супер‑админа удалить нельзя");
    }
    if (
      !canManageEnterprise({
        isSuperAdmin: access.isSuperAdmin,
        callerEnterpriseId: access.enterpriseId,
        targetEnterpriseId: targetProfile?.enterprise_id ?? null,
      })
    ) {
      throw new Error("Нельзя удалить сотрудника другого предприятия");
    }
    if (
      !canDeleteStaffMember({
        callerRole,
        callerUserId: context.userId,
        callerEnterpriseId: access.enterpriseId,
        targetRole,
        targetUserId: data.userId,
        targetEnterpriseId: targetProfile?.enterprise_id ?? null,
      })
    ) {
      throw new Error("Недостаточно прав для удаления этого сотрудника");
    }

    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("profiles").delete().eq("id", data.userId);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const claimAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true });
    if ((count ?? 0) > 0) throw new Error("Администратор уже назначен");

    const { data: enterprise, error: enterpriseError } = await supabaseAdmin
      .from("enterprises")
      .insert({ name: "WASH МАСТЕР", created_by: context.userId })
      .select("id")
      .single();
    if (enterpriseError || !enterprise) throw new Error(enterpriseError?.message ?? "Не удалось создать предприятие");

    await supabaseAdmin.from("profiles").update({ enterprise_id: enterprise.id }).eq("id", context.userId);
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: context.userId, role: "admin" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
