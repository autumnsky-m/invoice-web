import { NumberField } from "@base-ui/react/number-field"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type NumberInputProps = Pick<
  React.ComponentProps<typeof NumberField.Input>,
  | "id"
  | "ref"
  | "onBlur"
  | "aria-label"
  | "aria-invalid"
  | "aria-required"
  | "aria-describedby"
  | "className"
> & {
  name: string
  value: number | null
  onValueChange: (value: number | null) => void
  format?: Intl.NumberFormatOptions
  step?: number
  disabled?: boolean
  suffix?: string
}

// 직접 입력한 소수 자릿수를 오류 안내 전에 반올림하지 않습니다.
const decimalFormat: Intl.NumberFormatOptions = { maximumSignificantDigits: 21 }

/** 화면에 표시할 단위와 실제 숫자 값을 분리합니다. 빈 입력은 null로 유지합니다. */
export function NumberInput({
  id,
  name,
  value,
  onValueChange,
  disabled,
  format = decimalFormat,
  step,
  suffix,
  className,
  ...inputProps
}: NumberInputProps) {
  const increment = step ?? (format.style === "percent" ? 0.0001 : 1)
  return (
    <NumberField.Root
      id={id}
      name={name}
      value={value}
      allowOutOfRange
      onValueChange={(next, details) => {
        // 방향키로 한 단계씩 바꿀 때만 덧셈 오차를 없애고 직접 입력한 값은 그대로 검사합니다.
        if (next !== null && details.reason === "keyboard") {
          const scale = 1 / increment
          onValueChange(Math.round(next * scale) / scale)
        } else {
          onValueChange(next)
        }
      }}
      disabled={disabled}
      format={format}
      locale="ko-KR"
      step={increment}
      smallStep={increment}
      largeStep={increment * 10}
      className="relative min-w-0"
    >
      <NumberField.Input
        {...inputProps}
        aria-roledescription="숫자 입력"
        render={<Input />}
        className={cn("text-right tabular-nums", suffix && "pr-8", className)}
      />
      {suffix && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
        >
          {suffix}
        </span>
      )}
    </NumberField.Root>
  )
}
