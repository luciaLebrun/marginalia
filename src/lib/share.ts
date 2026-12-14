import { parseBookKey } from "@/lib/books";
import { parseTerm } from "@/lib/search";

/**
 * Where a share lands (MRG-125). Installed on a phone, Marginalia is a share
 * target: a reader in a bookshop's app, a review or a browser tab shares the
 * book to us, and capture starts from there instead of from a blank search.
 *
 * Pure, and every input is untrusted — the three fields arrive from whatever
 * app shared, and Android routinely puts the link in `text` rather than `url`.
 * The answer is always a path on this site, rebuilt from parsed parts, never
 * a shared address followed as given, so it cannot become an open redirect.
 *
 *   - a Google Books or Open Library work link opens that book directly
 *   - anything else with words in it searches them as a title and an author
 *   - nothing usable lands where the bar's Log slot does
 */
export interface Shared {
  title?: unknown;
  text?: unknown;
  url?: unknown;
}

export const SHARE_FALLBACK = "/search?log=1";

const LINK = /https?:\/\/\S+/gi;

export function shareDestination(shared: Shared): string {
  const title = parseTerm(shared.title);
  const text = parseTerm(shared.text);
  const url = parseTerm(shared.url);

  for (const link of [url, ...links(text), ...links(title)]) {
    const key = bookKeyFromLink(link);
    if (key) return `/book/${key}`;
  }

  // The page's title names the book more often than the message around the
  // link does ("Check out … on Goodreads"), so it is read first.
  const query = queryFrom(withoutLinks(title)) ?? queryFrom(withoutLinks(text));
  if (!query) return SHARE_FALLBACK;
  const params = new URLSearchParams({ title: query.title });
  if (query.author) params.set("author", query.author);
  return `/search?${params}`;
}

function links(value: string): string[] {
  return value.match(LINK) ?? [];
}

function withoutLinks(value: string): string {
  return value.replaceAll(LINK, " ").replaceAll(/\s+/g, " ").trim();
}

/**
 * A book key from a link to one of our two sources, or null. Only the hosts
 * we know, and only through `parseBookKey()`, the guard every key passes.
 * An Open Library *edition* link (`/books/OL…M`) is not a work: it becomes a
 * search rather than a guess at its work.
 */
export function bookKeyFromLink(raw: string): string | null {
  let link: URL;
  try {
    link = new URL(raw);
  } catch {
    return null;
  }
  const host = link.hostname.replace(/^www\./, "");

  if (host === "openlibrary.org") {
    const work = /^\/works\/(OL\d+W)(?:\/|$)/.exec(link.pathname)?.[1];
    return work ? parseBookKey(work) : null;
  }

  // books.google.com/books?id=…, any country's books.google.*, and Play Books.
  const google =
    host === `books.${googleDomain(host.slice("books.".length))}` ||
    (host === "play.google.com" && link.pathname.startsWith("/store/books/"));
  if (google) {
    const id = link.searchParams.get("id");
    return id ? parseBookKey(`gb:${id}`) : null;
  }

  // The newer address: google.com/books/edition/<slug>/<volume id>.
  if (host === googleDomain(host)) {
    const id = /^\/books\/edition\/[^/]*\/([^/?#]+)/.exec(link.pathname)?.[1];
    return id ? parseBookKey(`gb:${id}`) : null;
  }

  return null;
}

/** Google's own domain in any country — google.com, google.fr, google.co.uk — or "". */
function googleDomain(host: string): string {
  return /^google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host) ? host : "";
}

/** Sites that sign the titles of their pages, stripped from the end. */
const SITE =
  /\s*(?:[|\-–—·]\s*)?(?:on\s+)?(?:goodreads|google books|google play|babelio|amazon(?:\.[a-z.]+)?|fnac|open library|storygraph|the storygraph|kobo|wikipedia)\b.*$/i;

/**
 * A title and, where the words give one, an author. Shared words are a page
 * title or a sentence around a link, so this reads the two shapes they take:
 * "Dune by Frank Herbert" and "Dune - Frank Herbert - Babelio".
 */
export function queryFrom(words: string): { title: string; author: string } | null {
  let rest = words
    .replace(/^(?:check out|i(?:'|’)m reading|reading|currently reading)\s+/i, "")
    .replace(SITE, "")
    .replaceAll(/["“”«»]/g, "")
    .trim();
  if (!rest) return null;

  let author = "";
  const by = /^(.+)\s+by\s+(.+)$/i.exec(rest);
  if (by) {
    rest = by[1] ?? "";
    author = by[2] ?? "";
  } else {
    const [first = "", second] = rest.split(/\s+[-–—|]\s+/);
    if (second !== undefined) {
      rest = first;
      author = second;
    }
  }

  // A subtitle narrows the search to one edition's wording: the title alone.
  const title = (rest.split(":")[0] ?? "").trim();
  if (!title) return null;
  return { title, author: author.replace(/[(,].*$/, "").trim() };
}
