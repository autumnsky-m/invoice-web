import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

interface MemberAvatarProps {
  name: string
  photo: string | null
  className?: string
}

export function MemberAvatar({ name, photo, className }: MemberAvatarProps) {
  return (
    <Avatar aria-hidden="true" className={cn("size-8 text-sm", className)}>
      {photo && <AvatarImage src={photo} alt="" />}
      <AvatarFallback className="bg-accent text-[length:inherit] leading-none font-semibold text-primary">
        {Array.from(name.trim())[0]}
      </AvatarFallback>
    </Avatar>
  )
}
