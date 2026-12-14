import Link from "next/link";

import { BottomBar } from "./BottomBar";
import { FavouriteCell } from "./Favourites";
import { Masthead } from "./Masthead";
import { Place } from "./Place";
import { Rating } from "./Rating";
import { YearRule } from "./YearRule";
import { bandColor } from "@/lib/color";
import { bookPath } from "@/lib/client-safe";
import { DIARY_LINK } from "@/lib/masthead-link";
import { cellDate, slipDate } from "@/lib/slip-date";
import type { YearCount, YearRead, YearReview as Review } from "@/lib/year";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const NUMBER = new Intl.NumberFormat("en-GB");

function books(count: number): string {
  return `${count} ${count === 1 ? "book" : "books"}`;
}

/**
 * A year in review (MRG-126): the reader's year counted from their own diary.
 * Private, like Margins. The record is the page — three figures, then the
 * months drawn as the year's own books, the spread of ratings, and the books
 * the year is remembered by — and every count is one the diary already holds,
 * so nothing here is estimated. Where a book has no page count, the page says
 * how many of the year's books the total covers rather than implying all.
 *
 * `base` is where year links point: `/year`, or the dev harness's own.
 */
export function YearReview({
  review,
  tally,
  undated,
  base = "/year",
}: Readonly<{ review: Review; tally: YearCount[]; undated: number; base?: string }>) {
  const count = review.reads.length;

  return (
    <>
      <Place>
        <main className="flex-1">
          <Masthead
            name={String(review.year)}
            span="Year in review"
            count={count}
            tally={count === 0 ? "Nothing logged this year" : `${books(count)} logged`}
            link={[DIARY_LINK]}
          />

          <div className="flex flex-col gap-10 px-4 py-6 sm:px-6">
            {count === 0 ? <Empty year={review.year} /> : <Year review={review} />}

            {tally.length > 1 && (
              <section aria-labelledby="every-year" className="flex flex-col gap-4">
                <YearRule id="every-year" year="Every year" count={tally.reduce((sum, y) => sum + y.count, 0)} />
                <Years tally={tally} year={review.year} base={base} />
              </section>
            )}

            {undated > 0 && (
              <p className="max-w-[38rem] text-[0.8125rem] leading-relaxed text-ink-soft">
                {undated === 1
                  ? "One read has no date, so it is not counted in any year."
                  : `${undated} reads have no date, so they are not counted in any year.`}{" "}
                Give a read its date from its book’s page.
              </p>
            )}
          </div>
        </main>
      </Place>
      <BottomBar />
    </>
  );
}

function Year({ review }: Readonly<{ review: Review }>) {
  return (
    <>
      <Figures review={review} />

      <section aria-labelledby="by-month" className="flex flex-col gap-4">
        <YearRule id="by-month" year="Month by month" count={review.reads.length} />
        <Months months={review.months} />
      </section>

      {review.ratings.rated > 0 && (
        <section aria-labelledby="ratings" className="flex flex-col gap-4">
          <YearRule id="ratings" year="Ratings" count={review.ratings.rated} note={`${review.ratings.rated} rated`} />
          <Ratings review={review} />
        </section>
      )}

      {review.best && (
        <section aria-labelledby="best" className="flex flex-col gap-4">
          <YearRule id="best" year="Rated highest" count={review.best.reads.length} note={`${review.best.rating} of 5`} />
          <ol className="favourites-grid">
            {review.best.reads.map((read) => (
              <li key={read.id} className="flex flex-col">
                <FavouriteCell book={{ ...read, bookId: read.id }} linked />
              </li>
            ))}
          </ol>
        </section>
      )}

      <Imprint review={review} />
    </>
  );
}

/**
 * The three figures the year is summed up by. The value outranks its label,
 * as it does on every ruled sheet in this system; on a phone each figure is a
 * row, so a five-digit page count never has to squeeze into a third of 360px.
 */
