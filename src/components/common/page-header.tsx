import { cn } from "@/lib/utils"

type PageHeaderProps = {
  title: React.ReactNode
  description?: string
  /** 오른쪽에 배치할 버튼 등 */
  actions?: React.ReactNode
  className?: string
}

/** 페이지 상단 제목 영역 (제목 + 설명 + 우측 액션) */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">
          {title}
        </h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}
