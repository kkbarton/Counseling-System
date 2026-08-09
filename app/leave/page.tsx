import Link from "next/link";
import { redirect } from "next/navigation";
import LeaveTable from "@/components/leave/leave-table";
import { Button } from "@/components/ui/button";
import { getLeaveSession } from "@/lib/leave/server";
import type { LeaveRequest } from "@/lib/leave/types";

export default async function LeaveDashboardPage() {
  const session = await getLeaveSession();
  if (!session.user) redirect("/login");
  if (!session.employee) redirect("/unauthorized");
  let query = (session.localTestMode ? session.admin : session.supabase).from("leave_requests").select(`id, employee_id, submitted_supervisor_id, leave_type_id, start_date, end_date, hours, employee_comments, status, submitted_at, updated_at, supervisor_decision, supervisor_comments, supervisor_reviewed_at, hr_decision, hr_comments, hr_reviewed_at, employee:employee_id (full_name, email), leave_type:leave_type_id (id, code, display_name)`).order("submitted_at", { ascending: false });
  if (!session.localTestMode) query = query.eq("employee_id", session.employee.id);
  const { data, error } = await query;
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-3xl font-semibold text-slate-950">My Leave Requests</h1><p className="mt-1 text-sm text-slate-600">Track supervisor and HR review status.</p></div><Button asChild className="bg-red-700 hover:bg-red-800"><Link href="/leave/new">New Leave Request</Link></Button></div>
    {error ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Leave data is unavailable. The approved migration may still need to be applied.</p> : <LeaveTable requests={(data ?? []) as LeaveRequest[]} showEmployee={session.localTestMode} />}
  </main>;
}
