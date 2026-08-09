import { NextResponse } from "next/server";
import { getLeaveSession, sameOrigin, safeDatabaseMessage } from "@/lib/leave/server";
import { validateSubmission } from "@/lib/leave/validation";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getLeaveSession();
  if (!session.user) return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  if (!session.employee) return NextResponse.json({ error: session.error }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const validated = validateSubmission(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  if (!session.employee.supervisor_id) {
    return NextResponse.json({ error: "Your supervisor assignment needs to be corrected before leave can be submitted." }, { status: 409 });
  }

  const { data: supervisor } = await session.admin
    .from("anc_employees")
    .select("id")
    .eq("id", session.employee.supervisor_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!supervisor) {
    return NextResponse.json({ error: "Your supervisor assignment needs to be corrected before leave can be submitted." }, { status: 409 });
  }

  const input = validated.data;
  const { data, error } = await session.supabase.rpc("submit_leave_request", {
    p_leave_type_id: input.leaveTypeId,
    p_start_date: input.startDate,
    p_end_date: input.endDate,
    p_hours: input.hours,
    p_employee_comments: input.comments,
  });
  if (error || typeof data !== "string") {
    console.error("Leave submission failed", { code: error?.code });
    return NextResponse.json({ error: safeDatabaseMessage(error?.message, "The leave request could not be submitted. Please try again.") }, { status: 400 });
  }
  return NextResponse.json({ id: data }, { status: 201 });
}
