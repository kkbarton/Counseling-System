import "server-only";

export function isLocalLeaveTestUser(email: string | null | undefined) {
  if (process.env.NODE_ENV !== "development" || !email) return false;
  return email.trim().toLowerCase().split("@", 1)[0] === "kbarton";
}
