import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2 font-sans text-sm font-bold tracking-[0.2em] text-fg uppercase hover:text-accent sm:tracking-[0.32em]",
        className,
      )}
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
      Scentlog
    </Link>
  );
}
