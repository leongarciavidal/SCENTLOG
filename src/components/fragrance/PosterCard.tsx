import { FragranceArtwork } from "./FragranceArtwork";

import { Link } from "@/i18n/navigation";

type Poster = {
  slug: string;
  name: string;
  concentration: string;
  release_year: number | null;
  image_url: string | null;
  brand: { name: string };
  family?: { slug: string } | null;
};

/**
 * Specimen poster: on phones only the artwork (+ optional meta such
 * as stars), four in a row; from sm up the house and name appear below.
 */
export function PosterCard({ fragrance, meta }: { fragrance: Poster; meta?: React.ReactNode }) {
  return (
    <Link href={`/fragrances/${fragrance.slug}`} className="group flex min-w-0 flex-col">
      {/* On phones the house and name below are hidden; screen readers still get them. */}
      <span className="sr-only sm:hidden">
        {fragrance.brand.name} {fragrance.name}
      </span>
      <FragranceArtwork
        name={fragrance.name}
        brand={fragrance.brand.name}
        concentrationShort={fragrance.concentration.toUpperCase()}
        year={fragrance.release_year}
        imageUrl={fragrance.image_url}
        familySlug={fragrance.family?.slug}
        size="compact"
      />
      <span className="mt-2.5 hidden flex-col gap-1 border-t border-rule pt-2 sm:flex">
        <span className="eyebrow truncate">{fragrance.brand.name}</span>
        <span className="font-serif text-[1.0625rem] leading-[1.15] text-fg group-hover:text-accent">
          {fragrance.name}
        </span>
      </span>
      {meta ? <span className="mt-1.5 flex text-xs text-fg-faint">{meta}</span> : null}
    </Link>
  );
}
