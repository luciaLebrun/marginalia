import { eq } from "drizzle-orm";

import { getDb, schema } from "@/db";

/**
 * A year in review (MRG-126): one reader's year, counted from their own
 * diary. Private, like Margins — rendered for its owner only — and read from
 * Postgres alone, so it keeps working when both book sources are down.
 *
 * One query fetches every read; the rest is pure, so the counting is tested
 * without a database. A read belongs to the year of its `read_at`. An undated
 * read belongs to no year, and the page says how many there are rather than
 * guessing a year for them.
 */
export interface YearRead {
  id: string;
  sourceKey: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverUrl: string | null;
  coverColor: string | null;
  rating: number | null;
  readAt: Date | null;
  isReread: boolean;
  pageCount: number | null;
}

export async function getReads(userId: string): Promise<YearRead[]> {
  const rows = await getDb()
    .select({
      id: schema.log.id,
      sourceKey: schema.book.sourceKey,
      title: schema.book.title,
      authors: schema.book.authors,
      coverId: schema.book.coverId,
      coverUrl: schema.book.coverUrl,
      coverColor: schema.book.coverColor,
      rating: schema.log.rating,
      readAt: schema.log.readAt,
      isReread: schema.log.isReread,
      pageCount: schema.book.pageCount,
    })
    .from(schema.log)
    .innerJoin(schema.book, eq(schema.log.bookId, schema.book.id))
    .where(eq(schema.log.userId, userId));

  return rows.map((row) => ({
    ...row,
    // numeric comes back as a string; the page wants a number or nothing.
    rating: row.rating === null ? null : Number(row.rating),
    readAt: row.readAt === null ? null : new Date(row.readAt),
  }));
}

/** The earliest and latest years this page will open, to refuse junk. */
const FIRST_YEAR = 1900;
const LAST_YEAR = 2100;

/** A year from the address, or null for anything that is not one. */
export function parseYear(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  return year >= FIRST_YEAR && year <= LAST_YEAR ? year : null;
}

function yearOf(read: YearRead): number | null {
  // `read_at` is a date column, parsed as UTC midnight: read it back in UTC,
  // as the shelf's year bands do, or a 1 January read slips into the year before.
  return read.readAt ? read.readAt.getUTCFullYear() : null;
}

export interface YearCount {
  year: number;
  count: number;
}

/**
 * Books per year, oldest first, from the first dated year to the last. A year
 * inside that run with nothing logged stays in as a zero: leaving it out
 * would draw two distant years as neighbours.
 */
export function yearsTally(reads: readonly YearRead[]): YearCount[] {
  const counts = new Map<number, number>();
  for (const read of reads) {
    const year = yearOf(read);
    if (year !== null) counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  if (counts.size === 0) return [];
  const years = [...counts.keys()];
  const tally: YearCount[] = [];
  for (let year = Math.min(...years); year <= Math.max(...years); year++) {
    tally.push({ year, count: counts.get(year) ?? 0 });
  }
  return tally;
}

/** The year /year opens on: the latest with a dated read, else this one. */
export function latestYear(reads: readonly YearRead[], now = new Date()): number {
  const tally = yearsTally(reads);
  return tally.at(-1)?.year ?? now.getUTCFullYear();
}

export function undatedCount(reads: readonly YearRead[]): number {
  return reads.filter((read) => read.readAt === null).length;
}

export interface RatingBin {
  /** 0.5 to 5. */
  value: number;
  count: number;
}

export interface YearReview {
  year: number;
  /** Every read dated this year, rereads included, oldest first. */
  reads: YearRead[];
  rereads: number;
  /** Twelve months, January first, each oldest first. */
  months: YearRead[][];
  /** Pages across the reads whose book has a page count, and how many do. */
  pages: { total: number; counted: number };
  ratings: {
    /** Highest first. Half steps appear only when the year used one. */
    bins: RatingBin[];
    rated: number;
    average: number | null;
  };
  /** The year's highest rating, its books (one read each, up to four). */
  best: { rating: number; reads: YearRead[] } | null;
  longest: (YearRead & { pageCount: number }) | null;
  /** An author read more than once this year, the most-read. */
  author: { name: string; count: number } | null;
}

const BEST = 4;

type Dated = YearRead & { readAt: Date };
type Paged = YearRead & { pageCount: number };
type Rated = YearRead & { rating: number };

export function reviewYear(all: readonly YearRead[], year: number): YearReview {
  const reads = all
    .filter((read): read is Dated => yearOf(read) === year)
    .toSorted((a, b) => a.readAt.getTime() - b.readAt.getTime());

  const months: YearRead[][] = Array.from({ length: 12 }, () => []);
  for (const read of reads) months[read.readAt.getUTCMonth()]?.push(read);

  const paged = reads.filter((read): read is Dated & Paged => read.pageCount !== null && read.pageCount > 0);
  const rated = reads.filter((read): read is Dated & Rated => read.rating !== null);

  return {
    year,
    reads,
    rereads: reads.filter((read) => read.isReread).length,
    months,
    pages: { total: paged.reduce((sum, read) => sum + read.pageCount, 0), counted: paged.length },
    ratings: {
      bins: ratingBins(rated.map((read) => read.rating)),
      rated: rated.length,
      average: rated.length === 0 ? null : rated.reduce((sum, read) => sum + read.rating, 0) / rated.length,
    },
    best: best(rated),
    longest: paged.reduce<Paged | null>((top, read) => (top === null || read.pageCount > top.pageCount ? read : top), null),
    author: mostRead(reads),
  };
}

/**
 * The spread of ratings, highest first. A reader who never gives a half star
 * gets five rows, not ten with every other one empty.
 */
export function ratingBins(ratings: readonly number[]): RatingBin[] {
  const halves = ratings.some((rating) => rating % 1 !== 0);
  const step = halves ? 0.5 : 1;
  const bins: RatingBin[] = [];
  for (let value = 5; value >= step; value -= step) {
    bins.push({ value, count: ratings.filter((rating) => rating === value).length });
  }
  return bins;
}

function best(rated: readonly Rated[]): YearReview["best"] {
  if (rated.length === 0) return null;
  const rating = Math.max(...rated.map((read) => read.rating));
  // One cell per book: a reread rated the same would show the jacket twice.
  const seen = new Set<string>();
  const reads = rated
    .filter((read) => read.rating === rating && !seen.has(read.sourceKey) && seen.add(read.sourceKey))
    .slice(0, BEST);
  return { rating, reads };
}

function mostRead(reads: readonly YearRead[]): YearReview["author"] {
  const counts = new Map<string, number>();
  for (const read of reads) {
    const name = read.authors[0];
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  let top: YearReview["author"] = null;
  // First reached wins a tie, and reads are oldest first: the earlier author.
  for (const [name, count] of counts) {
    if (count > 1 && (top === null || count > top.count)) top = { name, count };
  }
  return top;
}
