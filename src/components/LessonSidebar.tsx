import { memo, useCallback, useMemo, useState } from "react";
import { thumbUrl } from "@/lib/blog";
import { quizLabel, type LessonQuizResource } from "@/lib/lessonQuizResources";
import { Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Circle,
  PlayCircle,
  Eye,
  ChevronDown,
  ChevronUp,
  BookOpen,
  ClipboardCheck,
  Trophy,
  XCircle,
  Lock,
  PanelLeftClose,
} from "lucide-react";

export interface SidebarChapter {
  id: string;
  title: string;
  lessons: {
    id: string;
    title: string;
    duration_minutes: number | null;
    completed: boolean;
    is_preview?: boolean;
  }[];
}

export interface SidebarQuizItem {
  id: string;
  title: string;
  lesson_id: string | null;
  sort_order: number;
  estimated_minutes: number | null;
}

export type QuizStatusMap = Record<string, { status: "passed" | "failed"; bestPct: number }>;

interface Props {
  courseId: string;
  courseTitle?: string;
  courseImageUrl?: string | null;
  currentLessonId: string;
  chapters: SidebarChapter[];
  uncategorized: SidebarChapter["lessons"];
  progressPct: number;
  completedCount?: number;
  totalCount?: number;
  canAccess?: boolean;
  quizzes?: SidebarQuizItem[];
  quizResources?: LessonQuizResource[];
  completedQuizIds?: Set<string>;
  quizStatusMap?: QuizStatusMap;
  activeQuizId?: string | null;
  onSelectQuiz?: (quiz: SidebarQuizItem) => void;
  onSelectLesson?: (lessonId: string) => boolean | void;
  onCollapseDesktop?: () => void;
}

