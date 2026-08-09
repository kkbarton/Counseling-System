const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type SubmissionInput = {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  hours: number;
  comments: string | null;
};

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function isRealDate(value: string) {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateSubmission(value: unknown):
  | { ok: true; data: SubmissionInput }
  | { ok: false; error: string } {
  if (!value || typeof value !== "object") return { ok: false, error: "Invalid request." };
  const input = value as Record<string, unknown>;
  if (!isUuid(input.leaveTypeId)) return { ok: false, error: "Select a valid leave type." };
  if (typeof input.startDate !== "string" || !isRealDate(input.startDate)) {
    return { ok: false, error: "Enter a valid start date." };
  }
  if (typeof input.endDate !== "string" || !isRealDate(input.endDate)) {
    return { ok: false, error: "Enter a valid end date." };
  }
  if (input.endDate < input.startDate) {
    return { ok: false, error: "End date must be on or after start date." };
  }
  const hours = typeof input.hours === "number" ? input.hours : Number(input.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 744 || Math.round(hours * 100) !== hours * 100) {
    return { ok: false, error: "Hours must be greater than zero, no more than 744, and use at most two decimals." };
  }
  const comments = typeof input.comments === "string" ? input.comments.trim() : "";
  if (comments.length > 4000) return { ok: false, error: "Comments cannot exceed 4,000 characters." };
  return {
    ok: true,
    data: { leaveTypeId: input.leaveTypeId, startDate: input.startDate, endDate: input.endDate, hours, comments: comments || null },
  };
}

export function validateReview(value: unknown, allowed: readonly string[]):
  | { ok: true; action: string; comments: string | null }
  | { ok: false; error: string } {
  if (!value || typeof value !== "object") return { ok: false, error: "Invalid request." };
  const input = value as Record<string, unknown>;
  const action = typeof input.action === "string" ? input.action.toLowerCase() : "";
  if (!allowed.includes(action)) return { ok: false, error: "Select a valid action." };
  const comments = typeof input.comments === "string" ? input.comments.trim() : "";
  if (comments.length > 4000) return { ok: false, error: "Comments cannot exceed 4,000 characters." };
  return { ok: true, action, comments: comments || null };
}
