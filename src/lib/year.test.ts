import { describe, expect, it } from "vitest";

import {
  latestYear,
  parseYear,
  ratingBins,
  reviewYear,
  undatedCount,
  yearsTally,
  type YearRead,
} from "./year";

let next = 0;
function read(over: Partial<YearRead> & { at?: string | null } = {}): YearRead {
  const { at = "2026-03-05", ...rest } = over;
  next += 1;
  return {
    id: `log-${next}`,
    sourceKey: `OL${next}W`,
    title: `Book ${next}`,
    authors: ["Someone"],
    coverId: null,
    coverUrl: null,
    coverColor: null,
    rating: null,
    readAt: at === null ? null : new Date(at),
    isReread: false,
    pageCount: null,
    ...rest,
  };
}

describe("parseYear", () => {
  it("takes four digits in range and nothing else", () => {
    expect(parseYear("2026")).toBe(2026);
    expect(parseYear("1899")).toBeNull();
    expect(parseYear("26")).toBeNull();
    expect(parseYear("2026a")).toBeNull();
    expect(parseYear("２０２６")).toBeNull();
  });
});

describe("yearsTally", () => {
  it("counts dated reads per year and keeps empty years inside the run", () => {
    const reads = [read({ at: "2023-06-01" }), read({ at: "2025-01-01" }), read({ at: "2025-12-31" }), read({ at: null })];
    expect(yearsTally(reads)).toEqual([
      { year: 2023, count: 1 },
      { year: 2024, count: 0 },
      { year: 2025, count: 2 },
    ]);
  });

  it("is empty when nothing is dated", () => {
    expect(yearsTally([read({ at: null })])).toEqual([]);
  });
});

describe("latestYear", () => {
  it("is the latest dated year, else the current one", () => {
    expect(latestYear([read({ at: "2024-02-02" }), read({ at: "2025-02-02" })])).toBe(2025);
    expect(latestYear([read({ at: null })], new Date("2026-07-01"))).toBe(2026);
  });
});

describe("undatedCount", () => {
  it("counts reads with no date", () => {
    expect(undatedCount([read({ at: null }), read(), read({ at: null })])).toBe(2);
  });
});

describe("ratingBins", () => {
  it("uses whole steps when no half rating was given", () => {
    expect(ratingBins([5, 4, 4]).map((bin) => [bin.value, bin.count])).toEqual([
      [5, 1],
      [4, 2],
      [3, 0],
      [2, 0],
      [1, 0],
    ]);
  });

  it("uses half steps once one was given", () => {
    const bins = ratingBins([3.5, 4]);
    expect(bins).toHaveLength(10);
    expect(bins[0]).toEqual({ value: 5, count: 0 });
    expect(bins.find((bin) => bin.value === 3.5)?.count).toBe(1);
    expect(bins.at(-1)?.value).toBe(0.5);
  });
});

describe("reviewYear", () => {
  it("keeps the year's reads only, oldest first, by UTC month", () => {
    const reads = [
      read({ at: "2026-01-01", title: "First" }),
      read({ at: "2025-12-31" }),
      read({ at: "2026-12-31", title: "Last" }),
      read({ at: "2026-01-20", title: "Second" }),
      read({ at: null }),
    ];
    const review = reviewYear(reads, 2026);
    expect(review.reads.map((r) => r.title)).toEqual(["First", "Second", "Last"]);
    expect(review.months[0]?.map((r) => r.title)).toEqual(["First", "Second"]);
    expect(review.months[11]?.map((r) => r.title)).toEqual(["Last"]);
    expect(review.months.flat()).toHaveLength(3);
  });

  it("adds pages only where the book has a count, and says how many did", () => {
    const review = reviewYear([read({ pageCount: 300 }), read({ pageCount: 120 }), read(), read({ pageCount: 0 })], 2026);
    expect(review.pages).toEqual({ total: 420, counted: 2 });
    expect(review.longest?.pageCount).toBe(300);
  });

  it("averages the rated reads and counts rereads", () => {
    const review = reviewYear([read({ rating: 4 }), read({ rating: 3 }), read({ isReread: true })], 2026);
    expect(review.ratings.rated).toBe(2);
    expect(review.ratings.average).toBe(3.5);
    expect(review.rereads).toBe(1);
  });

  it("names the top-rated books once each, at most four", () => {
    const twice = read({ rating: 5, sourceKey: "OL9W" });
    const reads = [twice, { ...twice, id: "again", isReread: true }, ...Array.from({ length: 5 }, () => read({ rating: 5 })), read({ rating: 4 })];
    const review = reviewYear(reads, 2026);
    expect(review.best?.rating).toBe(5);
    expect(review.best?.reads).toHaveLength(4);
    expect(new Set(review.best?.reads.map((r) => r.sourceKey)).size).toBe(4);
  });

  it("names a most-read author only past one read", () => {
    expect(reviewYear([read({ authors: ["A"] }), read({ authors: ["B"] })], 2026).author).toBeNull();
    expect(
      reviewYear([read({ authors: ["A"] }), read({ authors: ["B"] }), read({ authors: ["B"] })], 2026).author,
    ).toEqual({ name: "B", count: 2 });
  });

  it("is honest about an empty year", () => {
    const review = reviewYear([read({ at: "2025-05-05" })], 2026);
    expect(review.reads).toEqual([]);
    expect(review.ratings.average).toBeNull();
    expect(review.best).toBeNull();
    expect(review.longest).toBeNull();
    expect(review.pages).toEqual({ total: 0, counted: 0 });
  });
});
