import { useRef } from "react";

interface UseSteppedCarouselOptions {
  cardStep: number;
}

/**
 * Manual-only stepped carousel (Ahmed, 2026-12-14): NO lateral auto-movement
 * ever — no interval, no autoplay, no duplicated loop. Cards move only when
 * the user swipes, scrolls horizontally, or presses the arrows.
 */
export function useSteppedCarousel({ cardStep }: UseSteppedCarouselOptions) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    el.scrollBy({ left: direction * cardStep, behavior: "smooth" });
  };

  return { scrollerRef, scrollByCard };
}
