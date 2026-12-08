import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Circle,
  PlayCircle,
  Eye,
  ChevronDown,
  BookOpen,
  ClipboardCheck,
  Trophy,
  XCircle,
  FolderOpen,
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
  currentLessonId: string;
  chapters: SidebarChapter[];
  uncategorized: SidebarChapter["lessons"];
  progressPct: number;
  completedCount?: number;
  totalCount?: number;
  quizzes?: SidebarQuizItem[];
  completedQuizIds?: Set<string>;
  quizStatusMap?: QuizStatusMap;
  activeQuizId?: string | null;
  onSelectQuiz?: (quiz: SidebarQuizItem) => void;
  onSelectLesson?: () => void;
}

export function LessonSidebar({
  courseId,
  currentLessonId,
  chapters,
  uncategorized,
  progressPct,
  completedCount = 0,
  totalCount = 0,
  quizzes = [],
  completedQuizIds = new Set(),
  quizStatusMap = {},
  activeQuizId = null,
  onSelectQuiz,
  onSelectLesson,
}: Props) {
  const comprehensiveQuizzes = quizzes.filter((q) => !q.lesson_id);

  const getQuizState = (quizId: string): "passed" | "failed" | "none" => {
    const info = quizStatusMap[quizId];
    if (info) return info.status;
    if (completedQuizIds.has(quizId)) return "passed";
    return "none";
  };

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-slate-900">
      {/* Header with progress */}
      <div className="p-4 border-b border-border bg-white dark:bg-slate-900 sticky top-0 z-10">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <BookOpen size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-extrabold text-foreground">محتوى الكورس</h3>
            <p className="text-[11px] text-muted-foreground">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{completedCount}</span> من {totalCount} درس مكتمل
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
          <span className="font-medium">نسبة الإنجاز</span>
          <span
            className={`font-extrabold tabular-nums ${
              progressPct >= 100 ? "text-emerald-600" : "text-indigo-600 dark:text-indigo-400"
            }`}
          >
            {progressPct}%
          </span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              progressPct >= 100 ? "bg-emerald-500" : "bg-gradient-to-r from-indigo-600 to-blue-500"
            }`}
            style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
          />
        </div>
      </div>

      <nav className="p-2.5 space-y-2">
        {uncategorized.length > 0 && (
          <Section
            title="دروس عامة"
            lessons={uncategorized}
            courseId={courseId}
            currentLessonId={currentLessonId}
            defaultOpen
            quizzes={quizzes}
            getQuizState={getQuizState}
            quizStatusMap={quizStatusMap}
            activeQuizId={activeQuizId}
            onSelectQuiz={onSelectQuiz}
            onSelectLesson={onSelectLesson}
          />
        )}
        {chapters.map((ch) => {
          const hasActive = ch.lessons.some((l) => l.id === currentLessonId);
          return (
            <Section
              key={ch.id}
              title={ch.title}
              lessons={ch.lessons}
              courseId={courseId}
              currentLessonId={currentLessonId}
              defaultOpen={hasActive}
              quizzes={quizzes}
              getQuizState={getQuizState}
              quizStatusMap={quizStatusMap}
              activeQuizId={activeQuizId}
              onSelectQuiz={onSelectQuiz}
              onSelectLesson={onSelectLesson}
            />
          );
        })}

        {/* Comprehensive Course Quizzes after the last lesson */}
        {comprehensiveQuizzes.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border px-1 space-y-1.5">
            <p className="px-2 text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Trophy size={13} className="text-amber-600" />
              الاختبار الشامل
            </p>
            {comprehensiveQuizzes.map((q) => {
              const state = getQuizState(q.id);
              const bestPct = quizStatusMap[q.id]?.bestPct;
              const isQuizActive = activeQuizId === q.id;

              const stateClasses = isQuizActive
                ? "bg-primary/15 text-primary border-primary/40 ring-1 ring-primary/30 font-bold"
                : state === "passed"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 font-semibold"
                : state === "failed"
                ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/15 font-semibold"
                : "bg-amber-500/10 text-foreground border-amber-500/25 hover:bg-amber-500/20 font-semibold";

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelectQuiz?.(q)}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs transition-colors text-start ${stateClasses}`}
                >
                  {state === "passed" ? (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  ) : state === "failed" ? (
                    <XCircle size={16} className="text-rose-600 shrink-0" />
                  ) : (
                    <Trophy size={16} className="text-amber-600 shrink-0" />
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
                      <span className="text-[10px] text-muted-foreground tabular-nums">{q.estimated_minutes}د</span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );
}

