import { MemberAvatar } from "@/components/common/member-avatar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { QuoteViewer } from "@/lib/quote/presence"

const shown = 4
const ring =
  "flex size-8 shrink-0 items-center justify-center rounded-full ring-2 ring-card outline-none focus-visible:ring-ring"

/** 지금 같은 견적을 열어 둔 다른 회원의 프로필을 겹쳐 보여 줍니다. */
export function PresenceAvatars({ viewers }: { viewers: QuoteViewer[] }) {
  if (!viewers.length) return null
  const rest = viewers.slice(shown)

  return (
    <ul aria-label="함께 보는 회원" className="flex -space-x-2">
      {viewers.slice(0, shown).map((viewer) => (
        <li key={viewer.key}>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={viewer.name}
                  className={ring}
                />
              }
            >
              <MemberAvatar name={viewer.name} photo={viewer.photo} />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="break-all">
              {viewer.name}
            </TooltipContent>
          </Tooltip>
        </li>
      ))}
      {rest.length > 0 && (
        <li>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={`${rest.length}명 더 보는 중`}
                  className={`${ring} bg-muted text-xs font-semibold`}
                />
              }
            >
              +{rest.length}
            </TooltipTrigger>
            <TooltipContent side="bottom" className="break-all">
              {rest.map((viewer) => viewer.name).join(", ")}
            </TooltipContent>
          </Tooltip>
        </li>
      )}
    </ul>
  )
}
