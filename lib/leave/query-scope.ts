export const SUPERVISOR_ACTION_STATUS = "pending_supervisor_review" as const;

export const HR_WORKFLOW_STATUSES = [
  "pending_hr_review",
  "hr_approved",
  "hr_denied",
  "processed",
] as const;

export function myLeaveEmployeeId(employeeId: string) {
  return employeeId;
}

export function supervisorQueueScope(localTestMode: boolean, employeeId: string) {
  return localTestMode
    ? { status: SUPERVISOR_ACTION_STATUS, supervisorId: null }
    : { status: null, supervisorId: employeeId };
}