function Section({
  title,
  lessons,
  courseId,
  currentLessonId,
  defaultOpen = false,
  quizzes,
  getQuizState,
  quizStatusMap,
  activeQuizId,
  onSelectQuiz,
  onSelectLesson,
}: {
  title: string;
  lessons: SidebarChapter["lessons"];
  courseId: string;
  currentLessonId: string;
  defaultOpen?: boolean;
  quizzes: SidebarQuizItem[];
  getQuizState: (quizId: string) => "passed" | "failed" | "none";
  quizStatusMap: QuizStatusMap;
  activeQuizId: string | null;
  onSelectQuiz?: (quiz: SidebarQuizItem) => void;
  onSelectLesson?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (lessons.length === 0) return null;

  const completedInSection = lessons.filter((l) => l.completed).length;
  const allCompleted = completedInSection === lessons.length;

  return (
    <div className="rounded-xl border border-border/70 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-muted/60 transition-colors text-start"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              allCompleted
                ? "bg-emerald-500/15 text-emerald-600"
                : "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
            }`}
          >
            <FolderOpen size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold text-foreground truncate">{title}</h4>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              <span className={allCompleted ? "text-emerald-600 font-bold" : ""}>
                {completedInSection}/{lessons.length} درس
              </span>
            </p>
          </div>
        </div>
        <ChevronDown
          size={14}
          className={`text-muted-foreground shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <ul className="space-y-1 p-2 pt-1 border-t border-border/50 bg-white dark:bg-slate-900">
          {lessons.map((l) => {
            const active = l.id === currentLessonId && !activeQuizId;
            const lessonQuizzes = quizzes.filter((q) => q.lesson_id === l.id);

            return (
              <li key={l.id} className="space-y-1">
                <Link
                  to="/courses/$courseId/lessons/$lessonId"
                  params={{ courseId, lessonId: l.id }}
                  onClick={() => onSelectLesson?.()}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs sm:text-sm transition-colors relative ${
                    active
                      ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold ring-1 ring-blue-500/30"
                      : l.completed
                      ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-medium hover:bg-emerald-500/15"
                      : "text-foreground/80 hover:bg-muted/60"
                  }`}
                >
                  {l.completed ? (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  ) : active ? (
                    <PlayCircle size={16} className="text-blue-600 shrink-0" />
                  ) : (
                    <Circle size={16} className="text-slate-400 shrink-0" />
                  )}
                  <span className="flex-1 truncate">{l.title}</span>
                  {l.is_preview && (
                    <Eye size={12} className="text-emerald-600 shrink-0" aria-label="معاينة مجانية" />
                  )}
                  {l.duration_minutes && (
                    <span className="text-[10px] font-semibold text-muted-foreground tabular-nums bg-muted px-1.5 py-0.5 rounded-md">
                      {l.duration_minutes}د
                    </span>
                  )}
                </Link>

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
                          ? "bg-violet-500/15 text-violet-700 dark:text-violet-300 font-bold ring-1 ring-violet-500/30"
                          : state === "passed"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-500/15"
                          : state === "failed"
                          ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-500/15"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      {state === "passed" ? (
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                      ) : state === "failed" ? (
                        <XCircle size={14} className="text-rose-600 shrink-0" />
                      ) : (
                        <ClipboardCheck size={14} className="text-violet-600 shrink-0" />
                      )}
                      <span className="flex-1 truncate">{q.title}</span>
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
                          <span className="text-[10px] tabular-nums opacity-80">{q.estimated_minutes}د</span>
                        )
                      )}
                    </button>
                  );
                })}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
