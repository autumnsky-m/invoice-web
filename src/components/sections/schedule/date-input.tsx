import { format, parseISO } from "date-fns"
import { CalendarDays } from "lucide-react"
import { ko } from "react-day-picker/locale"
import { useBoolean } from "usehooks-ts"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { formatDate } from "@/lib/format"

export function DateInput({
  id,
  value,
  invalid,
  onChange,
}: {
  id: string
  value: string
  invalid: boolean
  onChange: (value: string) => void
}) {
  const open = useBoolean()
  const date = value ? parseISO(value) : undefined
  return (
    <Popover open={open.value} onOpenChange={open.setValue}>
      <PopoverTrigger
        id={id}
        aria-invalid={invalid}
        // 버튼의 이름은 칸 라벨이라, 고른 날짜는 설명으로 읽힙니다.
        aria-describedby={`${id}-value`}
        render={
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full justify-start gap-2 border-input/50 px-3 font-normal tabular-nums"
          />
        }
      >
        <CalendarDays aria-hidden className="size-4 text-primary" />
        <span id={`${id}-value`}>
          {date ? formatDate(date, "yyyy. MM. dd. (EEE)") : "날짜 선택"}
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto rounded-xl p-1.5">
        <Calendar
          mode="single"
          required
          locale={ko}
          selected={date}
          defaultMonth={date}
          className="[--cell-size:2.25rem]"
          onSelect={(day) => {
            onChange(format(day, "yyyy-MM-dd"))
            open.setFalse()
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
