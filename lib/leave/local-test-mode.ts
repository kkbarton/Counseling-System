import "server-only";
import { isLocalLeaveTestIdentity } from "@/lib/leave/local-test-policy";

export function isLocalLeaveTestUser(email: string | null | undefined) {
  return isLocalLeaveTestIdentity(process.env.NODE_ENV, email);
}
