import { cn } from "@/lib/utils";

/**
 * Heart used by every like button. When `burst` changes while filled, the
 * heart pops and a thin ring expands from it (CSS only; disabled with
 * prefers-reduced-motion). `burst` is a counter the button bumps on each like,
 * so the animation never plays on page load.
 */
export function AnimatedHeart({
  filled,
  burst = 0,
  className,
}: {
  filled: boolean;
  burst?: number;
  className?: string;
}) {
  const play = burst > 0 && filled;
  return (
    <span className="relative inline-flex">
      <svg
        key={play ? burst : "still"}
        viewBox="0 0 24 24"
        className={cn("size-4", play && "like-pop", className)}
        aria-hidden="true"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />
      </svg>
      {play ? <span key={`ring-${burst}`} aria-hidden="true" className="like-ring" /> : null}
    </span>
  );
}
