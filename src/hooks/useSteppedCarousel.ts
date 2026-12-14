import { useEffect, useRef, useState } from "react";

interface UseSteppedCarouselOptions {
  shouldLoop: boolean;
  cardStep: number;
  intervalMs?: number;
  resetKey?: unknown;
}

/**
 * Provides smooth stepped horizontal auto-scrolling (one card per interval)
 * with pause-on-hover/touch, viewport visibility gating, and seamless infinite loop wrapping.
 */
export function useSteppedCarousel({
  shouldLoop,
  cardStep,
  intervalMs = 2800,
  resetKey,
}: UseSteppedCarouselOptions) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const inViewRef = useRef(true);
  const [isPaused, setIsPausedState] = useState(false);

  const setPaused = (next: boolean) => {
    pausedRef.current = next;
    setIsPausedState(next);
  };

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

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) {
      el.scrollLeft = 0;
    }
    if (!shouldLoop || !el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          inViewRef.current = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.1 }
      );
      observer.observe(el);
    }

    const timerId = window.setInterval(() => {
      if (pausedRef.current || !inViewRef.current || document.hidden) return;
      scrollByCard(1);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
      observer?.disconnect();
    };
  }, [shouldLoop, cardStep, intervalMs, resetKey]);

  return {
    scrollerRef,
    isPaused,
    setPaused,
    scrollByCard,
  };
}
