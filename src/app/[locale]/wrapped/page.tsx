import { redirect } from "next/navigation";

import { requireUser } from "@/features/auth/session";
import { getWrappedYears } from "@/features/wrapped/queries";

/** /wrapped opens the current year, or the latest year with activity. */
export default async function WrappedIndex({ params }: PageProps<"/[locale]/wrapped">) {
  const { locale } = await params;
  await requireUser(locale, `/${locale}/wrapped`);
  const now = new Date().getUTCFullYear();
  const years = await getWrappedYears();
  const year = years.includes(now) || years.length === 0 ? now : years[0];
  redirect(`/${locale}/wrapped/${year}`);
}
