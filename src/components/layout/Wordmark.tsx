import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Wordmark: "scentlog" in Inter semibold with a brass drop — a single drop of
 * fragrance. Pure text, so it is crisp at any size and in both themes.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="SCENTLOG"
      className={cn(
        "group inline-flex items-center gap-2 text-[1.1875rem] leading-none font-semibold tracking-[-0.03em] text-fg sm:text-[1.3125rem]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-2.5 rounded-full rounded-tr-none bg-accent transition-transform duration-300 group-hover:rotate-[-20deg]"
      />
      <span aria-hidden="true">scentlog</span>
    </Link>
  );
}
