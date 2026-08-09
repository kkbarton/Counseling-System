import { redirect } from "next/navigation";
import LeaveNav from "@/components/leave/leave-nav";
import { getLeaveSession, isHr } from "@/lib/leave/server";

export default async function LeaveLayout({ children }: { children: React.ReactNode }) {
  const session = await getLeaveSession();
  if (!session.user) redirect("/login");
  if (!session.employee) return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6"><div className="max-w-lg rounded-2xl border bg-white p-8 text-center shadow-sm"><h1 className="text-2xl font-semibold">Employee record required</h1><p className="mt-3 text-slate-600">{session.error}</p></div></main>;

  const [counselingAccess, activeDirectReports, assignedLeaveReviews] = await Promise.all([
    session.supabase.rpc("user_can_access_counseling", { user_email: session.user.email }),
    session.admin
      .from("anc_employees")
      .select("id", { count: "exact", head: true })
      .eq("supervisor_id", session.employee.id)
      .eq("is_active", true),
    session.supabase
      .from("leave_requests")
      .select("id", { count: "exact", head: true })
      .eq("submitted_supervisor_id", session.employee.id)
      .eq("status", "pending_supervisor_review"),
  ]);

  const permissions = {
    canAccessCounseling: counselingAccess.data === true,
    canReviewAsSupervisor: session.localTestMode || (activeDirectReports.count ?? 0) > 0 || (assignedLeaveReviews.count ?? 0) > 0,
    canReviewAsHr: session.localTestMode || isHr(session.employee),
  };

  return <div className="min-h-screen bg-slate-100"><LeaveNav employee={session.employee} permissions={permissions} />{children}</div>;
}
