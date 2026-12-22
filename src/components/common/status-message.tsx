import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

interface StatusMessageProps {
  icon: LucideIcon
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  children?: ReactNode
}

/** 두 장의 견적서 위에 화면 상태에 맞는 표시를 겹칩니다. */
function StatusIllustration({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div
      aria-hidden="true"
      className="relative isolate w-40 max-w-full sm:w-44"
    >
      <div className="absolute -inset-x-8 -inset-y-4 -z-10 bg-[radial-gradient(var(--highlight)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse,black_25%,transparent_72%)] [background-size:12px_12px] opacity-60 sm:-inset-x-14" />
      <svg viewBox="0 0 176 136" fill="none" className="w-full">
        <g transform="rotate(-14 76 68)" className="drop-shadow-sm">
          <rect
            x="34"
            y="18"
            width="84"
            height="102"
            rx="10"
            className="fill-highlight"
          />
          <path
            d="M47 36h32M47 45h21"
            strokeWidth="4"
            strokeLinecap="round"
            className="stroke-accent"
          />
        </g>
        <g transform="rotate(6 95 64)" className="drop-shadow-md">
          <rect
            x="53"
            y="11"
            width="84"
            height="106"
            rx="10"
            className="fill-card stroke-border"
          />
          <rect
            x="65"
            y="25"
            width="29"
            height="6"
            rx="3"
            className="fill-primary"
          />
          <path
            d="M67 39h17M107 29h16"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="stroke-highlight"
          />
          <path d="M65 50h60M65 88h60" className="stroke-border" />
          <path
            d="M67 59h24m16 0h16M67 69h18m27 0h11M67 79h27m16 0h13"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="stroke-border"
          />
          <path
            d="M67 100h20"
            strokeWidth="4"
            strokeLinecap="round"
            className="stroke-highlight"
          />
        </g>
        <circle
          cx="128"
          cy="103"
          r="22"
          strokeWidth="3"
          className="fill-primary stroke-card drop-shadow-sm"
        />
        <Icon x="117" y="92" size={22} className="text-primary-foreground" />
      </svg>
    </div>
  )
}

export function StatusMessage({
  icon: Icon,
  title,
  description,
  action,
  children,
}: StatusMessageProps) {
  return (
    <div className="flex w-full min-w-0 flex-1 flex-col items-center justify-center px-5 py-6 text-center wrap-anywhere break-keep sm:px-6 sm:py-12">
      <StatusIllustration icon={Icon} />
      <h1 className="mt-6 max-w-2xl text-[22px] leading-8 font-bold tracking-[-0.04em] text-balance max-[350px]:text-xl sm:text-[26px] sm:leading-9">
        {title}
      </h1>
      {description && (
        <div className="mt-3 max-w-xl text-[15px] leading-6 tracking-tight text-balance text-muted-foreground sm:text-base">
          {description}
        </div>
      )}
      {action && <div className="mt-6 max-w-full">{action}</div>}
      {children && (
        <div className="mt-8 max-w-xl text-sm leading-6 text-balance text-muted-foreground">
          {children}
        </div>
      )}
    </div>
  )
}
