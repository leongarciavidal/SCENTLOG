import { cn } from "@/lib/utils";

import type { ListCardData } from "../queries";
import { familyTint } from "../tones";

/**
 * List cover: the uploaded image, or an editorial composition built from the
 * list itself — a strip of family tones plus the first fragrance names.
 */
export function ListCover({
  list,
  className,
  large = false,
}: {
  list: ListCardData;
  className?: string;
  large?: boolean;
}) {
  if (list.cover_image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={list.cover_image_url}
        alt=""
        className={cn("fade-in aspect-[3/2] w-full rounded-md object-cover", className)}
      />
    );
  }

  const preview = [...list.preview].sort((a, b) => a.position - b.position).slice(0, 4);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex aspect-[3/2] w-full flex-col justify-between overflow-hidden rounded-md bg-surface p-5 ring-1 ring-line ring-inset",
        large && "p-8 sm:p-10",
        className,
      )}
    >
      <div className="absolute inset-y-0 right-0 flex w-1/3">
        {(preview.length ? preview : [{ fragrance: null }]).map((item, index) => (
          <span
            key={index}
            className="flex-1"
            style={{ background: familyTint(item.fragrance?.family?.slug, 30) }}
          />
        ))}
      </div>
      <span
        className={cn(
          "relative max-w-[60%] leading-[1.1] font-semibold tracking-[-0.02em] text-fg",
          large ? "line-clamp-4 text-[1.5rem] sm:text-[2rem]" : "line-clamp-2 text-lg",
        )}
      >
        {list.title}
      </span>
      <ol
        className={cn(
          "relative flex max-w-[60%] flex-col gap-0.5",
          // On narrow screens a long title needs the room.
          large ? "max-sm:hidden" : "[&>li:nth-child(n+3)]:hidden",
        )}
      >
        {preview.map((item, index) =>
          item.fragrance ? (
            <li key={index} className="folio truncate text-fg-muted">
              {item.fragrance.name}
            </li>
          ) : null,
        )}
      </ol>
    </div>
  );
}
