"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type ReviewAction = "approved" | "denied" | "processed";

export default function ReviewForm({ requestId, reviewer, actions }: { requestId: string; reviewer: "supervisor" | "hr"; actions: { value: ReviewAction; label: string; destructive?: boolean }[] }) {
  const router = useRouter(); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const form = new FormData(event.currentTarget, submitter); const action = String(form.get("action") || "");
    const response = await fetch(`/api/leave/requests/${requestId}/${reviewer}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, comments: form.get("comments") }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error || "The action could not be saved."); setSaving(false); return; }
    router.refresh();
  }
  return <form onSubmit={submit} className="space-y-4">
    <label className="block text-sm font-medium text-slate-700">Review comments <span className="font-normal text-slate-500">(optional)</span><textarea name="comments" maxLength={4000} rows={4} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100" /></label>
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    <div className="flex flex-wrap gap-2">{actions.map((action) => <Button key={action.value} name="action" value={action.value} type="submit" disabled={saving} variant={action.destructive ? "destructive" : "default"}>{action.label}</Button>)}</div>
  </form>;
}
