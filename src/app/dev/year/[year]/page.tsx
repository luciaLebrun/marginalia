import { notFound } from "next/navigation";

import { getDevReader, NoDevReader } from "@/app/dev/dev-reader";
import { YearReview } from "@/components/YearReview";
import { getReads, parseYear, reviewYear, undatedCount, yearsTally } from "@/lib/year";

/**
 * Development harness for the year in review (MRG-126): the same component
 * against the seeded dev reader (`pnpm seed:dev`), since the real page is
 * behind Google OAuth. Read-only, and it 404s outside development.
 */
export default async function DevYearPage({ params }: PageProps<"/dev/year/[year]">) {
  if (process.env.NODE_ENV === "production") notFound();

  const user = await getDevReader();
  if (!user) return <NoDevReader />;

  const year = parseYear((await params).year);
  if (year === null) notFound();

  const reads = await getReads(user.id);
  return (
    <YearReview
      review={reviewYear(reads, year)}
      tally={yearsTally(reads)}
      undated={undatedCount(reads)}
      base="/dev/year"
    />
  );
}
