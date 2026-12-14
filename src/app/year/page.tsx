import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/lib/auth";
import { getReads, latestYear } from "@/lib/year";

/** `/year` opens the latest year with a dated read, else this one (MRG-126). */
export default async function YearIndexPage() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  if (!session.user.username) redirect("/claim");

  redirect(`/year/${latestYear(await getReads(session.user.id))}`);
}