export const LessonSidebar = memo(function LessonSidebar({
  courseId,
  courseTitle,
  courseImageUrl,
  currentLessonId,
  chapters,
  uncategorized,
  progressPct,
  completedCount = 0,
  totalCount = 0,
  canAccess = true,
  quizzes = [],
  quizResources = [],
  completedQuizIds = new Set(),
  quizStatusMap = {},
  activeQuizId = null,
  onSelectQuiz,
  onSelectLesson,
  onCollapseDesktop,
}: Props) {
  const comprehensiveQuizzes = useMemo(
    () => quizzes.filter((q) => !q.lesson_id),
    [quizzes],
  );
  const chaptersCount = chapters.length + (uncategorized.length > 0 ? 1 : 0);

  const getQuizState = useCallback(
    (quizId: string): "passed" | "failed" | "none" => {
      const info = quizStatusMap[quizId];
      if (info) return info.status;
      if (completedQuizIds.has(quizId)) return "passed";
      return "none";
    },
    [quizStatusMap, completedQuizIds],
  );

  return (
    <div className="h-full flex flex-col overflow-y-auto bg-[#F5F7FB] dark:bg-slate-900">
      {/* Dark Navy Course Header Card */}
      <div className="p-3.5 sticky top-0 z-10 bg-[#F5F7FB] dark:bg-slate-900">
        <div className="rounded-2xl bg-gradient-to-br from-[#17275B] via-[#1B3378] to-[#2455B8] text-white p-4 shadow-lg shadow-[#17275B]/15">
          <div className="flex items-start gap-3">
            {courseImageUrl ? (
              <img
                src={thumbUrl(courseImageUrl, 400)}
                alt={courseTitle || "صورة الكورس"}
                width={128}
                height={96}
                loading="lazy"
                decoding="async"
                className="w-16 h-12 rounded-xl object-cover border border-white/20 shrink-0 shadow-sm"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <BookOpen size={20} className="text-white" />
              </div>
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#F28B19] tracking-wide">
                  محتوى الكورس
                </span>
                {onCollapseDesktop && (
                  <button
                    type="button"
                    onClick={onCollapseDesktop}
                    title="طي القائمة الجانبية"
                    aria-label="طي القائمة الجانبية"
                    className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 transition-colors shrink-0"
                  >
                    <PanelLeftClose size={15} />
                  </button>
                )}
              </div>
              {courseTitle && (
                <h3 className="text-sm font-extrabold text-white leading-snug line-clamp-2 mt-0.5">
                  {courseTitle}
                </h3>
              )}
              <p className="text-[11px] text-white/75 mt-1">
                {chaptersCount > 0 ? `${chaptersCount} فصول • ` : ""}
                {totalCount} درس
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4 pt-3 border-t border-white/15">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-white/85 font-medium">
                نسبة الإنجاز ({completedCount}/{totalCount})
              </span>
              <span className="font-extrabold tabular-nums text-white">{progressPct}%</span>
            </div>
            <div className="h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  progressPct >= 100
                    ? "bg-emerald-400"
                    : "bg-gradient-to-r from-[#F28B19] to-amber-400"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Chapters & Lessons Accordion */}
      <nav className="px-3.5 pb-4 space-y-2.5 flex-1">
        {uncategorized.length > 0 && (
          <Section
            title="دروس عامة"
            sectionNumber={1}
            lessons={uncategorized}
            courseId={courseId}
            currentLessonId={currentLessonId}
            defaultOpen
            canAccess={canAccess}
            quizzes={quizzes}
            quizResources={quizResources}
            getQuizState={getQuizState}
            quizStatusMap={quizStatusMap}
            activeQuizId={activeQuizId}
            onSelectQuiz={onSelectQuiz}
            onSelectLesson={onSelectLesson}
          />
        )}
        {chapters.map((ch, idx) => {
          const hasActive = ch.lessons.some((l) => l.id === currentLessonId);
          return (
            <Section
              key={ch.id}
              title={ch.title}
              sectionNumber={idx + 1 + (uncategorized.length > 0 ? 1 : 0)}
              lessons={ch.lessons}
              courseId={courseId}
              currentLessonId={currentLessonId}
              defaultOpen={hasActive}
              canAccess={canAccess}
              quizzes={quizzes}
              quizResources={quizResources}
              getQuizState={getQuizState}
              quizStatusMap={quizStatusMap}
              activeQuizId={activeQuizId}
              onSelectQuiz={onSelectQuiz}
              onSelectLesson={onSelectLesson}
            />
          );
        })}

        {/* Comprehensive Course Quizzes */}
        {comprehensiveQuizzes.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <p className="px-1.5 text-[11px] font-bold text-[#17275B] dark:text-amber-400 flex items-center gap-1.5">
              <Trophy size={13} className="text-[#F28B19]" />
              الاختبار الشامل
            </p>
            {comprehensiveQuizzes.map((q) => {
              const state = getQuizState(q.id);
              const bestPct = quizStatusMap[q.id]?.bestPct;
              const isQuizActive = activeQuizId === q.id;

              const stateClasses = isQuizActive
                ? "bg-[#2455B8]/10 text-[#17275B] dark:text-blue-300 border-[#2455B8]/40 border-s-4 border-s-[#F28B19] font-bold"
                : state === "passed"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 font-semibold"
                : state === "failed"
                ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/15 font-semibold"
                : "bg-white dark:bg-slate-800 text-foreground border-slate-200/80 dark:border-slate-700 hover:border-[#2455B8]/40 font-semibold";

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelectQuiz?.(q)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs transition-all text-start shadow-sm ${stateClasses}`}
                >
                  {state === "passed" ? (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  ) : state === "failed" ? (
                    <XCircle size={16} className="text-rose-600 shrink-0" />
                  ) : (
                    <Trophy size={16} className="text-[#F28B19] shrink-0" />
                  )}
                  <span className="flex-1 truncate">{q.title || "الاختبار الشامل"}</span>
                  {bestPct !== undefined ? (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        state === "passed"
                          ? "bg-emerald-500/20 text-emerald-700"
                          : "bg-rose-500/20 text-rose-700"
                      }`}
                    >
                      {bestPct}%
                    </span>
                  ) : (
                    q.estimated_minutes && (
                      <span className="text-[10px] text-muted-foreground tabular-nums">
                        {q.estimated_minutes}د
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Motivational Card */}
        <div className="mt-4 rounded-2xl bg-gradient-to-l from-white to-[#2455B8]/5 dark:from-slate-800 dark:to-[#2455B8]/15 border border-[#2455B8]/15 p-3.5 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F28B19]/15 text-[#F28B19] flex items-center justify-center shrink-0">
            <Trophy size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#17275B] dark:text-white">
              {progressPct >= 100 ? "أتممت الكورس بنجاح!" : "أنت على الطريق الصحيح!"}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {progressPct >= 100
                ? "يمكنك مراجعة الدروس في أي وقت"
                : "أكمل رحلتك نحو التميز"}
            </p>
          </div>
        </div>
      </nav>
    </div>
  );
});

const Section = memo(function Section({
  title,
  sectionNumber,
  lessons,
  courseId,
  currentLessonId,
  defaultOpen = false,
  canAccess,
  quizzes,
  quizResources,
  getQuizState,
  quizStatusMap,
  activeQuizId,
  onSelectQuiz,
  onSelectLesson,
}: {
  title: string;
  sectionNumber: number;
  lessons: SidebarChapter["lessons"];
  courseId: string;
  currentLessonId: string;
  defaultOpen?: boolean;
  canAccess: boolean;
  quizzes: SidebarQuizItem[];
  quizResources: LessonQuizResource[];
  getQuizState: (quizId: string) => "passed" | "failed" | "none";
  quizStatusMap: QuizStatusMap;
  activeQuizId: string | null;
  onSelectQuiz?: (quiz: SidebarQuizItem) => void;
  onSelectLesson?: (lessonId: string) => boolean | void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (lessons.length === 0) return null;

  const completedInSection = lessons.filter((l) => l.completed).length;
  const allCompleted = completedInSection === lessons.length;

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden shadow-sm">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2.5 px-3.5 py-3 hover:bg-[#F5F7FB]/80 dark:hover:bg-slate-800/60 transition-colors text-start"
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              allCompleted
                ? "bg-emerald-500/15 text-emerald-600"
                : "bg-[#2455B8]/10 text-[#2455B8] dark:text-blue-400"
            }`}
          >
            <BookOpen size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-extrabold text-[#17275B] dark:text-slate-100 truncate">
              {title}
            </h4>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              <span className={allCompleted ? "text-emerald-600 font-bold" : ""}>
                {completedInSection}/{lessons.length} دروس
              </span>
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp size={15} className="text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown size={15} className="text-muted-foreground shrink-0" />
        )}
      </button>

      {open && (
        <ul className="space-y-1 p-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          {lessons.map((l, idx) => {
            const active = l.id === currentLessonId && !activeQuizId;
            const locked = !canAccess && !l.is_preview; // Preview lessons open to visitors
            const lessonQuizzes = quizzes.filter((q) => q.lesson_id === l.id);

            const lessonRowClasses = active
              ? "bg-[#2455B8]/10 text-[#17275B] dark:text-blue-300 font-bold border-s-4 border-[#F28B19]"
              : l.completed
              ? "text-foreground/90 hover:bg-emerald-500/10 font-medium"
              : locked
              ? "text-muted-foreground/70 bg-slate-50/70 dark:bg-slate-800/30 cursor-not-allowed"
              : "text-foreground/80 hover:bg-[#F5F7FB] dark:hover:bg-slate-800/60";

            const rowContent = (
              <>
                <span className="shrink-0">
                  {locked ? (
                    <Lock size={15} className="text-slate-400" />
                  ) : l.completed ? (
                    <CheckCircle2 size={16} className="text-emerald-500" />
                  ) : active ? (
                    <PlayCircle size={16} className="text-[#2455B8] fill-[#2455B8]/15" />
                  ) : (
                    <Circle size={15} className="text-slate-300 dark:text-slate-600" />
                  )}
                </span>
                <span className="text-[11px] font-bold text-muted-foreground/80 tabular-nums shrink-0">
                  {sectionNumber}.{idx + 1}
                </span>
                <span className="flex-1 min-w-0 break-words leading-snug">{l.title}</span>
                {false && (
                  <Eye size={12} className="text-emerald-600 shrink-0" aria-label="معاينة مجانية" />
                )}
                {l.duration_minutes && (
                  <span className="text-[10px] font-semibold text-muted-foreground tabular-nums bg-[#F5F7FB] dark:bg-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                    {l.duration_minutes}د
                  </span>
                )}
              </>
            );

            return (
              <li key={l.id} className="space-y-1">
                {locked ? (
                  <div className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${lessonRowClasses}`}>
                    {rowContent}
                  </div>
                ) : (
                  <Link
                    to="/courses/$courseId/lessons/$lessonId"
                    params={{ courseId, lessonId: l.id }}
                    onClick={(e) => { if (onSelectLesson?.(l.id) === false) e.preventDefault(); }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${lessonRowClasses}`}
                  >
                    {rowContent}
                  </Link>
                )}

                {/* Quizzes linked directly to this lesson */}
                {lessonQuizzes.map((q) => {
                  const state = getQuizState(q.id);
                  const bestPct = quizStatusMap[q.id]?.bestPct;
                  const isQuizActive = activeQuizId === q.id;

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onSelectQuiz?.(q)}
                      className={`w-full flex items-center gap-2 ps-6 pe-2.5 py-1.5 rounded-xl text-xs transition-colors text-start ${
                        isQuizActive
                          ? "bg-[#2455B8]/10 text-[#17275B] dark:text-blue-300 font-bold border-s-4 border-[#F28B19]"
                          : state === "passed"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-500/15"
                          : state === "failed"
                          ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-500/15"
                          : "text-muted-foreground hover:text-[#17275B] hover:bg-[#F5F7FB] dark:hover:bg-slate-800/60"
                      }`}
                    >
                      {state === "passed" ? (
                        <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                      ) : state === "failed" ? (
                        <XCircle size={14} className="text-rose-500 shrink-0" />
                      ) : (
                        <ClipboardCheck size={14} className="text-[#2455B8] shrink-0" />
                      )}
                      <span className="flex-1 truncate">{quizLabel(q.title)}</span>
                      {bestPct !== undefined ? (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                            state === "passed"
                              ? "bg-emerald-500/20 text-emerald-700"
                              : "bg-rose-500/20 text-rose-700"
                          }`}
                        >
                          {bestPct}%
                        </span>
                      ) : (
                        q.estimated_minutes && (
                          <span className="text-[10px] tabular-nums opacity-80">
                            {q.estimated_minutes}د
                          </span>
                        )
                      )}
                    </button>
                  );
                })}

                {/* Quiz attachments (Drive/link resources) for this lesson.
                    Only rendered when the lesson itself is accessible;
                    RLS also withholds locked lessons' resources. */}
                {!locked &&
                  quizResources
                    .filter((r) => r.lesson_id === l.id)
                    .map((r) => (
                      <a
                        key={r.id}
                        href={r.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center gap-2 ps-6 pe-2.5 py-1.5 rounded-xl text-xs transition-colors text-start text-muted-foreground hover:text-[#17275B] hover:bg-[#F5F7FB] dark:hover:bg-slate-800/60"
                      >
                        <ClipboardCheck size={14} className="text-[#F28B19] shrink-0" />
                        <span className="flex-1 truncate">{quizLabel(r.title)}</span>
                      </a>
                    ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
