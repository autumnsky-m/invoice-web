import { Badge } from "@/components/ui/badge"
import { quoteLabels } from "@/lib/quote/labels"
import { cn } from "@/lib/utils"

const statuses = {
  draft: "bg-accent text-accent-foreground",
  published: "bg-success text-success-foreground",
  expired: "bg-warning text-warning-foreground",
}

export function StatusBadge({ status }: { status: keyof typeof statuses }) {
  return (
    <Badge
      className={cn("h-6 rounded-md px-2 font-semibold", statuses[status])}
    >
      {quoteLabels.status[status]}
    </Badge>
  )
}
