"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { EmployeeSummary, LeaveType } from "@/lib/leave/types";

export default function NewLeaveForm({ employee, supervisorName, leaveTypes }: { employee: EmployeeSummary; supervisorName: string; leaveTypes: LeaveType[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setSubmitting(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/leave/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      leaveTypeId: form.get("leaveTypeId"), startDate: form.get("startDate"), endDate: form.get("endDate"), hours: form.get("hours"), comments: form.get("comments"),
    }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error || "The request could not be submitted."); setSubmitting(false); return; }
    router.push(`/leave/${result.id}?submitted=1`); router.refresh();
  }
  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100";
  return <form onSubmit={submit} className="space-y-6">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium text-slate-700">Employee<input className={`${inputClass} bg-slate-100`} value={employee.full_name} readOnly /></label>
      <label className="text-sm font-medium text-slate-700">Assigned supervisor<input className={`${inputClass} bg-slate-100`} value={supervisorName} readOnly /></label>
    </div>
    <label className="block text-sm font-medium text-slate-700">Leave type<select name="leaveTypeId" required defaultValue="" className={inputClass}><option value="" disabled>Select a leave type</option>{leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.display_name}</option>)}</select></label>
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="text-sm font-medium text-slate-700">Start date<input name="startDate" type="date" required className={inputClass} /></label>
      <label className="text-sm font-medium text-slate-700">End date<input name="endDate" type="date" required className={inputClass} /></label>
      <label className="text-sm font-medium text-slate-700">Hours<input name="hours" type="number" min="0.01" max="744" step="0.01" required className={inputClass} /></label>
    </div>
    <label className="block text-sm font-medium text-slate-700">Comments <span className="font-normal text-slate-500">(optional)</span><textarea name="comments" maxLength={4000} rows={5} className={inputClass} /></label>
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    <Button type="submit" disabled={submitting} className="bg-red-700 hover:bg-red-800">{submitting ? "Submitting…" : "Submit Leave Request"}</Button>
  </form>;
}
