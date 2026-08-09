import { NextResponse } from "next/server";
import { getLeaveSession, sameOrigin, safeDatabaseMessage } from "@/lib/leave/server";
import { isUuid, validateReview } from "@/lib/leave/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid leave request." }, { status: 400 });
  const session = await getLeaveSession();
  if (!session.user) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (!session.employee) return NextResponse.json({ error: session.error }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const validated = validateReview(body, ["approved", "denied"]);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  const reviewClient = session.localTestMode ? session.admin : session.supabase;
  const { data: leaveRequest } = await reviewClient
    .from("leave_requests")
    .select("id, submitted_supervisor_id, status")
    .eq("id", id)
    .maybeSingle();
  if (!leaveRequest || (!session.localTestMode && leaveRequest.submitted_supervisor_id !== session.employee.id) || leaveRequest.status !== "pending_supervisor_review") {
    return NextResponse.json({ error: "This request is not available for your supervisor review." }, { status: 403 });
  }

  if (session.localTestMode) {
    const nextStatus = validated.action === "approved" ? "pending_hr_review" : "supervisor_denied";
    const actionType = validated.action === "approved" ? "supervisor_approved" : "supervisor_denied";
    const { data: updated, error: updateError } = await session.admin
      .from("leave_requests")
      .update({
        status: nextStatus,
        supervisor_decision: validated.action,
        supervisor_comments: validated.comments,
        supervisor_reviewer_id: session.employee.id,
        supervisor_reviewed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("status", "pending_supervisor_review")
      .select("id")
      .maybeSingle();
    if (updateError || !updated) return NextResponse.json({ error: "The request changed before it could be reviewed." }, { status: 409 });
    const { error: auditError } = await session.admin.from("leave_request_actions").insert({
      actor_employee_id: session.employee.id,
      leave_request_id: id,
      action_type: actionType,
      actor_email: session.employee.email,
      comments: validated.comments,
    });
    if (auditError) {
      console.error("Local supervisor test audit failed", { code: auditError.code });
      return NextResponse.json({ error: "The local test action was saved, but its audit record failed." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  const { error } = await session.supabase.rpc("review_leave_request_as_supervisor", {
    p_request_id: id,
    p_decision: validated.action,
    p_comments: validated.comments,
  });
  if (error) {
    console.error("Supervisor leave review failed", { code: error.code });
    return NextResponse.json({ error: safeDatabaseMessage(error.message, "The review could not be saved. Please refresh and try again.") }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
