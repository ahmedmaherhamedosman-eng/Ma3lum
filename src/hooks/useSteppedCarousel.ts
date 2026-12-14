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
        { threshold: 0.35 }
      );
      observer.observe(el);
    }

    // Don't fight the user's vertical scroll: lateral auto-advance while the
    // page itself is scrolling forces repaint of large shadowed cards and
    // reads as lag/jank, especially on mobile.
    let lastPageScroll = 0;
    const onPageScroll = () => { lastPageScroll = performance.now(); };
    window.addEventListener("scroll", onPageScroll, { passive: true });

    // Pause briefly after manual interaction so auto-scroll never yanks a
    // card away while the user is swiping, wheeling or tabbing through it.
    let interactUntil = 0;
    const onInteract = () => { interactUntil = performance.now() + 6000; };
    el.addEventListener("pointerdown", onInteract, { passive: true });
    el.addEventListener("wheel", onInteract, { passive: true });
    el.addEventListener("focusin", onInteract);

    const timerId = window.setInterval(() => {
      const now = performance.now();
      if (pausedRef.current || !inViewRef.current || document.hidden) return;
      if (now - lastPageScroll < 400 || now < interactUntil) return;
      scrollByCard(1);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
      observer?.disconnect();
      window.removeEventListener("scroll", onPageScroll);
      el.removeEventListener("pointerdown", onInteract);
      el.removeEventListener("wheel", onInteract);
      el.removeEventListener("focusin", onInteract);
    };
  }, [shouldLoop, cardStep, intervalMs, resetKey]);

  return {
    scrollerRef,
    isPaused,
    setPaused,
    scrollByCard,
  };
}
