import { Crown, ShieldCheck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { roleLabels, type MemberRole } from "@/lib/members"
import { cn } from "@/lib/utils"

const roleStyles: Record<MemberRole, string> = {
  owner: "bg-primary text-primary-foreground",
  admin: "bg-accent text-accent-foreground",
  member: "bg-muted text-muted-foreground",
}

export function MemberRoleBadge({
  role,
  className,
}: {
  role: MemberRole
  className?: string
}) {
  return (
    <Badge className={cn("h-5 rounded-md px-1.5", roleStyles[role], className)}>
      {role === "owner" && <Crown aria-hidden />}
      {role === "admin" && <ShieldCheck aria-hidden />}
      {roleLabels[role]}
    </Badge>
  )
}
