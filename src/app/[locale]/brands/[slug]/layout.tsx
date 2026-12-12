import { notFound } from "next/navigation";

import { getBrandBySlug, getBrandProfile } from "@/features/fragrances/queries";

/**
 * Checks the house exists before the loading placeholder streams, so an
 * unknown slug still answers with a real 404 status. Both lookups are cached
 * for the request and started together: the page reuses them.
 */
export default async function BrandLayout({
  children,
  params,
}: LayoutProps<"/[locale]/brands/[slug]">) {
  const { slug } = await params;
  const [brand, profile] = await Promise.all([getBrandBySlug(slug), getBrandProfile(slug)]);
  if (!brand || !profile) notFound();
  return children;
}
