import { Badge } from "@/components/ui/badge"
import { statusLabels } from "@/lib/leave/labels"
import { cn } from "@/lib/utils"

const tones = {
  pending: "bg-warning text-warning-foreground",
  confirmed: "bg-success text-success-foreground",
  rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
}

export function LeaveStatus({ status }: { status: keyof typeof tones }) {
  return (
    <Badge variant="secondary" className={cn(tones[status])}>
      {statusLabels[status]}
    </Badge>
  )
}
