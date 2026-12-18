import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getLessonVideoPath } from "@/lib/lessonVideos";
import { getVideoEmbedInfo } from "@/lib/mediaLinks";
import { thumbUrl } from "@/lib/blog";
import { extractFunctionErrorMessage } from "@/lib/supabaseFunctionError";

type PlayerMode = "lesson" | "course_preview" | "direct";

type PlaybackPayload =
  | { kind: "empty" }
  | { kind: "native"; src: string }
  | { kind: "embed"; provider: "youtube" | "gdrive" | "vimeo"; embedUrl: string };

export interface Ma3lumVideoPlayerProps {
  mode: PlayerMode;
  lessonId?: string;
  courseId?: string;
  /** Only used in admin direct preview mode */
  directUrl?: string | null;
  title?: string;
  lessonNumber?: number;
  poster?: string | null;
  resumeSeconds?: number;
  completed?: boolean;
  studentLabel?: string | null;
  onProgressSeconds?: (seconds: number) => void;
  onEnded?: () => void;
  className?: string;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}


// The deployed lesson-video-access function may return a wider shape than
// the repo version ({video_url}, {url}, {embed_url}, or a lessons list).
// Normalize every known shape; unknown shapes become an error state instead
// of a black player with no controls.
function normalizePlaybackPayload(
  data: Record<string, unknown> | null,
  lessonId?: string
): PlaybackPayload {
  if (!data) return { kind: "empty" };
  if (typeof data.error === "string" && data.error) throw new Error(data.error);
  const kind = data.kind as string | undefined;
  if (kind === "empty") return { kind: "empty" };
  if (kind === "native" && typeof data.src === "string") return { kind: "native", src: data.src };
  if (kind === "embed" && typeof data.embedUrl === "string") {
    return {
      kind: "embed",
      provider: (data.provider as "youtube" | "gdrive" | "vimeo") || "gdrive",
      embedUrl: data.embedUrl,
    };
  }
  let row: Record<string, unknown> = data;
  const list = (data.lessons || data.data || data.items) as unknown;
  if (Array.isArray(list)) {
    const found = list.find(
      (x) => x && typeof x === "object" && (x as Record<string, unknown>).id === lessonId
    ) as Record<string, unknown> | undefined;
    if (!found) return { kind: "empty" };
    row = found;
  }
  const url = [row.video_url, row.url, row.src, row.embed_url, row.embedUrl].find(
    (v): v is string => typeof v === "string" && v.length > 0
  );
  if (!url) return { kind: "empty" };
  const embed = getVideoEmbedInfo(url);
  if (embed) return { kind: "embed", provider: embed.provider, embedUrl: embed.embedUrl };
  return { kind: "native", src: url };
}

