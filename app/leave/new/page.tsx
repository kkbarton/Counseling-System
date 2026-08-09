import { redirect } from "next/navigation";
import NewLeaveForm from "@/components/leave/new-leave-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLeaveSession } from "@/lib/leave/server";
import type { LeaveType } from "@/lib/leave/types";

export default async function NewLeavePage() {
  const session = await getLeaveSession();
  if (!session.user) redirect("/login");
  if (!session.employee) redirect("/unauthorized");
  if (!session.employee.supervisor_id) return <main className="mx-auto max-w-3xl px-4 py-8"><Card><CardHeader><CardTitle>Supervisor assignment required</CardTitle><CardDescription>Your employee record does not have an assigned supervisor. Contact HR before submitting leave.</CardDescription></CardHeader></Card></main>;
  const [{ data: supervisor }, { data: leaveTypes, error: typesError }] = await Promise.all([
    session.admin.from("anc_employees").select("id, full_name").eq("id", session.employee.supervisor_id).eq("is_active", true).maybeSingle(),
    session.supabase.from("leave_types").select("id, code, display_name").eq("is_active", true).order("sort_order"),
  ]);
  if (!supervisor) return <main className="mx-auto max-w-3xl px-4 py-8"><Card><CardHeader><CardTitle>Supervisor assignment needs attention</CardTitle><CardDescription>Your assigned supervisor is unavailable or inactive. Contact HR before submitting leave.</CardDescription></CardHeader></Card></main>;
  return <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6"><Card><CardHeader><CardTitle className="text-2xl">New Leave Request</CardTitle><CardDescription>Your employee identity and supervisor are assigned from ANC employee records and cannot be edited.</CardDescription></CardHeader><CardContent>{typesError ? <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Leave types are unavailable. The approved database migration must be applied before leave requests can be submitted.</p> : <NewLeaveForm employee={session.employee} supervisorName={supervisor.full_name} leaveTypes={(leaveTypes ?? []) as LeaveType[]} />}</CardContent></Card></main>;
}
