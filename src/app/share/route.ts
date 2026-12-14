import { shareDestination } from "@/lib/share";

/**
 * The manifest's share target (MRG-125): an installed Marginalia receives a
 * shared book here as `?title=&text=&url=` and passes it on to the book's
 * page or a search. No session is needed to answer — both destinations check
 * their own, and a signed-out reader lands on the door from there.
 *
 * The Location is relative on purpose: behind the tunnel `request.url` can
 * carry the container's address rather than the site's.
 */
export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams;
  const to = shareDestination({
    title: params.get("title") ?? undefined,
    text: params.get("text") ?? undefined,
    url: params.get("url") ?? undefined,
  });
  return new Response(null, { status: 303, headers: { Location: to } });
}
