import { Hash } from "lucide-react"

export function DocumentNumber({
  documentNumber,
  summary = false,
}: {
  documentNumber: string | null
  summary?: boolean
}) {
  if (summary) {
    return (
      <dl className="mb-1 grid min-h-9 grid-cols-[var(--label-width)_minmax(0,1fr)] items-center gap-2">
        <dt className="text-[13px] font-medium text-muted-foreground">
          문서번호
        </dt>
        <dd className="w-fit max-w-full rounded-md bg-accent/70 px-2 py-1 text-xs leading-[18px] wrap-anywhere break-keep text-accent-foreground tabular-nums">
          {documentNumber || "발행하면 자동으로 붙습니다"}
        </dd>
      </dl>
    )
  }

  return (
    <dl className="flex w-fit max-w-full items-center gap-1.5 rounded-md bg-accent/70 px-2 py-1 text-xs text-accent-foreground">
      <dt className="flex shrink-0 items-center gap-1 font-medium">
        <Hash className="size-3.5" aria-hidden />
        문서번호
      </dt>
      <dd className="wrap-anywhere tabular-nums">
        {documentNumber || (
          <>
            <span className="@max-sm:hidden">발행하면 자동으로 붙습니다</span>
            <span className="@sm:hidden">발행 시 자동 부여</span>
          </>
        )}
      </dd>
    </dl>
  )
}
