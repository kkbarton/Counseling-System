import Link from "next/link";
import StatusBadge from "@/components/leave/status-badge";
import { formatDate, relationOne, type LeaveRequest } from "@/lib/leave/types";

type ReviewContext = "supervisor" | "hr";

function actionText(request: LeaveRequest, reviewContext?: ReviewContext) {
  if (reviewContext === "supervisor" && request.status === "pending_supervisor_review") return "Review";
  if (reviewContext === "hr" && ["pending_hr_review", "hr_approved"].includes(request.status)) return "Review";
  return "View";
}

export default function LeaveTable({
  requests,
  showEmployee = false,
  showSupervisor = false,
  showSupervisorDecision = false,
  reviewContext,
}: {
  requests: LeaveRequest[];
  showEmployee?: boolean;
  showSupervisor?: boolean;
  showSupervisorDecision?: boolean;
  reviewContext?: ReviewContext;
}) {
  if (!requests.length) return <div className="rounded-xl border border-dashed bg-white px-5 py-12 text-center text-sm text-slate-500">No leave requests found.</div>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600"><tr>
          {showEmployee ? <th className="px-4 py-3 font-medium">Employee</th> : null}
          {showSupervisor ? <th className="px-4 py-3 font-medium">Assigned Supervisor</th> : null}
          <th className="px-4 py-3 font-medium">Leave Type</th><th className="px-4 py-3 font-medium">Dates</th>
          <th className="px-4 py-3 font-medium">Hours</th><th className="px-4 py-3 font-medium">Submitted Date</th>
          {showSupervisorDecision ? <th className="px-4 py-3 font-medium">Supervisor Decision</th> : null}
          {!showEmployee && !showSupervisor ? <><th className="px-4 py-3 font-medium">Supervisor</th><th className="px-4 py-3 font-medium">HR</th></> : null}
          <th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Review / View</th>
        </tr></thead>
        <tbody className="divide-y">
          {requests.map((request) => <tr key={request.id} className="hover:bg-slate-50">
            {showEmployee ? <td className="px-4 py-3 font-medium text-slate-900">{relationOne(request.employee)?.full_name ?? "—"}</td> : null}
            {showSupervisor ? <td className="px-4 py-3">{relationOne(request.supervisor)?.full_name ?? "—"}</td> : null}
            <td className="px-4 py-3">{relationOne(request.leave_type)?.display_name ?? "—"}</td>
            <td className="whitespace-nowrap px-4 py-3">{formatDate(request.start_date)} – {formatDate(request.end_date)}</td>
            <td className="px-4 py-3">{request.hours}</td><td className="px-4 py-3">{formatDate(request.submitted_at)}</td>
            {showSupervisorDecision ? <td className="px-4 py-3 capitalize">{request.supervisor_decision ?? "Pending"}</td> : null}
            {!showEmployee && !showSupervisor ? <><td className="px-4 py-3 capitalize">{request.supervisor_decision ?? "Pending"}</td><td className="px-4 py-3 capitalize">{request.hr_decision ?? "Pending"}</td></> : null}
            <td className="px-4 py-3"><StatusBadge status={request.status} /></td>
            <td className="px-4 py-3"><Link className="font-medium text-red-700 hover:text-red-900" href={`/leave/${request.id}`}>{actionText(request, reviewContext)}</Link></td>
          </tr>)}
        </tbody>
      </table>
    </div>
  );
}
