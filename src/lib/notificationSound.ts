export type NotificationSoundKind = "message" | "reminder" | "default";

/**
 * Play a lightweight WebAudio notification chime without external audio assets.
 * Silently no-ops on SSR or when browser autoplay policy blocks audio.
 */
export function playNotificationSound(kind: NotificationSoundKind = "default"): void {
  if (typeof window === "undefined") return;
  try {
    const audioWindow = window as Window & {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctx = audioWindow.AudioContext || audioWindow.webkitAudioContext;
    if (!Ctx) return;

    const ctx = new Ctx();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const playTone = (startAt: number, fromFreq: number, toFreq: number, duration: number, peak = 0.16) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(fromFreq, startAt);
      osc.frequency.exponentialRampToValueAtTime(toFreq, startAt + duration * 0.6);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.02);
    };

    if (kind === "message") {
      playTone(now, 660, 880, 0.22, 0.15);
      playTone(now + 0.14, 880, 1046, 0.24, 0.13);
    } else if (kind === "reminder") {
      playTone(now, 784, 988, 0.28, 0.18);
      playTone(now + 0.2, 784, 1175, 0.34, 0.16);
    } else {
      playTone(now, 880, 660, 0.38, 0.18);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    /* ignore audio errors */
  }
}
