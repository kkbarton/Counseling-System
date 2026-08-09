import Link from "next/link";
import { redirect } from "next/navigation";
import ReviewForm from "@/components/leave/review-form";
import StatusBadge from "@/components/leave/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLeaveSession, isHr } from "@/lib/leave/server";
import { actionLabel, formatDate, relationOne, type LeaveAction, type LeaveRequest } from "@/lib/leave/types";
import { isUuid } from "@/lib/leave/validation";

type DetailRequest = LeaveRequest & {
  supervisor_reviewer?: { full_name: string } | { full_name: string }[] | null;
  hr_reviewer?: { full_name: string } | { full_name: string }[] | null;
};

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-sm text-slate-900">{children || "—"}</dd></div>;
}

export default async function LeaveDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ submitted?: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) redirect("/unauthorized");
  const session = await getLeaveSession();
  if (!session.user) redirect("/login");
  if (!session.employee) redirect("/unauthorized");

  const leaveClient = session.localTestMode ? session.admin : session.supabase;
  const { data, error } = await leaveClient.from("leave_requests").select(`id, employee_id, submitted_supervisor_id, leave_type_id, start_date, end_date, hours, employee_comments, status, submitted_at, updated_at, supervisor_decision, supervisor_comments, supervisor_reviewed_at, hr_decision, hr_comments, hr_reviewed_at, employee:employee_id (full_name, email), supervisor:submitted_supervisor_id (full_name), supervisor_reviewer:supervisor_reviewer_id (full_name), hr_reviewer:hr_reviewer_id (full_name), leave_type:leave_type_id (id, code, display_name)`).eq("id", id).maybeSingle();
  if (error || !data) redirect("/unauthorized");
  const request = data as DetailRequest;
  const employeeOwns = request.employee_id === session.employee.id;
  const supervisorOwns = request.submitted_supervisor_id === session.employee.id;
  const hrEligible = isHr(session.employee) && ["pending_hr_review", "hr_approved", "hr_denied", "processed"].includes(request.status);
  if (!session.localTestMode && !employeeOwns && !supervisorOwns && !hrEligible) redirect("/unauthorized");

  const { data: actionData } = await leaveClient.from("leave_request_actions").select(`id, action_type, actor_email, comments, created_at, actor:actor_employee_id (full_name)`).eq("leave_request_id", id).order("created_at", { ascending: true }).order("id", { ascending: true });
  const actions = (actionData ?? []) as LeaveAction[];
  const submitted = (await searchParams).submitted === "1";

  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
    <div><Link href="/leave" className="text-sm font-medium text-red-700 hover:text-red-900">← Back to leave requests</Link><div className="mt-4 flex flex-wrap items-center gap-3"><h1 className="text-3xl font-semibold text-slate-950">Leave Request</h1><StatusBadge status={request.status} /></div></div>
    {submitted ? <p className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">Your leave request was submitted successfully.</p> : null}
    <Card><CardHeader><CardTitle>Request details</CardTitle><CardDescription>Submitted {formatDate(request.submitted_at)}</CardDescription></CardHeader><CardContent><dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <Detail label="Employee">{relationOne(request.employee)?.full_name}</Detail><Detail label="Assigned supervisor">{relationOne(request.supervisor)?.full_name}</Detail>
      <Detail label="Leave type">{relationOne(request.leave_type)?.display_name}</Detail><Detail label="Hours">{request.hours}</Detail>
      <Detail label="Start date">{formatDate(request.start_date)}</Detail><Detail label="End date">{formatDate(request.end_date)}</Detail>
      <div className="sm:col-span-2"><Detail label="Employee comments">{request.employee_comments || "None"}</Detail></div>
    </dl></CardContent></Card>
    <div className="grid gap-6 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Supervisor review</CardTitle></CardHeader><CardContent><dl className="space-y-4"><Detail label="Decision"><span className="capitalize">{request.supervisor_decision ?? "Pending"}</span></Detail><Detail label="Reviewer">{relationOne(request.supervisor_reviewer)?.full_name}</Detail><Detail label="Reviewed">{formatDate(request.supervisor_reviewed_at)}</Detail><Detail label="Comments">{request.supervisor_comments || "None"}</Detail></dl>{(session.localTestMode || supervisorOwns) && request.status === "pending_supervisor_review" ? <div className="mt-6 border-t pt-5"><ReviewForm requestId={id} reviewer="supervisor" actions={[{ value: "approved", label: "Approve" }, { value: "denied", label: "Deny", destructive: true }]} /></div> : null}</CardContent></Card>
      <Card><CardHeader><CardTitle>HR review</CardTitle></CardHeader><CardContent><dl className="space-y-4"><Detail label="Decision"><span className="capitalize">{request.hr_decision ?? "Pending"}</span></Detail><Detail label="Reviewer">{relationOne(request.hr_reviewer)?.full_name}</Detail><Detail label="Reviewed">{formatDate(request.hr_reviewed_at)}</Detail><Detail label="Comments">{request.hr_comments || "None"}</Detail></dl>{(session.localTestMode || hrEligible) && request.status === "pending_hr_review" ? <div className="mt-6 border-t pt-5"><ReviewForm requestId={id} reviewer="hr" actions={[{ value: "approved", label: "Approve" }, { value: "denied", label: "Deny", destructive: true }]} /></div> : null}{(session.localTestMode || hrEligible) && request.status === "hr_approved" ? <div className="mt-6 border-t pt-5"><ReviewForm requestId={id} reviewer="hr" actions={[{ value: "processed", label: "Mark as Processed" }]} /></div> : null}</CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle>Action history</CardTitle><CardDescription>Permanent workflow history for this request.</CardDescription></CardHeader><CardContent>{actions.length ? <ol className="space-y-4">{actions.map((action) => <li key={action.id} className="border-l-2 border-slate-200 pl-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium text-slate-900">{actionLabel(action.action_type)}</p><time className="text-xs text-slate-500">{formatDate(action.created_at)}</time></div><p className="mt-1 text-sm text-slate-600">By {relationOne(action.actor)?.full_name ?? action.actor_email}</p>{action.comments ? <p className="mt-2 text-sm text-slate-700">{action.comments}</p> : null}</li>)}</ol> : <p className="text-sm text-slate-500">No action history is available.</p>}</CardContent></Card>
  </main>;
}
