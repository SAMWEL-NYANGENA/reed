import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { VerificationStatus } from "@/types";

const CONFIG: Record<VerificationStatus, { label: string; tone: "emerald" | "amber" | "red"; icon: typeof CheckCircle2 }> = {
  verified: { label: "Verified", tone: "emerald", icon: CheckCircle2 },
  pending: { label: "Pending", tone: "amber", icon: Clock },
  rejected: { label: "Rejected", tone: "red", icon: XCircle },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { label, tone, icon: Icon } = CONFIG[status];
  return (
    <Badge tone={tone}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </Badge>
  );
}
