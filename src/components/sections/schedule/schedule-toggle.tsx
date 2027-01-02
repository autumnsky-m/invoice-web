"use client"

import { CalendarDays, List } from "lucide-react"
import useLocalStorageState from "use-local-storage-state"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { ScheduleEvent } from "@/lib/schedule/types"

export function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <ToggleGroup
      aria-label={label}
      spacing={1}
      className="flex-1 rounded-xl border bg-muted/80 p-0.5 @2xl:flex-none"
      value={[value]}
      onValueChange={([next]) => next && onChange(next as T)}
    >
      {options.map(([key, name]) => (
        <ToggleGroupItem
          key={key}
          value={key}
          className="h-8 flex-1 cursor-pointer gap-1.5 px-2 text-[13px] text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-sm @sm:px-3 @sm:text-sm"
        >
          {key === "month" && <CalendarDays aria-hidden />}
          {key === "list" && <List aria-hidden />}
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function useScheduleScope(events: ScheduleEvent[]) {
  const [scope, setScope] = useLocalStorageState<"all" | "mine">(
    "schedule-scope",
    { defaultValue: "all" }
  )

  const shown = scope === "mine" ? events.filter((event) => event.mine) : events
  const scopeToggle = (
    <Toggle
      label="보는 범위"
      value={scope}
      options={[
        ["all", "전체"],
        ["mine", "내 일정"],
      ]}
      onChange={setScope}
    />
  )
  return { scope, scopeToggle, shown }
}
