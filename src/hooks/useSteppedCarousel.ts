import { useRef, useState } from "react";

interface UseSteppedCarouselOptions {
  shouldLoop: boolean;
  cardStep: number;
  /** Kept for call-site compatibility; auto-advance is permanently disabled. */
  intervalMs?: number;
  resetKey?: unknown;
}

/**
 * Manual-only stepped carousel (Ahmed, 2026-12-14): NO lateral auto-movement
 * ever — no interval, no autoplay. Cards move only when the user swipes,
 * scrolls horizontally, or presses the arrows (scrollByCard).
 */
export function useSteppedCarousel({ shouldLoop, cardStep }: UseSteppedCarouselOptions) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [isPaused, setPaused] = useState(false);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (shouldLoop) {
      const halfWidth = el.scrollWidth / 2;
      if (direction === -1 && el.scrollLeft < cardStep) {
        el.scrollLeft += halfWidth;
      } else if (direction === 1 && el.scrollLeft + cardStep >= halfWidth) {
        el.scrollLeft -= halfWidth;
      }
    }
    el.scrollBy({ left: direction * cardStep, behavior: "smooth" });
  };

  return { scrollerRef, isPaused, setPaused, scrollByCard };
}
