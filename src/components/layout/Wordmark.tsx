import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Typographic wordmark: "Scent" set upright and "log" in italic Bodoni — the
 * object and the diary — with an oxblood seal. No image, so it scales and
 * prints anywhere.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="SCENTLOG"
      className={cn(
        "group inline-flex items-baseline font-serif text-[1.65rem] leading-none tracking-[-0.01em] text-fg sm:text-[1.9rem]",
        className,
      )}
    >
      <span aria-hidden="true">Scent</span>
      <span aria-hidden="true" className="italic">
        log
      </span>
      <span
        aria-hidden="true"
        className="ml-0.5 inline-block size-[0.42rem] translate-y-[-0.05rem] rounded-full bg-accent transition-transform duration-300 group-hover:scale-125"
      />
    </Link>
  );
}
