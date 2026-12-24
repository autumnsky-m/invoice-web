"use server"

import { redirect } from "next/navigation"
import { z } from "zod"

import { loadOwnerFactors } from "./mfa"

const retry = "Google OTP를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요."
const limited = "요청이 많습니다. 잠시 기다린 뒤 다시 시도해 주세요."
const stale = "Google OTP 등록 상태가 바뀌었습니다. 화면을 새로고침해 주세요."

export async function enrollAuthenticator() {
  const state = await loadOwnerFactors({ writeCookies: true })
  if (!state) return { error: retry } as const
  if (!state.canEnroll) return { error: stale } as const
  const { client, authenticators, unfinished } = state
  const friendlyName = authenticators.length ? "예비 인증 앱" : "기본 인증 앱"
  // 이전 등록을 끝내지 못한 경우에만 같은 이름의 미확인 항목을 정리합니다.
  for (const factor of unfinished) {
    if (factor.friendly_name !== friendlyName) continue
    const { error } = await client.auth.mfa.unenroll({ factorId: factor.id })
    if (error) return { error: retry } as const
  }
  const { data, error } = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName,
    issuer: "S-miles",
  })
  if (error) return { error: error.status === 429 ? limited : retry } as const
  const prefix = "data:image/svg+xml;utf-8,"
  if (!data.totp.qr_code.startsWith(prefix)) return { error: retry } as const
  // QR은 현재 등록 화면에서만 표시합니다. 수동 등록 키와 URI는 보내지 않습니다.
  const svg = data.totp.qr_code.slice(prefix.length)
  return {
    id: data.id,
    qr: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
  } as const
}

export async function verifyAuthenticator(factorId: string, code: string) {
  const state = await loadOwnerFactors({ writeCookies: true })
  if (!state) return retry
  if (!z.uuid().safeParse(factorId).success) return stale
  if (typeof code !== "string" || !/^[0-9]{6}$/.test(code))
    return "인증번호 6자리를 입력해 주세요."
  const { client, authenticators, unfinished, canEnroll } = state
  const existing = authenticators.some((f) => f.id === factorId)
  const enrolling = canEnroll && unfinished.some((f) => f.id === factorId)
  if (!existing && !enrolling) return stale
  const challenge = await client.auth.mfa.challenge({ factorId })
  if (challenge.error) return challenge.error.status === 429 ? limited : retry
  const { error } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.data.id,
    code,
  })
  if (error) {
    if (error.status === 429) return limited
    return "인증번호가 맞지 않거나 만료되었습니다. Google OTP에 표시된 새 번호를 입력해 주세요."
  }
  // 갱신된 세션으로 다시 요청하고 관리자 페이지에서 DB 권한을 확인합니다.
  redirect(state.incoming ? "/account/settings" : "/admin")
}
