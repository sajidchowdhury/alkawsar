"use client";

// ─── Physics-based carousel ───────────────────────────────────────────────────
// Replaces the old CSS scroll-snap track, which felt janky on touch and did
// nothing for mouse users. This one is a transform track driven by
// framer-motion:
//   • pointer drag (touch AND mouse) with rubber-band edges
//   • momentum: on release the velocity projects forward, then springs to the
//     nearest card — the flick-distance scales with how hard you swipe
//   • trackpad horizontal wheel scrolling on desktop (native, non-passive)
//   • arrows are ALWAYS visible (disabled at the ends, never hidden)
//   • live dot index while dragging + an `onSettle` hook after the spring ends
// Vertical page scrolling still works on touch (touch-action: pan-y), and a
// drag never leaks a click into the cards (onClickCapture guard).

import { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type CarouselProps = {
  count: number;
  index: number;
  /** live index while dragging / animating (for dots) */
  onIndexChange?: (i: number) => void;
  /** fired once after the track settles on a card (swipe-to-select) */
  onSettle?: (i: number) => void;
  ariaLabel?: string;
  className?: string;
  /** gap + centering padding for the inner track (children are direct track kids) */
  trackClassName?: string;
  children: React.ReactNode;
};

const SPRING = { type: "spring" as const, stiffness: 380, damping: 34, mass: 0.9 };

export default function Carousel({ count, index, onIndexChange, onSettle, ariaLabel, className, trackClassName, children }: CarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [minX, setMinX] = useState(0);
  const dragEndedAt = useRef(0); // click suppression window right after a drag
  const internalMove = useRef(false); // true while WE are moving the track (drag/arrow/wheel)
  const mounted = useRef(false);
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveRef = useRef(onIndexChange);
  const settleRef = useRef(onSettle);
  useEffect(() => {
    liveRef.current = onIndexChange;
    settleRef.current = onSettle;
  }, [onIndexChange, onSettle]);

  // ── geometry ────────────────────────────────────────────────────────────────
  const measure = useCallback(() => {
    const vp = viewportRef.current;
    const track = trackRef.current;
    if (!vp || !track) return null;
    const kids = Array.from(track.children) as HTMLElement[];
    if (!kids.length) return null;
    const vpW = vp.clientWidth;
    const pr = parseFloat(getComputedStyle(track).paddingRight) || 0;
    const contentW = kids[kids.length - 1].offsetLeft + kids[kids.length - 1].offsetWidth + pr;
    return { kids, vpW, min: Math.min(0, vpW - contentW) };
  }, []);

  const targetFor = useCallback(
    (i: number, kids: HTMLElement[], vpW: number, min: number) => {
      const k = kids[Math.max(0, Math.min(kids.length - 1, i))];
      if (!k) return 0;
      return Math.max(min, Math.min(0, -(k.offsetLeft + k.offsetWidth / 2 - vpW / 2)));
    },
    []
  );

  const nearestIndex = useCallback((kids: HTMLElement[], vpW: number, currentX: number) => {
    const center = vpW / 2 - currentX;
    let best = 0;
    let bd = Infinity;
    kids.forEach((k, i) => {
      const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - center);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }, []);

  // ── animated navigation ─────────────────────────────────────────────────────
  const goTo = useCallback(
    (i: number, opts?: { instant?: boolean; onComplete?: () => void }) => {
      const m = measure();
      if (!m) return;
      const target = targetFor(i, m.kids, m.vpW, m.min);
      if (opts?.instant) {
        x.jump(target);
        return;
      }
      internalMove.current = true;
      animate(x, target, SPRING).then(() => {
        internalMove.current = false;
        const m2 = measure();
        if (!m2) return;
        // report where the track REALLY ended up (a newer animation may have
        // superseded this one — arrow spam must not mis-select)
        const settled = nearestIndex(m2.kids, m2.vpW, x.get());
        liveRef.current?.(settled);
        if (settled === Math.max(0, Math.min(i, m2.kids.length - 1))) opts?.onComplete?.();
      });
    },
    [measure, nearestIndex, targetFor, x]
  );

  // measure on mount / resize / child-count change, keep current position valid
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const remeasure = () => {
      const m = measure();
      if (!m) return;
      setMinX(m.min);
      const clamped = Math.max(m.min, Math.min(0, x.get()));
      x.jump(clamped);
      liveRef.current?.(nearestIndex(m.kids, m.vpW, clamped));
    };
    remeasure();
    const ro = new ResizeObserver(remeasure);
    ro.observe(el);
    return () => ro.disconnect();
     
  }, [count, measure, nearestIndex]);

  // external index changes (e.g. a dot was tapped or a card picked remotely)
  // → glide there. Our own reports are ignored while we're the ones moving.
  useEffect(() => {
    if (internalMove.current) return;
    const first = !mounted.current;
    mounted.current = true;
    goTo(index, {
      instant: first,
      // glides triggered from outside also count as "settled on that card"
      onComplete: first ? undefined : () => settleRef.current?.(index),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // live dot updates while the track moves
  useEffect(() => {
    let raf = 0;
    const un = x.on("change", (v) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const m = measure();
        if (!m) return;
        liveRef.current?.(nearestIndex(m.kids, m.vpW, v));
      });
    });
    return () => {
      un();
      if (raf) cancelAnimationFrame(raf);
    };
     
  }, [x, measure, nearestIndex]);

  // ── momentum snap after a drag ──────────────────────────────────────────────
  const onDragEnd = useCallback(
    (_e: unknown, info: { offset: { x: number }; velocity: { x: number } }) => {
      // swallow any click that this drag releases on a card (150ms window)
      dragEndedAt.current = Date.now();
      const m = measure();
      if (!m) return;
      // project the flick: where would momentum coast to? (classic 0.2 factor)
      const projected = x.get() + info.velocity.x * 0.2;
      const targetIdx = nearestIndex(m.kids, m.vpW, -projected);
      const clampedIdx = Math.max(0, Math.min(m.kids.length - 1, targetIdx));
      goTo(clampedIdx, { onComplete: () => settleRef.current?.(clampedIdx) });
    },
    [goTo, measure, nearestIndex, x]
  );

  // ── trackpad / shift-wheel horizontal scrolling (desktop) ───────────────────
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical → page scroll
      e.preventDefault();
      const m = measure();
      if (!m) return;
      internalMove.current = true;
      const next = Math.max(m.min, Math.min(0, x.get() - e.deltaX));
      x.stop();
      x.jump(next);
      if (wheelTimer.current) clearTimeout(wheelTimer.current);
      wheelTimer.current = setTimeout(() => {
        const mm = measure();
        if (!mm) return;
        const i = nearestIndex(mm.kids, mm.vpW, x.get());
        goTo(i, { onComplete: () => settleRef.current?.(i) });
      }, 140);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
     
  }, [measure, nearestIndex, goTo, x]);

  const canPrev = index > 0;
  const canNext = index < count - 1;

  return (
    <div className={cn("relative", className)} role="group" aria-roledescription="carousel" aria-label={ariaLabel}>
      {/* container-type lets card widths in cqw track the VISIBLE carousel
          width, not the padded track's content box (a % width there would
          shrink the cards and break the centering math) */}
      <div ref={viewportRef} className="[container-type:inline-size] overflow-hidden">
        <motion.div
          ref={trackRef}
          drag="x"
          style={{ x, touchAction: "pan-y" }}
          dragConstraints={{ left: minX, right: 0 }}
          dragElastic={0.07}
          dragMomentum={false}
          onDragStart={() => {
            internalMove.current = true;
          }}
          onDragEnd={onDragEnd}
          onClickCapture={(e) => {
            // a drag must never leak a click into the cards underneath
            if (Date.now() - dragEndedAt.current < 150) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className={cn(
            "flex cursor-grab select-none active:cursor-grabbing",
            "[&_img]:[-webkit-user-drag:none] [&_img]:select-none [&_button]:select-none",
            trackClassName
          )}
        >
          {children}
        </motion.div>
      </div>

      <button
        type="button"
        onClick={() => {
          if (!canPrev) return;
          const n = index - 1;
          goTo(n, { onComplete: () => settleRef.current?.(n) });
        }}
        disabled={!canPrev}
        aria-label="আগেরটি দেখুন"
        className={cn(
          "absolute left-1 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gold/35 bg-white text-ink shadow-lg shadow-black/10 backdrop-blur transition",
          canPrev ? "hover:bg-[#fff8ea] active:scale-90" : "pointer-events-none opacity-30"
        )}
      >
        <ChevronLeft size={17} />
      </button>
      <button
        type="button"
        onClick={() => {
          if (!canNext) return;
          const n = index + 1;
          goTo(n, { onComplete: () => settleRef.current?.(n) });
        }}
        disabled={!canNext}
        aria-label="পরেরটি দেখুন"
        className={cn(
          "absolute right-1 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gold/35 bg-white text-ink shadow-lg shadow-black/10 backdrop-blur transition",
          canNext ? "hover:bg-[#fff8ea] active:scale-90" : "pointer-events-none opacity-30"
        )}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  );
}
