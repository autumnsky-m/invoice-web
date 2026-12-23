import { Hash } from "lucide-react"
import Image from "next/image"

import { cn } from "@/lib/utils"

/** 문서번호와 법인명 두 행만 도장과 공간을 나누고, 아래 주소는 전체 폭을 씁니다. */
export function SupplierIdentity({
  seal,
  documentNumber,
  summary = false,
  children,
}: {
  seal: string | null
  documentNumber: string | null
  summary?: boolean
  children?: React.ReactNode
}) {
  const fields = (
    <>
      <DocumentNumber documentNumber={documentNumber} summary={summary} />
      {children}
    </>
  )
  if (!seal) return fields

  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)_4.25rem] items-center gap-2",
        summary &&
          children &&
          "@min-[56rem]:row-span-2 @min-[56rem]:grid-rows-subgrid",
        !summary && "gap-y-3"
      )}
    >
      {fields}
      <Image
        unoptimized
        src={seal}
        width={56}
        height={56}
        alt="회사 도장"
        className={cn(
          "col-start-2 row-start-1 size-14 justify-self-center object-contain",
          children && "row-span-2",
          !summary && "@max-sm:mt-6 @max-sm:self-start"
        )}
      />
    </div>
  )
}

function DocumentNumber({
  documentNumber,
  summary,
}: {
  documentNumber: string | null
  summary: boolean
}) {
  const value = documentNumber || (
    <>
      <span className="@max-sm:hidden">발행하면 자동으로 붙습니다</span>
      <span className="@sm:hidden">발행 시 부여</span>
    </>
  )
  if (summary) {
    return (
      <dl className="mb-1 grid min-h-9 grid-cols-[var(--label-width)_minmax(0,1fr)] items-center gap-2">
        <dt className="text-[13px] font-medium text-muted-foreground">
          문서번호
        </dt>
        <dd className="w-fit max-w-full rounded-md bg-accent/70 px-2 py-1 text-xs leading-[18px] wrap-anywhere break-keep text-accent-foreground tabular-nums">
          {value}
        </dd>
      </dl>
    )
  }

  return (
    <dl className="flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-md bg-accent/70 px-2 py-1 text-xs text-accent-foreground">
      <dt className="flex shrink-0 items-center gap-1 font-medium">
        <Hash className="size-3.5" aria-hidden />
        문서번호
      </dt>
      <dd className="wrap-anywhere tabular-nums">{value}</dd>
    </dl>
  )
}
