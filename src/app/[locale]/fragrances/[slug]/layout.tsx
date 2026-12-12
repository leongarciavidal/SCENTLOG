import { notFound } from "next/navigation";

import { getFragranceBySlug } from "@/features/fragrances/queries";

/**
 * Checks the fragrance exists before the loading placeholder streams, so an
 * unknown slug still answers with a real 404 status (not a 200 page that later
 * shows "not found"). The query is cached for the request: the page reuses it.
 */
export default async function FragranceLayout({
  children,
  params,
}: LayoutProps<"/[locale]/fragrances/[slug]">) {
  const { slug } = await params;
  if (!(await getFragranceBySlug(slug))) notFound();
  return children;
}
