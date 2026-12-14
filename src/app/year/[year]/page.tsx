import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { YearReview } from "@/components/YearReview";
import { getAuth } from "@/lib/auth";
import { getReads, parseYear, reviewYear, undatedCount, yearsTally } from "@/lib/year";

/**
 * A year in review (MRG-126). Private, like Margins: signed-in only, and only
 * ever the reader's own year — there is no reader in the address to ask for.
 */
export default async function YearPage({ params }: PageProps<"/year/[year]">) {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  if (!session.user.username) redirect("/claim");

  const year = parseYear((await params).year);
  if (year === null) notFound();

  const reads = await getReads(session.user.id);
  return <YearReview review={reviewYear(reads, year)} tally={yearsTally(reads)} undated={undatedCount(reads)} />;
}

export async function generateMetadata({ params }: PageProps<"/year/[year]">): Promise<Metadata> {
  const year = parseYear((await params).year);
  return { title: year === null ? "Marginalia" : `${year} in review — Marginalia` };
}
