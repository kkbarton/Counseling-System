import { redirect } from "next/navigation";
import LeaveTable from "@/components/leave/leave-table";
import { HR_WORKFLOW_STATUSES } from "@/lib/leave/query-scope";
import { getLeaveSession, isHr } from "@/lib/leave/server";
import type { LeaveRequest } from "@/lib/leave/types";

export default async function HrLeavePage() {
  const session = await getLeaveSession();
  if (!session.user) redirect("/login");
  if (!session.employee || (!session.localTestMode && !isHr(session.employee))) redirect("/unauthorized");
  const { data, error } = await (session.localTestMode ? session.admin : session.supabase).from("leave_requests").select(`id, employee_id, submitted_supervisor_id, leave_type_id, start_date, end_date, hours, employee_comments, status, submitted_at, updated_at, supervisor_decision, supervisor_comments, supervisor_reviewed_at, hr_decision, hr_comments, hr_reviewed_at, employee:employee_id (full_name, email), supervisor:submitted_supervisor_id (full_name), leave_type:leave_type_id (id, code, display_name)`).in("status", [...HR_WORKFLOW_STATUSES]).order("submitted_at", { ascending: false });
  return <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"><div><h1 className="text-3xl font-semibold text-slate-950">HR Leave Review</h1><p className="mt-1 text-sm text-slate-600">Review supervisor-approved requests and record final processing.</p></div>{error ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">HR leave requests are unavailable. The approved migration may still need to be applied.</p> : <LeaveTable requests={(data ?? []) as LeaveRequest[]} showEmployee showSupervisor showSupervisorDecision reviewContext="hr" />}</main>;
}
