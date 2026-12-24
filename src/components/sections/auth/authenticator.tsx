"use client"

import {
  ArrowRight,
  Check,
  CircleHelp,
  ExternalLink,
  KeyRound,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react"
import Link from "next/link"
import { useRef, useState, useTransition } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  enrollAuthenticator,
  verifyAuthenticator,
} from "@/lib/auth/mfa-actions"
import { cn } from "@/lib/utils"

type Factor = { id: string; label: string }

function InstallLinks() {
  return (
    <span className="@container grid gap-1.5 text-[13px] leading-5">
      {[
        {
          phone: "안드로이드",
          app: "Google OTP",
          url: "https://play.google.com/store/apps/details?hl=ko&id=com.google.android.apps.authenticator2",
        },
        {
          phone: "아이폰",
          app: "Google Authenticator",
          url: "https://apps.apple.com/kr/app/google-authenticator/id388497605",
        },
      ].map(({ phone, app, url }) => (
        <a
          key={phone}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit flex-col items-start gap-x-1 rounded-sm py-0.5 font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring @min-[218px]:flex-row @min-[218px]:items-center"
        >
          <span className="w-16 shrink-0 text-muted-foreground">{phone}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            {app}
            <ExternalLink aria-hidden className="size-3.5" />
          </span>
          <span className="sr-only"> 설치 페이지 열기 (새 창)</span>
        </a>
      ))}
    </span>
  )
}

