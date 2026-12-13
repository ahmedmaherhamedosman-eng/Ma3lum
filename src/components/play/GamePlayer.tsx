import type { DragDropContent, FillBlankContent, GameResult, MatchCardsContent, MemoryContent, PlayGame, QuizContent, TrueFalseContent } from "@/lib/gameTypes";
import { QuizGame } from "./games/QuizGame";
import { TrueFalseGame } from "./games/TrueFalseGame";
import { FillBlankGame } from "./games/FillBlankGame";
import { MatchCardsGame } from "./games/MatchCardsGame";
import { MemoryGame } from "./games/MemoryGame";
import { DragDropGame } from "./games/DragDropGame";
import { useEffect, useRef } from "react";
import { computeStars } from "@/lib/gameTypes";

function Html5Game({ game, onComplete }: { game: PlayGame; onComplete: (r: GameResult) => void }) {
  const c = (game.content as Record<string, unknown>) || {};
  const htmlPath = typeof c.html_path === "string" ? c.html_path : "";
  const done = useRef(false);
  const start = useRef(Date.now());
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || done.current) return;
      const d = e.data as { type?: string; score?: number; max?: number };
      if (d?.type !== "ma3lum-game-result") return;
      done.current = true;
      const max = d.max && d.max > 0 ? d.max : 10;
      const score = Math.max(0, Math.min(d.score ?? 0, max));
      const pct = Math.round((score / max) * 100);
      onComplete({ score: pct, stars: computeStars(pct), timeSeconds: Math.round((Date.now() - start.current) / 1000), correct: score, total: max });
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [onComplete]);
  if (!htmlPath) return <div className="text-center py-12 text-muted-foreground">اللعبة غير متاحة</div>;
  return (
    <iframe
      src={`/games-world/${htmlPath}`}
      title={game.title}
      className="w-full rounded-2xl border border-border bg-background"
      style={{ height: "min(85vh, 900px)" }}
      allow="autoplay; fullscreen"
    />
  );
}

export function GamePlayer({ game, onComplete }: { game: PlayGame; onComplete: (r: GameResult) => void }) {
  const c = (game.content as Record<string, unknown>) || {};
  switch (game.type) {
    case "quiz":
    case "multiple_choice":
      return <QuizGame title={game.title} content={c as unknown as QuizContent} onComplete={onComplete} />;
    case "true_false":
      return <TrueFalseGame title={game.title} content={c as unknown as TrueFalseContent} onComplete={onComplete} />;
    case "fill_blank":
      return <FillBlankGame title={game.title} content={c as unknown as FillBlankContent} onComplete={onComplete} />;
    case "match_cards":
      return <MatchCardsGame title={game.title} content={c as unknown as MatchCardsContent} onComplete={onComplete} />;
    case "memory":
      return <MemoryGame title={game.title} content={c as unknown as MemoryContent} onComplete={onComplete} />;
    case "html5":
      return <Html5Game game={game} onComplete={onComplete} />;
    case "drag_drop":
      return <DragDropGame title={game.title} content={c as unknown as DragDropContent} onComplete={onComplete} />;
    default:
      return (
        <div className="text-center py-12 text-muted-foreground">
          نوع اللعبة "{game.type}" غير مدعوم بعد
        </div>
      );
  }
}
