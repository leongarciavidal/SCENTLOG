import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Section title row used across profile pages (title left, link right). */
export function ProfileSection({
  title,
  id,
  href,
  linkLabel,
  className,
  children,
}: {
  title: string;
  id: string;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-3 sm:gap-5", className)}>
      <div className="rule-title items-end">
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {href && linkLabel ? (
          <Link href={href} className="eyebrow text-fg-faint hover:text-accent">
            {linkLabel}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** Quiet empty state for a profile section. */
export function ProfileEmpty({ children }: { children: React.ReactNode }) {
  return <p className="py-4 font-serif text-h3 text-fg-muted italic">{children}</p>;
}
