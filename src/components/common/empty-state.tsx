import { Inbox, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

type EmptyStateProps = {
  title: string
  description?: string
  icon?: LucideIcon
  /** 페이지 단위 빈 화면에서 기본 아이콘 대신 보여 줄 그림 */
  illustration?: React.ReactNode
  /** 하단 버튼 등 */
  action?: React.ReactNode
  className?: string
}

/** 데이터가 없을 때 보여주는 안내 화면 */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  illustration,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-10 text-center",
        className
      )}
    >
      {illustration ?? (
        <div className="flex size-12 items-center justify-center rounded-full bg-muted">
          <Icon className="size-6 text-muted-foreground" />
        </div>
      )}
      <div className={illustration ? "space-y-2.5" : "space-y-1"}>
        {illustration ? (
          <h2 className="text-[22px] font-bold tracking-[-0.045em] sm:text-2xl">
            {title}
          </h2>
        ) : (
          <p className="font-medium">{title}</p>
        )}
        {description && (
          <p
            className={cn(
              "text-sm text-muted-foreground",
              illustration &&
                "text-[15px] leading-6 tracking-tight text-balance"
            )}
          >
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}
