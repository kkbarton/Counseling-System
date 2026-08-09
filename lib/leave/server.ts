import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EmployeeSummary } from "@/lib/leave/types";
import { isLocalLeaveTestUser } from "@/lib/leave/local-test-mode";

export async function getLeaveSession() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user?.email) return { supabase, user: null, employee: null, error: "Authentication is required." };

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("Leave employee lookup is not configured", error instanceof Error ? error.message : "Unknown configuration error");
    return { supabase, user, employee: null, error: "Employee System authorization is temporarily unavailable." };
  }

  const { data, error } = await admin
    .from("anc_employees")
    .select("id, full_name, email, title, role_level, supervisor_id, is_active")
    .ilike("email", user.email)
    .eq("is_active", true);

  if (error || !data || data.length !== 1) {
    return { supabase, user, employee: null, error: "Your account could not be matched to one active employee record. Contact HR." };
  }

  return {
    supabase,
    admin,
    user,
    employee: data[0] as EmployeeSummary,
    localTestMode: isLocalLeaveTestUser(user.email),
    error: null,
  };
}

export function isHr(employee: EmployeeSummary) {
  return employee.role_level.trim().toLowerCase() === "hr_admin";
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}

export function safeDatabaseMessage(message: string | undefined, fallback: string) {
  if (!message) return fallback;
  const known = [
    "Authentication is required.",
    "Your account could not be matched to exactly one active employee record.",
    "End date must be on or after start date.",
    "Leave hours must be greater than zero and no more than 744.",
    "Employee comments cannot exceed 4000 characters.",
    "The selected leave type is unavailable.",
    "Your active employee record does not have an active assigned supervisor.",
    "This request is not available for your supervisor review.",
    "The request changed before it could be reviewed.",
    "HR authorization is required.",
    "This request is not eligible for the requested HR action.",
  ];
  return known.includes(message) ? message : fallback;
}
