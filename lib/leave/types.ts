export const LEAVE_STATUSES = [
  "pending_supervisor_review",
  "pending_hr_review",
  "supervisor_denied",
  "hr_approved",
  "hr_denied",
  "processed",
] as const;

export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export type EmployeeSummary = {
  id: string;
  full_name: string;
  email: string;
  title: string | null;
  role_level: string;
  supervisor_id: string | null;
  is_active: boolean;
};

export type LeaveType = {
  id: string;
  code: string;
  display_name: string;
};

export type LeaveRequest = {
  id: string;
  employee_id: string;
  submitted_supervisor_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  hours: number;
  employee_comments: string | null;
  status: LeaveStatus;
  submitted_at: string;
  updated_at: string;
  supervisor_decision: "approved" | "denied" | null;
  supervisor_comments: string | null;
  supervisor_reviewed_at: string | null;
  hr_decision: "approved" | "denied" | null;
  hr_comments: string | null;
  hr_reviewed_at: string | null;
  employee?: { full_name: string; email?: string } | { full_name: string; email?: string }[] | null;
  supervisor?: { full_name: string } | { full_name: string }[] | null;
  leave_type?: LeaveType | LeaveType[] | null;
};

export type LeaveAction = {
  id: string;
  action_type: string;
  actor_email: string;
  comments: string | null;
  created_at: string;
  actor?: { full_name: string } | { full_name: string }[] | null;
};

export function relationOne<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

export function statusLabel(status: string) {
  const labels: Record<string, string> = {
    pending_supervisor_review: "Pending Supervisor Review",
    pending_hr_review: "Pending HR Review",
    supervisor_denied: "Supervisor Denied",
    hr_approved: "HR Approved",
    hr_denied: "HR Denied",
    processed: "Processed",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}

export function actionLabel(action: string) {
  const labels: Record<string, string> = {
    submitted: "Submitted",
    supervisor_approved: "Supervisor Approved",
    supervisor_denied: "Supervisor Denied",
    hr_approved: "HR Approved",
    hr_denied: "HR Denied",
    processed: "Processed",
  };
  return labels[action] ?? action.replaceAll("_", " ");
}

export function formatDate(value: string | null) {
  if (!value) return "—";
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(isDateOnly ? `${value}T00:00:00Z` : value);
  // Calendar dates stay fixed; review timestamps follow Central Time, including DST.
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-US", {
    timeZone: isDateOnly ? "UTC" : "America/Chicago",
  });
}
