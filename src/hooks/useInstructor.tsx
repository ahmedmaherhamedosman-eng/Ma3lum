import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Module-level cache shared by every mount (Header, MobileBottomNav, ...).
const instructorCache = new Map<string, Promise<boolean>>();
let lastInstructor: { uid: string; isInstructor: boolean } | null = null;

function checkInstructorAccess(uid: string): Promise<boolean> {
  let pending = instructorCache.get(uid);
  if (!pending) {
    pending = fetchInstructorAccess(uid).then((allowed) => {
      lastInstructor = { uid, isInstructor: allowed };
      return allowed;
    });
    instructorCache.set(uid, pending);
  }
  return pending;
}

async function fetchInstructorAccess(uid: string): Promise<boolean> {
  const [roleRes, appRes] = await Promise.all([
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .eq("role", "instructor")
      .maybeSingle(),
    supabase
      .from("teacher_applications")
      .select("id")
      .eq("instructor_user_id", uid)
      .eq("status", "accepted")
      .limit(1)
      .maybeSingle(),
  ]);
  return Boolean(roleRes.data || appRes.data);
}

export function useInstructor() {
  const [isInstructor, setIsInstructor] = useState(
    () => lastInstructor?.isInstructor ?? false,
  );
  const [isLoading, setIsLoading] = useState(() => !lastInstructor);
  const [userId, setUserId] = useState<string | null>(
    () => lastInstructor?.uid ?? null,
  );

  useEffect(() => {
    let active = true;

    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (!session) {
        setIsInstructor(false);
        setIsLoading(false);
        return;
      }
      setUserId(session.user.id);
      const allowed = await checkInstructorAccess(session.user.id);
      if (active) {
        setIsInstructor(allowed);
        setIsLoading(false);
      }
    };
    void check();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) instructorCache.clear();
      if (!session) {
        setIsInstructor(false);
        setUserId(null);
        setIsLoading(false);
      } else {
        setUserId(session.user.id);
        void checkInstructorAccess(session.user.id).then((allowed) => {
          if (active) {
            setIsInstructor(allowed);
            setIsLoading(false);
          }
        });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return { isInstructor, isLoading, userId };
}
