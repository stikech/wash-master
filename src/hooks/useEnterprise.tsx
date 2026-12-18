import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { AppRole } from "@/hooks/useAuth";

export type Enterprise = Database["public"]["Tables"]["enterprises"]["Row"];

const STORAGE_KEY = "clean-control-active-enterprise";

type EnterpriseValue = {
  enterprises: Enterprise[];
  activeEnterpriseId: string | null;
  activeEnterprise: Enterprise | null;
  loading: boolean;
  setActiveEnterpriseId: (id: string) => void;
};

const EnterpriseContext = createContext<EnterpriseValue | null>(null);

export function EnterpriseProvider({
  role,
  homeEnterpriseId,
  children,
}: {
  role: AppRole;
  homeEnterpriseId: string | null;
  children: ReactNode;
}) {
  const [enterprises, setEnterprises] = useState<Enterprise[]>([]);
  const [activeId, setActiveId] = useState<string | null>(homeEnterpriseId);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      const { data } = await supabase.from("enterprises").select("*").order("created_at");
      if (!active) return;
      const list = (data ?? []) as Enterprise[];
      setEnterprises(list);

      if (role !== "super_admin") {
        setActiveId(homeEnterpriseId);
      } else {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        const next = saved && list.some((item) => item.id === saved) ? saved : (list[0]?.id ?? null);
        setActiveId(next);
        if (next) window.localStorage.setItem(STORAGE_KEY, next);
      }
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [role, homeEnterpriseId]);

  const setActiveEnterpriseId = useCallback((id: string) => {
    setActiveId(id);
    window.localStorage.setItem(STORAGE_KEY, id);
  }, []);

  const value = useMemo<EnterpriseValue>(() => ({
    enterprises,
    activeEnterpriseId: activeId,
    activeEnterprise: enterprises.find((item) => item.id === activeId) ?? null,
    loading,
    setActiveEnterpriseId,
  }), [enterprises, activeId, loading, setActiveEnterpriseId]);

  return <EnterpriseContext.Provider value={value}>{children}</EnterpriseContext.Provider>;
}

export function useEnterprise() {
  const value = useContext(EnterpriseContext);
  if (!value) throw new Error("useEnterprise должен использоваться внутри EnterpriseProvider");
  return value;
}
