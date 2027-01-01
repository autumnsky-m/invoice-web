import { ListChecks } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import type { Selection, SelectionControl } from "@/hooks/use-selection"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

/** 목록 위의 [선택] 버튼. 켜면 모두 선택과 작업 버튼(children)을 함께 보여 줍니다. */
export function SelectionBar({
  selection,
  hint,
  note,
  children,
}: {
  selection: Pick<
    Selection<unknown>,
    | "active"
    | "total"
    | "selectable"
    | "picked"
    | "allSelected"
    | "toggleAll"
    | "start"
    | "stop"
  >
  /** 고를 수 없는 항목이 있을 때 이유 */
  hint?: string
  /** 지금 선택에 덧붙일 설명 */
  note?: string
  children: ReactNode
}) {
  const { active } = selection
  if (!active && !selection.total) return null
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-x-4 gap-y-2",
        active && "rounded-xl border bg-card py-2 pr-2 pl-4 shadow-xs"
      )}
    >
      {active && (
        <>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <Checkbox
              className="size-5"
              checked={selection.allSelected}
              disabled={!selection.selectable}
              onCheckedChange={selection.toggleAll}
            />
            모두 선택
          </label>
          <p
            role="status"
            className="mr-auto text-sm text-muted-foreground tabular-nums"
          >
            {formatNumber(selection.picked.length)}개 선택
          </p>
        </>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {active && children}
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={active ? selection.stop : selection.start}
        >
          {!active && <ListChecks aria-hidden />}
          {active ? "취소" : "선택"}
        </Button>
      </div>
      {active &&
        [selection.selectable < selection.total && hint, note].map(
          (text) =>
            text && (
              <p
                key={text}
                className="basis-full text-[13px] leading-5 break-keep text-muted-foreground last:pb-1"
              >
                {text}
              </p>
            )
        )}
    </div>
  )
}

/** 선택 모드에서만 항목 왼쪽에 체크박스를 둡니다. */
export function Selectable<T>({
  selection,
  item,
  name,
  stretch,
  children,
}: {
  selection: SelectionControl<T>
  item: T
  name: string
  /** 카드처럼 줄 높이를 채워야 할 때 */
  stretch?: boolean
  children: ReactNode
}) {
  if (!selection.active) return children
  return (
    <div className={cn("flex min-w-0 items-center gap-3", stretch && "h-full")}>
      <Checkbox
        aria-label={name + " 선택"}
        className="size-5 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:data-unchecked:bg-muted"
        checked={selection.isSelected(item)}
        disabled={!selection.canSelect(item) || selection.isCovered(item)}
        onCheckedChange={() => selection.toggle(item)}
      />
      <div className={cn("min-w-0 flex-1", stretch && "self-stretch")}>
        {children}
      </div>
    </div>
  )
}
