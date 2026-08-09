import { NextResponse } from "next/server";
import { getLeaveSession, isHr, sameOrigin, safeDatabaseMessage } from "@/lib/leave/server";
import { isUuid, validateReview } from "@/lib/leave/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid leave request." }, { status: 400 });
  const session = await getLeaveSession();
  if (!session.user) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (!session.employee || (!session.localTestMode && !isHr(session.employee))) return NextResponse.json({ error: "HR authorization is required." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const validated = validateReview(body, ["approved", "denied", "processed"]);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  const reviewClient = session.localTestMode ? session.admin : session.supabase;
  const { data: leaveRequest } = await reviewClient
    .from("leave_requests")
    .select("id, status")
    .eq("id", id)
    .maybeSingle();
  const requiredStatus = validated.action === "processed" ? "hr_approved" : "pending_hr_review";
  if (!leaveRequest || leaveRequest.status !== requiredStatus) {
    return NextResponse.json({ error: "This request is not eligible for the requested HR action." }, { status: 409 });
  }

  if (session.localTestMode) {
    const nextStatus = validated.action === "processed" ? "processed" : validated.action === "approved" ? "hr_approved" : "hr_denied";
    const actionType = validated.action === "processed" ? "processed" : `hr_${validated.action}`;
    const update = {
      status: nextStatus,
      hr_decision: validated.action === "processed" ? "approved" : validated.action,
      hr_comments: validated.comments,
      hr_reviewer_id: session.employee.id,
      hr_reviewed_at: new Date().toISOString(),
    };
    const { data: updated, error: updateError } = await session.admin
      .from("leave_requests")
      .update(update)
      .eq("id", id)
      .eq("status", requiredStatus)
      .select("id")
      .maybeSingle();
    if (updateError || !updated) return NextResponse.json({ error: "This request is not eligible for the requested HR action." }, { status: 409 });
    const { error: auditError } = await session.admin.from("leave_request_actions").insert({
      actor_employee_id: session.employee.id,
      leave_request_id: id,
      action_type: actionType,
      actor_email: session.employee.email,
      comments: validated.comments,
    });
    if (auditError) {
      console.error("Local HR test audit failed", { code: auditError.code });
      return NextResponse.json({ error: "The local test action was saved, but its audit record failed." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  const { error } = await session.supabase.rpc("review_leave_request_as_hr", {
    p_request_id: id,
    p_action: validated.action,
    p_comments: validated.comments,
  });
  if (error) {
    console.error("HR leave review failed", { code: error.code });
    return NextResponse.json({ error: safeDatabaseMessage(error.message, "The HR action could not be saved. Please refresh and try again.") }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
