"use client";

import { useEffect } from "react";

/**
 * One listener for every cursor effect on the page (event delegation), so
 * a grid of 24 fragrances costs the same as one:
 *
 * - `[data-tilt]` (fragrance artwork): tilts a few degrees towards the cursor
 *   and moves a soft highlight with it (CSS vars --rx --ry --mx --my).
 * - `[data-glow]` (homepage hero): a halo of "vapour" drifts after the cursor
 *   (--gx --gy on its `.vapour` child).
 *
 * Only on devices with a fine pointer and hover, and never with
 * prefers-reduced-motion. Updates are batched to one per animation frame and
 * only touch CSS variables (transform/opacity in CSS): no layout work.
 */
export function MotionRuntime() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active: HTMLElement | null = null;
    let frame = 0;
    let last: PointerEvent | null = null;

    const reset = (el: HTMLElement) => {
      el.removeAttribute("data-active");
      for (const v of ["--rx", "--ry", "--mx", "--my"]) el.style.removeProperty(v);
    };

    const update = () => {
      frame = 0;
      const event = last;
      if (!event) return;
      const target = event.target instanceof Element ? event.target : null;

      // Cards cover themselves with their link (a stretched ::after), so the
      // pointer is often over the link, not the artwork: look in the card too.
      const tilt =
        target?.closest<HTMLElement>("[data-tilt]") ??
        target?.closest(".group")?.querySelector<HTMLElement>("[data-tilt]") ??
        null;
      if (active && active !== tilt) reset(active);
      active = tilt;
      if (tilt) {
        const box = tilt.getBoundingClientRect();
        const clamp = (n: number) => Math.min(1, Math.max(0, n));
        const x = clamp((event.clientX - box.left) / box.width);
        const y = clamp((event.clientY - box.top) / box.height);
        const strength = Number(tilt.dataset.tilt) || 1;
        tilt.setAttribute("data-active", "");
        tilt.style.setProperty("--ry", `${((x - 0.5) * 9 * strength).toFixed(2)}deg`);
        tilt.style.setProperty("--rx", `${((0.5 - y) * 7 * strength).toFixed(2)}deg`);
        tilt.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        tilt.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      }

      const glow = target?.closest<HTMLElement>("[data-glow]");
      const vapour = glow?.querySelector<HTMLElement>(".vapour");
      if (glow && vapour) {
        const box = glow.getBoundingClientRect();
        vapour.style.setProperty("--gx", `${event.clientX - box.left}px`);
        vapour.style.setProperty("--gy", `${event.clientY - box.top}px`);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (!fine.matches || reduced.matches || event.pointerType !== "mouse") return;
      last = event;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onLeave = () => {
      if (active) reset(active);
      active = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return null;
}
