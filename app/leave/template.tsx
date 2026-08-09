import { getLeaveSession } from "@/lib/leave/server";

export default async function LeaveTemplate({ children }: { children: React.ReactNode }) {
  const session = await getLeaveSession();

  return <>{session.employee && session.localTestMode ? <div role="status" className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm font-bold tracking-wide text-amber-950">LOCAL TEST MODE — Elevated leave workflow access</div> : null}{children}</>;
}