export function Authenticator({
  factors,
  incoming,
  verified,
  canEnroll,
}: {
  incoming: boolean
  factors: Factor[]
  verified: boolean
  canEnroll: boolean
}) {
  const [registration, setRegistration] = useState<{
    id: string
    qr: string
  } | null>(null)
  const [selected, setSelected] = useState(factors[0]?.id)
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const input = useRef<HTMLInputElement>(null)
  const initial = factors.length === 0
  const setup = initial || !!registration
  const entering = !!registration || (!initial && !verified)
  const title = setup
    ? initial
      ? "Google OTP 등록"
      : "Google OTP 예비 기기 등록"
    : verified
      ? "Google OTP 관리"
      : "Google OTP로 2단계 인증"
  const description = registration
    ? `${initial ? "휴대폰" : "예비 기기"}에서 Google OTP를 열고 ‘+’ → ‘QR 코드 스캔’을 선택하세요. 아래 코드를 스캔한 뒤 6자리 인증번호를 입력해 주세요.`
    : initial
      ? incoming
        ? "대표 관리자 이관을 수락하려면 휴대폰에 Google OTP를 설치하고 6자리 인증번호를 입력해 주세요."
        : "휴대폰에 구글 OTP를 설치하고 6자리 인증번호를 입력하면 관리자 센터를 이용할 수 있습니다."
      : verified
        ? canEnroll
          ? "휴대폰 분실에 대비해 다른 기기에도 Google OTP를 설치하고 예비 기기로 등록해 두세요."
          : "Google OTP가 등록된 두 기기 중 하나로 인증할 수 있습니다."
        : "휴대폰에서 Google OTP(아이폰은 Google Authenticator)를 열고 6자리 인증번호를 입력해 주세요."

  function enroll() {
    setError("")
    start(async () => {
      const result = await enrollAuthenticator()
      if (result.error) return setError(result.error)
      if (result.qr) setRegistration(result)
    })
  }

  function verify() {
    const id = registration?.id ?? selected
    if (!id || pending) return
    setError("")
    start(async () => {
      const message = await verifyAuthenticator(id, code)
      setError(message)
      setCode("")
      requestAnimationFrame(() => input.current?.focus())
    })
  }

  return (
    <div className="rounded-2xl border bg-card px-5 py-7 shadow-sm sm:p-9">
      <div className="mb-5 flex items-center gap-2.5 text-sm font-semibold text-primary">
        <span className="grid size-9 place-items-center rounded-xl bg-accent">
          <ShieldCheck aria-hidden className="size-5" />
        </span>
        {incoming ? "대표 관리자 이관" : "관리자 센터"}
      </div>
      <h1 id="mfa-title" className="text-[25px] font-bold tracking-tight">
        {title}
      </h1>
      <p className="mt-2 text-[15px] leading-6 text-pretty break-keep text-muted-foreground">
        {description}
      </p>

      {registration ? (
        <div className="mt-5 flex flex-col items-center gap-2.5 rounded-xl bg-muted/50 px-3 py-4">
          {/* 인증용 QR은 외부 이미지 최적화 서버에 전송하지 않습니다. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={registration.qr}
            width={196}
            height={196}
            className="rounded-lg bg-white p-2"
            alt="Google OTP 등록용 QR 코드"
          />
          <p className="text-center text-xs leading-5 break-keep text-muted-foreground">
            QR 코드와 인증번호는 다른 사람에게 공유하지 마세요.
          </p>
        </div>
      ) : initial ? (
        <ol className="mt-6 grid gap-5 rounded-xl bg-muted/55 p-3.5 sm:p-5">
          {[
            {
              Icon: Smartphone,
              label: "휴대폰에 Google OTP 설치",
              text: <InstallLinks />,
            },
            {
              Icon: QrCode,
              label: "QR 코드 스캔",
              text: "QR 코드를 만든 뒤 Google OTP에서 ‘+’ → ‘QR 코드 스캔’을 누르세요.",
            },
            {
              Icon: KeyRound,
              label: "인증번호 입력",
              text: "Google OTP에 표시된 6자리 번호를 이 화면에 입력하세요.",
            },
          ].map(({ Icon, label, text }) => (
            <li key={label} className="flex gap-3 sm:gap-3.5">
              <Icon
                aria-hidden
                className="mt-0.5 size-[19px] shrink-0 text-primary"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-1 text-[13px] leading-5 break-keep text-muted-foreground">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : verified ? (
        <>
          {canEnroll && (
            <div className="mt-3">
              <InstallLinks />
            </div>
          )}
          <ul className="mt-5 divide-y rounded-xl border px-4">
            {factors.map((f) => (
              <li className="flex items-center gap-2 py-4 text-sm" key={f.id}>
                <Smartphone
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
                <span className="min-w-0 font-medium wrap-anywhere">
                  {f.label}
                </span>
                <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success-foreground">
                  <Check aria-hidden className="size-4" />
                  등록됨
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {entering ? (
        <form
          className="mt-5 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            verify()
          }}
        >
          {!registration && factors.length > 1 && (
            <label className="grid gap-2 text-sm font-semibold">
              Google OTP 기기
              <select
                className="h-11 rounded-lg border bg-card px-3 text-sm font-medium"
                value={selected}
                disabled={pending}
                onChange={(e) => {
                  setSelected(e.target.value)
                  setError("")
                  setCode("")
                }}
              >
                {factors.map((f) => (
                  <option value={f.id} key={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label htmlFor="mfa-code" className="text-sm font-semibold">
            인증번호
          </label>
          <Input
            ref={input}
            id="mfa-code"
            type="text"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            required
            aria-invalid={!!error}
            aria-describedby={error ? "mfa-error" : undefined}
            disabled={pending}
            className="h-14 rounded-xl text-center text-xl font-semibold tracking-[0.34em] tabular-nums placeholder:text-muted-foreground/50 md:text-2xl"
            placeholder="000000"
            value={code}
            onChange={(e) => {
              setError("")
              setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
            }}
          />
          {error && (
            <p
              role="alert"
              id="mfa-error"
              className="text-sm leading-5 text-destructive"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="mt-2 h-12 w-full rounded-[10px] text-[15px] font-semibold"
            disabled={pending || code.length !== 6}
          >
            {pending
              ? "확인 중…"
              : incoming
                ? "인증하고 내 계정으로 돌아가기"
                : registration
                  ? "등록하고 관리자 센터 열기"
                  : "관리자 센터 열기"}
            <ArrowRight aria-hidden />
          </Button>
        </form>
      ) : (
        <>
          {error && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {error}
            </p>
          )}
          {canEnroll && (
            <Button
              onClick={enroll}
              disabled={pending}
              className="mt-6 h-12 w-full rounded-[10px] text-[15px] font-semibold"
            >
              <QrCode aria-hidden />
              {pending
                ? "QR 코드 준비 중…"
                : initial
                  ? "QR 코드 만들기"
                  : "예비 기기 등록"}
            </Button>
          )}
        </>
      )}

      {verified && (
        <Link
          href={incoming ? "/account/settings" : "/admin"}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "mt-3 h-11 w-full rounded-[10px]"
          )}
        >
          {incoming ? "내 계정으로 돌아가기" : "관리자 센터로 돌아가기"}
        </Link>
      )}
      {!verified && !setup && (
        <details className="mt-5 border-t pt-4 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 text-muted-foreground">
            <CircleHelp className="size-4" aria-hidden />
            Google OTP를 사용할 수 없나요?
          </summary>
          <p className="mt-3 leading-6 break-keep text-muted-foreground">
            예비 기기를 등록했다면 위에서 해당 기기를 선택하세요. 등록한 기기를
            모두 사용할 수 없다면 프로젝트 관리 담당자에게 본인 확인과 인증 수단
            복구를 요청하세요.
          </p>
        </details>
      )}
    </div>
  )
}
