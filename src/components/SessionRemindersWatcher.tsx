import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { playNotificationSound } from "@/lib/notificationSound";

interface WatcherSession {
  id: string;
  title: string;
  session_time: string;
  scheduled_at: string;
  meeting_url: string;
}

export function SessionRemindersWatcher() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;

    const checkReminders = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user || cancelled) return;

      const nowMs = Date.now();
      const fromIso = new Date(nowMs - 15 * 60 * 1000).toISOString();
      const toIso = new Date(nowMs + 70 * 60 * 1000).toISOString();

      // Fetch upcoming sessions visible to the user via RLS (as student or teacher)
      const { data: sessions } = await supabase
        .from("student_scheduled_sessions")
        .select("id, title, session_time, scheduled_at, meeting_url")
        .eq("status", "scheduled")
        .gte("scheduled_at", fromIso)
        .lte("scheduled_at", toIso);

      if (!sessions || sessions.length === 0 || cancelled) return;

      for (const s of sessions as WatcherSession[]) {
        const startMs = new Date(s.scheduled_at).getTime();
        const diffMinutes = (startMs - nowMs) / 60000;

        // 1-hour before reminder (between 5 and 62 minutes before start)
        if (diffMinutes > 5 && diffMinutes <= 62) {
          const key1h = `ma3lum_reminded_1h_${s.id}`;
          if (!localStorage.getItem(key1h)) {
            localStorage.setItem(key1h, "1");
            const mins = Math.round(diffMinutes);
            playNotificationSound("reminder");
            toast.info(`⏰ تذكير: حصتك "${s.title}" تبدأ خلال ${mins} دقيقة`, {
              description: `الموعد: الساعة ${s.session_time}`,
              action: {
                label: "دخول الحصة",
                onClick: () => window.open(s.meeting_url, "_blank", "noopener,noreferrer"),
              },
              duration: 12000,
            });
          }
        }

        // Start-time reminder (between -10 minutes and +5 minutes of start)
        if (diffMinutes >= -10 && diffMinutes <= 5) {
          const keyStart = `ma3lum_reminded_start_${s.id}`;
          if (!localStorage.getItem(keyStart)) {
            localStorage.setItem(keyStart, "1");
            playNotificationSound("reminder");
            toast.success(`🔴 حان الآن موعد حصتك "${s.title}"!`, {
              description: "اضغط للدخول إلى رابط الحصة المباشرة",
              action: {
                label: "دخول الآن",
                onClick: () => window.open(s.meeting_url, "_blank", "noopener,noreferrer"),
              },
              duration: 15000,
            });
          }
        }
      }
    };

    void checkReminders();
    const interval = window.setInterval(() => void checkReminders(), 60000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  return null;
}