export function Ma3lumVideoPlayer({
  mode,
  lessonId,
  courseId,
  directUrl,
  title = "فيديو الدرس",
  lessonNumber,
  poster,
  resumeSeconds = 0,
  completed = false,
  studentLabel,
  onProgressSeconds,
  onEnded,
  className = "",
}: Ma3lumVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastReportedRef = useRef<number>(0);
  const hideControlsTimerRef = useRef<number | null>(null);

  const [payload, setPayload] = useState<PlaybackPayload | null>(null);
  // Facade: the embed iframe (Drive/YouTube/Vimeo) only mounts after the
  // student taps play, so page load pays for a poster image, not a player.
  const [embedActivated, setEmbedActivated] = useState(false);
  const lastTimeUiRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Native player controls state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const [watermarkPos, setWatermarkPos] = useState(0);

  // Dynamic watermark: moves around the video area every 8 seconds so a
  // screen recording carries the student's identity in changing places.
  useEffect(() => {
    if (!studentLabel) return;
    const t = window.setInterval(() => setWatermarkPos((p) => (p + 1) % 6), 8000);
    return () => window.clearInterval(t);
  }, [studentLabel]);

  // If the embed iframe never loads (bad Drive link / network), surface a
  // retry instead of a silent black box.
  useEffect(() => {
    if (!embedActivated || embedLoaded) return;
    const t = window.setTimeout(() => {
      setErrorMsg("تعذر تحميل الفيديو، تأكد من اتصالك ثم اضغط إعادة المحاولة.");
    }, 30000);
    return () => window.clearTimeout(t);
  }, [embedActivated, embedLoaded]);

  const resolvePlayback = useCallback(async () => {
    setLoading(true);
    setEmbedActivated(false);
    setEmbedLoaded(false);
    setErrorMsg(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    try {
      if (mode === "direct") {
        if (!directUrl) {
          setPayload({ kind: "empty" });
          return;
        }
        const storagePath = getLessonVideoPath(directUrl);
        if (storagePath) {
          const { data, error } = await supabase.storage
            .from("lesson-videos")
            .createSignedUrl(storagePath, 60 * 60);
          if (error || !data?.signedUrl) {
            throw new Error(error?.message || "تعذر تجهيز معاينة الفيديو");
          }
          setPayload({ kind: "native", src: data.signedUrl });
          return;
        }
        const embed = getVideoEmbedInfo(directUrl);
        if (embed) {
          setPayload({ kind: "embed", provider: embed.provider, embedUrl: embed.embedUrl });
          return;
        }
        setPayload({ kind: "native", src: directUrl });
        return;
      }

      const { data, error } = await supabase.functions.invoke<Record<string, unknown>>(
        "lesson-video-access",
        {
          // Send both key styles: the deployed function accepts
          // lesson_id/course_id, the repo version mode/lessonId/courseId.
          body: { mode, lessonId, courseId, lesson_id: lessonId, course_id: courseId },
        }
      );

      if (error) {
        throw new Error(await extractFunctionErrorMessage(error, data, "تعذر التحقق من صلاحية مشاهدة الفيديو"));
      }
      setPayload(normalizePlaybackPayload(data, lessonId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "حدث خطأ أثناء تحميل الفيديو");
      setPayload(null);
    } finally {
      setLoading(false);
    }
  }, [mode, lessonId, courseId, directUrl]);

  useEffect(() => {
    void resolvePlayback();
  }, [resolvePlayback]);

  // Embedded players (Google Drive / YouTube / Vimeo iframes) never report
  // playback position or "ended" to the page, so progress used to never
  // save for Drive lessons. While the embed is active and the tab is
  // visible, accumulate watch time and report it periodically; the lesson
  // page persists it via update_lesson_progress. This is an approximation
  // (pausing inside the iframe is not observable), but it keeps
  // watched_seconds / last_watched_at / resume moving instead of frozen.
  const embedWatchedRef = useRef(0);
  const onProgressRef = useRef(onProgressSeconds);
  onProgressRef.current = onProgressSeconds;
  useEffect(() => {
    if (!embedActivated || payload?.kind !== "embed") return;
    embedWatchedRef.current = Math.max(embedWatchedRef.current, resumeSeconds || 0);
    let sinceReport = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      embedWatchedRef.current += 5;
      sinceReport += 5;
      if (sinceReport >= 15) {
        sinceReport = 0;
        onProgressRef.current?.(Math.floor(embedWatchedRef.current));
      }
    }, 5000);
    const flush = () => {
      if (embedWatchedRef.current >= 5) {
        onProgressRef.current?.(Math.floor(embedWatchedRef.current));
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedActivated, payload?.kind, lessonId]);

  const scheduleHideControls = useCallback(() => {
    if (hideControlsTimerRef.current) {
      window.clearTimeout(hideControlsTimerRef.current);
    }
    setControlsVisible(true);
    hideControlsTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      if (hideControlsTimerRef.current) window.clearTimeout(hideControlsTimerRef.current);
      setControlsVisible(true);
    } else {
      scheduleHideControls();
    }
    return () => {
      if (hideControlsTimerRef.current) window.clearTimeout(hideControlsTimerRef.current);
    };
  }, [isPlaying, scheduleHideControls]);

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        try {
          (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
        } catch {
          /* ignore */
        }
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const skipBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    const next = Math.max(0, Math.min(v.duration || duration || 0, v.currentTime + delta));
    v.currentTime = next;
    setCurrentTime(next);
    scheduleHideControls();
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => setErrorMsg("تعذر بدء تشغيل الفيديو، اضغط إعادة المحاولة."));
    } else {
      v.pause();
    }
    scheduleHideControls();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !isMuted;
    v.muted = next;
    setIsMuted(next);
  };

  const handleVolumeChange = (val: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = val;
    v.muted = val === 0;
    setVolume(val);
    setIsMuted(val === 0);
  };

  const handleSeek = (val: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = val;
    setCurrentTime(val);
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    if (videoRef.current) videoRef.current.playbackRate = next;
    setPlaybackRate(next);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        try {
          await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.("landscape");
        } catch {
          /* orientation lock optional */
        }
      } else if (v?.webkitEnterFullscreen) {
        v.webkitEnterFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection on restricted browsers
    }
    scheduleHideControls();
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      onMouseMove={() => {
        if (isPlaying) scheduleHideControls();
      }}
      onTouchStart={() => {
        if (isPlaying) scheduleHideControls();
      }}
      className={`ma3lum-player relative aspect-video w-full overflow-hidden rounded-xl sm:rounded-2xl bg-slate-950 shadow-2xl shadow-primary/10 ring-1 ring-border/50 select-none group ${className}`}
    >
      {/* Loading State */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-4 text-center">
          <Loader2 className="h-9 w-9 animate-spin text-primary-glow" />
          <p className="text-sm font-semibold text-white/90">جاري التحقق وتحضير الفيديو بأمان...</p>
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 text-white p-5 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/20 text-destructive">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-sm sm:text-base font-bold max-w-md">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void resolvePlayback()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 active:scale-95 transition-all"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !errorMsg && payload?.kind === "empty" && (
        poster ? (
          <img src={thumbUrl(poster, 800)} alt={title} width={1280} height={720} decoding="async" className="h-full w-full object-contain bg-muted" />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gradient-hero text-primary-foreground gap-3 p-4 text-center">
            <PlayCircle size={48} className="opacity-85" />
            <p className="text-base sm:text-lg font-semibold">الفيديو قيد التحضير</p>
            <p className="text-xs opacity-80">يمكنك متابعة المحتوى المكتوب أدناه</p>
          </div>
        )
      )}

      {/* Protected Embedded Player (Google Drive / YouTube / Vimeo) */}
      {!loading && !errorMsg && payload?.kind === "embed" && !embedActivated && (
        <button
          type="button"
          onClick={() => setEmbedActivated(true)}
          aria-label={`تشغيل: ${title}`}
          className="absolute inset-0 h-full w-full cursor-pointer"
        >
          {poster ? (
            <img
              src={thumbUrl(poster, 800)}
              alt={title}
              width={1280}
              height={720}
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900" />
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-primary/90 text-white shadow-xl shadow-primary/30 transition-transform hover:scale-105 active:scale-95">
              <Play className="h-7 w-7 fill-current ms-0.5" />
            </span>
          </span>
        </button>
      )}

      {!loading && !errorMsg && payload?.kind === "embed" && embedActivated && (
        <>
          {!embedLoaded && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-950/80 text-white">
              <Loader2 className="h-8 w-8 animate-spin text-primary-glow" />
              <p className="text-xs font-semibold text-white/85">جاري تحميل الفيديو...</p>
            </div>
          )}
          <iframe
            onLoad={() => setEmbedLoaded(true)}
            src={`${payload.embedUrl}${payload.embedUrl.includes("?") ? "&" : "?"}autoplay=1&playsinline=1`}
            title={title}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
          {/* Own fullscreen control: Drive/YouTube iframe buttons are tiny
              on phones and hard to tap. Hidden where element fullscreen is
              unavailable (iPhone Safari) — the provider button still works. */}
          {typeof document !== "undefined" && document.fullscreenEnabled && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? "إنهاء ملء الشاشة" : "ملء الشاشة"}
              className="absolute bottom-14 end-2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm active:scale-95 transition"
            >
              {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </button>
          )}
          {/* Block Google Drive's top-right pop-out ("Open in Drive") button */}
          {payload.provider === "gdrive" && (
            <div
              aria-hidden="true"
              onClick={(e) => e.stopPropagation()}
              className="absolute top-0 right-0 z-10 h-14 w-16 bg-transparent"
              title="مشغل معلوم المحمي"
            />
          )}
        </>
      )}

      {/* Custom Native Ma3lum HTML5 Player */}
      {!loading && !errorMsg && payload?.kind === "native" && (
        <>
          <video
            ref={videoRef}
            src={payload.src}
            poster={poster ? thumbUrl(poster, 800) : undefined}
            playsInline
            // @ts-expect-error legacy iOS inline playback attribute
            webkit-playsinline="true"
            preload="metadata"
            controlsList="nodownload noplaybackrate"
            onClick={togglePlay}
            onWaiting={() => setBuffering(true)}
            onCanPlay={() => setBuffering(false)}
            onPlay={() => {
              setIsPlaying(true);
              setBuffering(false);
            }}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration || 0);
              if (resumeSeconds > 5 && v.duration && resumeSeconds < v.duration - 5) {
                v.currentTime = resumeSeconds;
                setCurrentTime(resumeSeconds);
              }
            }}
            onTimeUpdate={(e) => {
              const sec = e.currentTarget.currentTime;
              // Throttle UI state to ~4x/sec; timeupdate fires far more.
              const now = performance.now();
              if (now - lastTimeUiRef.current >= 250) {
                lastTimeUiRef.current = now;
                setCurrentTime(sec);
              }
              if (onProgressSeconds && Math.abs(sec - lastReportedRef.current) >= 10) {
                lastReportedRef.current = sec;
                onProgressSeconds(Math.floor(sec));
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              onEnded?.();
            }}
            onError={() => {
              setErrorMsg("تعذر تشغيل الفيديو، يرجى المحاولة مرة أخرى.");
            }}
            className="h-full w-full bg-black object-contain cursor-pointer"
          />

          {/* Center Play / Buffering Overlay */}
          {(!isPlaying || buffering) && (
            <button
              type="button"
              onClick={buffering ? undefined : togglePlay}
              aria-label={isPlaying ? "إيقاف مؤقت" : "تشغيل الفيديو"}
              className={`absolute inset-0 flex items-center justify-center bg-black/25 transition-opacity ${buffering ? "pointer-events-none" : ""}`}
            >
              <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-primary/90 text-white shadow-xl shadow-primary/30 backdrop-blur-sm transition-transform hover:scale-105 active:scale-95">
                {buffering ? (
                  <Loader2 className="h-7 w-7 animate-spin" />
                ) : (
                  <Play className="h-7 w-7 fill-current ms-0.5" />
                )}
              </span>
            </button>
          )}

          {/* Custom Bottom Control Bar */}
          <div
            dir="ltr"
            onClick={(e) => e.stopPropagation()}
            className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2.5 sm:px-3 pt-6 sm:pt-8 pb-2 sm:pb-2.5 text-white transition-opacity duration-300 ${
              controlsVisible || !isPlaying || buffering ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            {/* Seek Bar with generous mobile touch area */}
            <div className="py-2.5 sm:py-1.5 mb-1">
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.5}
                value={currentTime}
                onChange={(e) => {
                  handleSeek(Number(e.target.value));
                  scheduleHideControls();
                }}
                aria-label="شريط تقدم الفيديو"
                className="block w-full h-3 sm:h-1.5 cursor-pointer accent-amber-400 rounded-lg touch-none"
                style={{
                  background: `linear-gradient(to right, #f59e0b ${progressPct}%, rgba(255,255,255,0.25) ${progressPct}%)`,
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-1 sm:gap-2 text-xs">
              <div className="flex items-center gap-1 sm:gap-2.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "إيقاف" : "تشغيل"}
                  className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                </button>

                <button
                  type="button"
                  onClick={() => skipBy(-10)}
                  aria-label="ترجيع 10 ثواني"
                  title="ترجيع 10 ثواني"
                  className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => skipBy(10)}
                  aria-label="تقديم 10 ثواني"
                  title="تقديم 10 ثواني"
                  className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? "إلغاء الكتم" : "كتم الصوت"}
                    className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-4 w-4 text-white/75" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    aria-label="مستوى الصوت"
                    className="hidden sm:block w-16 h-1 cursor-pointer accent-white"
                  />
                </div>

                <span className="tabular-nums text-[10.5px] sm:text-[11px] text-white/90 whitespace-nowrap">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    cycleSpeed();
                    scheduleHideControls();
                  }}
                  className="h-8 px-2 rounded-md bg-white/15 hover:bg-white/25 text-[11px] font-bold tabular-nums transition"
                  title="سرعة التشغيل"
                >
                  {playbackRate}x
                </button>
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  aria-label={isFullscreen ? "إنهاء ملء الشاشة" : "ملء الشاشة"}
                  className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg hover:bg-white/15 active:scale-95 transition"
                >
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Lesson title / number header */}
      {!loading && !errorMsg && payload && payload.kind !== "empty" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-gradient-to-b from-black/55 to-transparent px-3 pb-5 pt-2.5 text-white">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate text-[11px] font-bold sm:text-xs">
            {lessonNumber ? `الدرس ${lessonNumber}: ` : ""}{title}
          </span>
          <span className="ms-auto shrink-0 text-[10px] font-semibold text-white/75">معلوم</span>
        </div>
      )}

      {/* Moving dynamic watermark with student identity */}
      {studentLabel && !loading && !errorMsg && payload && payload.kind !== "empty" && (
        <div
          aria-hidden="true"
          dir="auto"
          className="pointer-events-none absolute z-10 max-w-[70%] truncate rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-white/45 backdrop-blur-[1px] transition-all duration-1000 sm:text-[11px]"
          style={[
            { top: "14%", insetInlineStart: "4%" },
            { top: "14%", insetInlineEnd: "4%" },
            { top: "45%", insetInlineStart: "38%" },
            { bottom: "18%", insetInlineStart: "4%" },
            { bottom: "18%", insetInlineEnd: "4%" },
            { top: "68%", insetInlineStart: "30%" },
          ][watermarkPos]}
        >
          {studentLabel}
        </div>
      )}

      {/* Completed Badge */}
      {completed && (
        <div className="pointer-events-none absolute top-2.5 end-2.5 z-10 bg-success text-success-foreground text-[11px] font-bold px-2.5 py-1 rounded-full shadow-lg flex items-center gap-1 sm:backdrop-blur-sm">
          <CheckCircle2 size={13} /> مكتمل
        </div>
      )}
    </div>
  );
}
