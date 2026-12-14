import { describe, expect, it } from "vitest";

import { bookKeyFromLink, queryFrom, SHARE_FALLBACK, shareDestination } from "./share";

describe("bookKeyFromLink", () => {
  it("reads a Google Books volume from any country's host and from Play Books", () => {
    expect(bookKeyFromLink("https://books.google.com/books?id=B1hSG45JCX4C&hl=en")).toBe("gb:B1hSG45JCX4C");
    expect(bookKeyFromLink("https://books.google.fr/books?id=B1hSG45JCX4C")).toBe("gb:B1hSG45JCX4C");
    expect(bookKeyFromLink("https://play.google.com/store/books/details?id=B1hSG45JCX4C")).toBe("gb:B1hSG45JCX4C");
  });

  it("reads the newer google.com/books/edition address", () => {
    expect(bookKeyFromLink("https://www.google.com/books/edition/Dune/B1hSG45JCX4C?hl=fr&gbpv=0")).toBe(
      "gb:B1hSG45JCX4C",
    );
  });

  it("reads an Open Library work, with or without its slug", () => {
    expect(bookKeyFromLink("https://openlibrary.org/works/OL893415W/Dune")).toBe("OL893415W");
    expect(bookKeyFromLink("https://openlibrary.org/works/OL893415W")).toBe("OL893415W");
  });

  it("turns down an edition, a foreign host, a bad id and a non-URL", () => {
    expect(bookKeyFromLink("https://openlibrary.org/books/OL7353617M/Dune")).toBeNull();
    expect(bookKeyFromLink("https://evil.example/books?id=B1hSG45JCX4C")).toBeNull();
    expect(bookKeyFromLink("https://books.google.com.evil.example/books?id=B1hSG45JCX4C")).toBeNull();
    expect(bookKeyFromLink("https://books.google.com/books?id=../../oauth")).toBeNull();
    expect(bookKeyFromLink("not a link")).toBeNull();
  });
});

describe("queryFrom", () => {
  it("splits 'title by author'", () => {
    expect(queryFrom("Dune by Frank Herbert")).toEqual({ title: "Dune", author: "Frank Herbert" });
  });

  it("drops the site that signs a page title", () => {
    expect(queryFrom("Dune - Frank Herbert - Babelio")).toEqual({ title: "Dune", author: "Frank Herbert" });
    expect(queryFrom("Dune by Frank Herbert | Goodreads")).toEqual({ title: "Dune", author: "Frank Herbert" });
    expect(queryFrom("Check out Dune by Frank Herbert on Goodreads")).toEqual({
      title: "Dune",
      author: "Frank Herbert",
    });
  });

  it("keeps the title alone when there is no author, and drops a subtitle", () => {
    expect(queryFrom("Dune: Deluxe Edition")).toEqual({ title: "Dune", author: "" });
    expect(queryFrom("« La Horde du Contrevent »")).toEqual({ title: "La Horde du Contrevent", author: "" });
  });

  it("gives nothing for words that are only a site", () => {
    expect(queryFrom("Goodreads")).toBeNull();
    expect(queryFrom("   ")).toBeNull();
  });
});

describe("shareDestination", () => {
  it("opens the book when any field carries a source link", () => {
    expect(shareDestination({ url: "https://openlibrary.org/works/OL893415W/Dune" })).toBe("/book/OL893415W");
    // Android puts the link in `text`.
    expect(shareDestination({ title: "Dune", text: "Dune https://books.google.fr/books?id=B1hSG45JCX4C" })).toBe(
      "/book/gb:B1hSG45JCX4C",
    );
  });

  it("searches the words when the link is not one of ours", () => {
    expect(
      shareDestination({
        title: "Dune by Frank Herbert | Goodreads",
        text: "https://www.goodreads.com/book/show/44767458-dune",
      }),
    ).toBe("/search?title=Dune&author=Frank+Herbert");
    expect(shareDestination({ text: "Dune https://a.co/d/xyz" })).toBe("/search?title=Dune");
  });

  it("falls back to Log for nothing, junk, or arrays", () => {
    expect(shareDestination({})).toBe(SHARE_FALLBACK);
    expect(shareDestination({ url: "https://example.com/" })).toBe(SHARE_FALLBACK);
    expect(shareDestination({ title: 42, text: { a: 1 } })).toBe(SHARE_FALLBACK);
  });

  it("only ever answers with a path on this site", () => {
    for (const url of ["//evil.example", "https://evil.example/works/OL1W", "javascript:alert(1)"]) {
      const to = shareDestination({ url, title: url });
      expect(to.startsWith("/") && !to.startsWith("//")).toBe(true);
    }
  });
});
