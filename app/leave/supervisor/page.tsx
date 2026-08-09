import { redirect } from "next/navigation";
import LeaveTable from "@/components/leave/leave-table";
import { getLeaveSession } from "@/lib/leave/server";
import type { LeaveRequest } from "@/lib/leave/types";

export default async function SupervisorLeavePage() {
  const session = await getLeaveSession();
  if (!session.user) redirect("/login");
  if (!session.employee) redirect("/unauthorized");
  let query = (session.localTestMode ? session.admin : session.supabase).from("leave_requests").select(`id, employee_id, submitted_supervisor_id, leave_type_id, start_date, end_date, hours, employee_comments, status, submitted_at, updated_at, supervisor_decision, supervisor_comments, supervisor_reviewed_at, hr_decision, hr_comments, hr_reviewed_at, employee:employee_id (full_name, email), leave_type:leave_type_id (id, code, display_name)`).order("submitted_at", { ascending: false });
  if (!session.localTestMode) query = query.eq("submitted_supervisor_id", session.employee.id);
  const { data, error } = await query;
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"><div><h1 className="text-3xl font-semibold text-slate-950">Supervisor Leave Review</h1><p className="mt-1 text-sm text-slate-600">Requests remain assigned to the supervisor recorded when they were submitted.</p></div>{error ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Assigned leave requests are unavailable. The approved migration may still need to be applied.</p> : <LeaveTable requests={(data ?? []) as LeaveRequest[]} showEmployee />}</main>;
}
