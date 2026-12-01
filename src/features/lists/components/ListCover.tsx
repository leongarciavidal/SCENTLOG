import { cn } from "@/lib/utils";

import type { ListCardData } from "../queries";

const TONES: Record<string, string> = {
  amber: "#2a2520",
  gourmand: "#2b241e",
  leather: "#28231f",
  floral: "#28222a",
  chypre: "#232823",
  citrus: "#29281f",
  green: "#1f2a25",
  aromatic: "#1f2829",
  woody: "#25252a",
};
function tone(slug?: string | null) {
  const key = Object.keys(TONES).find((prefix) => slug?.startsWith(prefix));
  return key ? TONES[key] : "#2c3440";
}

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
        className={cn("aspect-[3/2] w-full rounded-md object-cover", className)}
      />
    );
  }

  const preview = [...list.preview].sort((a, b) => a.position - b.position).slice(0, 4);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex aspect-[3/2] w-full flex-col justify-between overflow-hidden bg-surface p-5",
        large && "p-8 sm:p-10",
        className,
      )}
    >
      <div className="absolute inset-y-0 right-0 flex w-1/3">
        {(preview.length ? preview : [{ fragrance: null }]).map((item, index) => (
          <span
            key={index}
            className="flex-1"
            style={{ backgroundColor: tone(item.fragrance?.family?.slug) }}
          />
        ))}
      </div>
      <span
        className={cn(
          "relative max-w-[60%] font-serif leading-[0.95] text-fg/90",
          large ? "text-[2rem] sm:text-[2.5rem]" : "text-xl",
        )}
      >
        {list.title}
      </span>
      <ol className="relative flex max-w-[60%] flex-col gap-0.5">
        {preview.map((item, index) =>
          item.fragrance ? (
            <li
              key={index}
              className="truncate text-[0.625rem] tracking-[0.15em] text-fg/50 uppercase"
            >
              {item.fragrance.name}
            </li>
          ) : null,
        )}
      </ol>
    </div>
  );
}
