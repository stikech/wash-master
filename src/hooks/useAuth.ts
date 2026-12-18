import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "super_admin" | "admin" | "driver" | "washer" | "packer";

export const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: "Супер‑админ",
  admin: "Владелец / администратор",
  driver: "Водитель",
  washer: "Стирщик",
  packer: "Упаковщик",
};

export const ROLE_HOME: Record<AppRole, string> = {
  super_admin: "/enterprises",
  admin: "/dashboard",
  driver: "/driver",
  washer: "/washer",
  packer: "/packer",
};

const KNOWN_ROLES: AppRole[] = ["super_admin", "admin", "driver", "washer", "packer"];

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [name, setName] = useState<string>("");
  const [enterpriseId, setEnterpriseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load(u: User | null) {
      if (!active) return;
      setUser(u);
      if (!u) {
        setRole(null);
        setName("");
        setEnterpriseId(null);
        setLoading(false);
        return;
      }
      const [{ data: roles }, { data: profile }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", u.id),
        supabase.from("profiles").select("full_name, enterprise_id").eq("id", u.id).maybeSingle(),
      ]);
      if (!active) return;
      const roleRows = (roles ?? []).map((row) => row.role as AppRole).filter((item) => KNOWN_ROLES.includes(item));
      const raw = roleRows.includes("super_admin") ? "super_admin" : roleRows[0];
      setRole(raw ?? null);
      setName(profile?.full_name ?? u.email ?? "");
      setEnterpriseId(profile?.enterprise_id ?? null);
      setLoading(false);
    }

    void supabase.auth.getSession().then(({ data }) => load(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
      setLoading(true);
      void load(session?.user ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, role, name, enterpriseId, loading };
}
