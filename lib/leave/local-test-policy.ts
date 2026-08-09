export function isLocalLeaveTestIdentity(
  nodeEnv: string | undefined,
  email: string | null | undefined,
) {
  if (nodeEnv !== "development" || !email) return false;
  return email.trim().toLowerCase().split("@", 1)[0] === "kbarton";
}
