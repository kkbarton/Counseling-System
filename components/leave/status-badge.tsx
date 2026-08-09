import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/leave/types";

export default function StatusBadge({ status }: { status: string }) {
  const variant = status.includes("denied") ? "destructive" : status === "processed" ? "default" : "secondary";
  return <Badge variant={variant}>{statusLabel(status)}</Badge>;
}
