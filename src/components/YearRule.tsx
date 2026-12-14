import Link from "next/link";

/**
 * A full-width ruled band, not a hairline. Chronology is the structure this
 * shelf is ordered by, so it is drawn at a scale that carries across a
 * viewport rather than set in the page's smallest type.
 */
export function YearRule({
  year,
  count,
  rest = false,
  href,
  hrefLabel,
  id,
  note,
}: Readonly<{
  /** The group's name: a year, or an author or category (MRG-072). */
  year: string;
  count: number;
  /** The group with nothing to file it under — "Undated" and its kin. */
  rest?: boolean;
  /**
   * Makes the name a link — the author order's search (MRG-116), a year's
   * review (MRG-126).
   */
  href?: string;
  /** The link's name where the bare group name would not say where it goes. */
  hrefLabel?: string;
  /** The heading's id, for a section the rule names (MRG-126). */
  id?: string;
  /** The right edge's words in place of the book count (MRG-126). */
  note?: string;
}>) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-y border-ink bg-paper-sunk px-3 py-2 max-sm:sticky max-sm:top-0 max-sm:z-10 max-sm:-mx-4 max-sm:border-0 max-sm:bg-paper/75 max-sm:px-5 max-sm:py-3 max-sm:backdrop-blur-xl">
      {/* An author or a category can run long; it wraps balanced rather than
          pushing the count off the band. */}
      <h2
        id={id}
        className={`min-w-0 text-[1.75rem] leading-none font-semibold tracking-[-0.02em] text-balance max-sm:font-bold max-sm:tracking-[-0.03em] max-sm:[font-stretch:112%] sm:text-[2.25rem] ${rest ? "text-ink-soft" : ""}`}
      >
        {href ? (
          <Link href={href} aria-label={hrefLabel} prefetch={false} className="underline decoration-rule underline-offset-4 transition-colors hover:decoration-ink">
            {year}
          </Link>
        ) : (
          year
        )}
      </h2>
      <span className="band-label shrink-0 text-ink-soft">
        {note ?? `${count} ${count === 1 ? "book" : "books"}`}
      </span>
    </div>
  );
}
