import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(100),
  ownerEmail: z.string().trim().email().max(255),
  ownerPassword: z.string().min(6).max(72),
});

export const createEnterpriseWithOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("is_super_admin");
    if (!allowed) throw new Error("Доступ только для супер‑админа");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: enterprise, error: enterpriseError } = await supabaseAdmin
      .from("enterprises")
      .insert({ name: data.name, created_by: context.userId })
      .select("id")
      .single();
    if (enterpriseError || !enterprise) throw new Error(enterpriseError?.message ?? "Не удалось создать предприятие");

    const { data: created, error: userError } = await supabaseAdmin.auth.admin.createUser({
      email: data.ownerEmail,
      password: data.ownerPassword,
      email_confirm: true,
      user_metadata: { full_name: data.ownerName },
    });
    if (userError || !created.user) {
      await supabaseAdmin.from("enterprises").delete().eq("id", enterprise.id);
      throw new Error(userError?.message ?? "Не удалось создать владельца");
    }

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      id: created.user.id,
      full_name: data.ownerName,
      email: data.ownerEmail,
      enterprise_id: enterprise.id,
    });
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.user.id, role: "admin" });

    if (profileError || roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      await supabaseAdmin.from("enterprises").delete().eq("id", enterprise.id);
      throw new Error(profileError?.message ?? roleError?.message ?? "Не удалось выдать доступ владельцу");
    }

    return { id: enterprise.id, ownerId: created.user.id };
  });