function Figures({ review }: Readonly<{ review: Review }>) {
  const { pages, ratings, rereads, reads } = review;
  const figures = [
    {
      label: "Books",
      value: NUMBER.format(reads.length),
      note: rereads === 0 ? "No rereads" : `${rereads === 1 ? "One" : rereads} of them ${rereads === 1 ? "a reread" : "rereads"}`,
    },
    {
      label: "Pages",
      value: pages.counted === 0 ? "—" : NUMBER.format(pages.total),
      note:
        pages.counted === 0
          ? "No page counts on these books"
          : pages.counted === reads.length
            ? "Across every book"
            : `Across ${pages.counted} of ${books(reads.length)} with a page count`,
    },
    {
      label: "Average rating",
      value: ratings.average === null ? "—" : ratings.average.toFixed(1),
      note: ratings.average === null ? "Nothing rated" : `Out of 5, from ${ratings.rated} rated`,
    },
  ];

  return (
    <dl className="grid grid-cols-3 border-y border-ink max-sm:grid-cols-1 max-sm:border-y-0">
      {figures.map((figure) => (
        <div
          key={figure.label}
          className="grid grid-cols-1 content-start border-r border-rule px-3 py-4 last:border-r-0 max-sm:grid-cols-[1fr_auto] max-sm:items-center max-sm:gap-x-4 max-sm:border-r-0 max-sm:border-b max-sm:px-0 max-sm:last:border-b-0"
        >
          <dt className="band-label text-ink-soft">{figure.label}</dt>
          <dd className="mt-2 text-[3.5rem] leading-[0.95] font-semibold tracking-[-0.02em] max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 max-sm:mt-0 max-sm:text-[2.25rem] max-sm:font-bold max-sm:[font-stretch:112%]">
            {figure.value}
          </dd>
          <dd className="mt-2 text-[0.8125rem] leading-snug text-ink-soft max-sm:mt-1">{figure.note}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The months, drawn as the year's own books: each read is one block in its
 * book's earned band colour, stacked up from the baseline in the order read.
 * A count is then something to see rather than a bar's height to estimate,
 * and every block opens its book. The count sits on each column's cap, since
 * a phone has no hover to ask for it.
 */
function Months({ months }: Readonly<{ months: YearRead[][] }>) {
  const most = Math.max(...months.map((month) => month.length));
  // The stacks stand 144px tall at most. A light year draws each read as a
  // near-square block; a heavy one thins them down, never past what a 2px
  // gap can still tell apart. The columns are only as tall as the busiest
  // month needs, so a quiet year is not a field of empty air.
  const unit = Math.max(3, Math.min(20, Math.floor((144 - (most - 1) * 2) / most)));
  const column = most * unit + (most - 1) * 2;

  return (
    <ol className="grid grid-cols-12 sm:max-w-[52rem]">
      {months.map((month, i) => {
        const name = MONTHS[i] ?? "";
        return (
        <li key={name} className="flex min-w-0 flex-col">
          <span className="sr-only">
            {name}: {books(month.length)}
          </span>
          <div
            className="flex flex-col items-center justify-end gap-[2px] border-b border-ink"
            // The busiest month's stack, plus room for its count above.
            style={{ height: `calc(${column}px + 1.5rem)` }}
          >
            {month.length > 0 && (
              <span aria-hidden="true" className="mb-1 text-[0.6875rem] font-medium text-ink-soft">
                {month.length}
              </span>
            )}
            {month.toReversed().map((read) => (
              <Link
                key={read.id}
                href={bookPath(read.sourceKey)}
                prefetch={false}
                transitionTypes={["sheet-up"]}
                title={`${read.title}, ${cellDate(read.readAt)}`}
                aria-label={`${read.title}, read ${slipDate(read.readAt)}`}
                className="block w-[min(1.5rem,70%)] shrink-0 transition-[outline-color] hover:outline-2 hover:outline-offset-1 hover:outline-ink max-sm:rounded-[2px]"
                style={{ height: unit, background: bandColor(read.coverColor, read.sourceKey) }}
              />
            ))}
          </div>
          <span aria-hidden="true" className="band-label pt-2 text-center text-ink-soft">
            <span className="sm:hidden">{name.slice(0, 1)}</span>
            <span className="max-sm:hidden">{name.slice(0, 3)}</span>
          </span>
        </li>
        );
      })}
    </ol>
  );
}

/** The spread of ratings: one ink bar per mark, highest first, count at its tip. */
function Ratings({ review }: Readonly<{ review: Review }>) {
  const { bins, rated } = review.ratings;
  const most = Math.max(...bins.map((bin) => bin.count));
  const unrated = review.reads.length - rated;

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex max-w-[34rem] flex-col gap-2.5">
        {bins.map((bin) => (
          <li key={bin.value} className="grid grid-cols-[auto_1fr] items-center gap-4">
            <Rating value={bin.value} tone="currentColor" size={12} />
            <span className="flex items-center gap-2">
              {bin.count > 0 && (
                <span
                  aria-hidden="true"
                  className="h-2.5 bg-ink max-sm:rounded-r-[2px] max-sm:bg-[var(--color-ink)]"
                  style={{ width: `calc((100% - 2rem) * ${bin.count / most})` }}
                />
              )}
              <span className={`text-[0.8125rem] font-medium ${bin.count === 0 ? "text-ink-soft" : ""}`}>
                <span className="sr-only">: </span>
                {bin.count === 0 ? <span aria-hidden="true">·</span> : bin.count}
                <span className="sr-only">{bin.count === 0 ? "none" : ""}</span>
              </span>
            </span>
          </li>
        ))}
      </ul>
      {unrated > 0 && (
        <p className="text-[0.8125rem] text-ink-soft">
          {unrated === 1 ? "One read" : `${unrated} reads`} left unrated.
        </p>
      )}
    </div>
  );
}

/** The year's facts as an imprint: label in the band voice, value in ink. */
function Imprint({ review }: Readonly<{ review: Review }>) {
  const first = review.reads[0];
  const last = review.reads.at(-1);
  const rows: { label: string; value: React.ReactNode }[] = [];

  if (first) rows.push({ label: "First", value: <BookLine read={first} detail={cellDate(first.readAt)} /> });
  if (last && last !== first) rows.push({ label: "Last", value: <BookLine read={last} detail={cellDate(last.readAt)} /> });
  if (review.longest) {
    rows.push({
      label: "Longest",
      value: <BookLine read={review.longest} detail={`${NUMBER.format(review.longest.pageCount)} pages`} />,
    });
  }
  if (review.author) {
    rows.push({ label: "Most read", value: `${review.author.name} · ${books(review.author.count)}` });
  }

  return (
    <dl className="flex max-w-[44rem] flex-col border-t border-rule">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-4 border-b border-rule py-3">
          <dt className="band-label text-ink-soft">{row.label}</dt>
          <dd className="min-w-0 text-[0.9375rem] font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function BookLine({ read, detail }: Readonly<{ read: YearRead; detail: string }>) {
  return (
    <>
      <Link
        href={bookPath(read.sourceKey)}
        prefetch={false}
        transitionTypes={["sheet-up"]}
        className="underline decoration-rule underline-offset-4 transition-colors hover:decoration-ink"
      >
        {read.title}
      </Link>
      <span className="text-ink-soft"> · {detail}</span>
    </>
  );
}

/**
 * Books per year: one column a year, each opening its own review. The year on
 * this page is drawn in ink and set bold under its column; the others are soft
 * ink, so the colour is never the only mark of which one is open.
 */
function Years({ tally, year, base }: Readonly<{ tally: YearCount[]; year: number; base: string }>) {
  const most = Math.max(...tally.map((y) => y.count));

  return (
    <ol className="flex overflow-x-auto pb-1">
      {tally.map((y) => {
        const here = y.year === year;
        return (
          <li key={y.year} className="w-16 shrink-0">
            <Link
              href={`${base}/${y.year}`}
              aria-current={here ? "page" : undefined}
              aria-label={`${y.year}, ${books(y.count)}`}
              className="group flex flex-col items-center"
            >
              <span className="flex h-24 w-full flex-col items-center justify-end gap-1 border-b border-ink">
                <span className="text-[0.6875rem] font-medium text-ink-soft">{y.count}</span>
                {y.count > 0 && (
                  <span
                    className={`w-6 transition-colors max-sm:rounded-t-[2px] ${here ? "bg-ink max-sm:bg-[var(--color-ink)]" : "bg-ink-soft group-hover:bg-ink"}`}
                    style={{ height: `${(y.count / most) * 4.5}rem` }}
                  />
                )}
              </span>
              <span
                className={`pt-2 text-[0.8125rem] underline-offset-4 ${here ? "font-semibold" : "text-ink-soft underline decoration-rule group-hover:decoration-ink"}`}
              >
                {y.year}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** A year with nothing in it: says how a read gets here, invents nothing. */
function Empty({ year }: Readonly<{ year: number }>) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-[1.75rem] leading-none font-semibold tracking-[-0.02em] text-balance sm:text-[2.25rem]">
        Nothing logged in {year}
      </h2>
      <p className="max-w-[34rem] text-[0.9375rem] leading-relaxed text-ink-soft">
        A read lands in the year it was finished. Log a book with the date you closed it, and its year fills in
        here: the months, the pages, and the ratings you gave.
      </p>
      <Link
        href={DIARY_LINK.href}
        transitionTypes={["nav-swap"]}
        className="press band-label inline-flex self-start border border-ink px-3 py-2.5 transition-colors hover:bg-band-fiction"
      >
        Open your diary
      </Link>
    </section>
  );
}
