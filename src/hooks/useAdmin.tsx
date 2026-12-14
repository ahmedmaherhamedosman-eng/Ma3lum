import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Module-level cache so Header / MobileBottomNav / admin layout mounting
// together share one user_roles query per user instead of one each.
const adminCache = new Map<string, Promise<boolean>>();
let lastAdmin: { uid: string; isAdmin: boolean } | null = null;

function checkAdmin(uid: string): Promise<boolean> {
  let pending = adminCache.get(uid);
  if (!pending) {
    pending = Promise.resolve(
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", uid)
        .eq("role", "admin")
        .maybeSingle()
        .then(({ data }) => {
          const isAdmin = !!data;
          lastAdmin = { uid, isAdmin };
          return isAdmin;
        }),
    );
    adminCache.set(uid, pending);
  }
  return pending;
}

export function useAdmin() {
  const [isAdmin, setIsAdmin] = useState(() => lastAdmin?.isAdmin ?? false);
  const [isLoading, setIsLoading] = useState(() => !lastAdmin);
  const [userId, setUserId] = useState<string | null>(() => lastAdmin?.uid ?? null);

  useEffect(() => {
    let active = true;
    const apply = async (uid: string | null) => {
      if (!active) return;
      setUserId(uid);
      if (!uid) {
        setIsAdmin(false);
        setIsLoading(false);
        return;
      }
      const result = await checkAdmin(uid);
      if (active) {
        setIsAdmin(result);
        setIsLoading(false);
      }
    };

    void supabase.auth.getSession().then(({ data: { session } }) => {
      void apply(session?.user.id ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) adminCache.clear();
      void apply(session?.user.id ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return { isAdmin, isLoading, userId };
}
