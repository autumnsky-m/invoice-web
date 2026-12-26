"use client"

import { useEffect, useState } from "react"
import { clearQuoteDrafts } from "@/hooks/use-quote-draft"
import { confirmLeave } from "@/hooks/use-unsaved-guard"
import { signOut } from "@/lib/auth/actions"

const channel = "invoice:session"

let leaving = false
function leave(path = "/login") {
  if (leaving) return
  leaving = true
  clearQuoteDrafts()
  window.location.replace(path)
}

export function SessionGuard() {
  useEffect(() => {
    const messages =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(channel)
        : null
    if (messages)
      messages.onmessage = ({ data }) => {
        if (data === "logout") leave()
      }
    function checkPage(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener("pageshow", checkPage)
    return () => {
      window.removeEventListener("pageshow", checkPage)
      messages?.close()
    }
  }, [])
  return null
}

export function finishLogout(withdrawn?: "done" | "queued") {
  if (typeof BroadcastChannel !== "undefined") {
    const messages = new BroadcastChannel(channel)
    messages.postMessage("logout")
    messages.close()
  }
  leave(withdrawn ? "/login?withdrawn=" + withdrawn : "/login")
}

export function useLogout() {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  async function logout() {
    // 로그아웃하면 복구본도 지워지므로 저장 안 한 입력이 있으면 먼저 묻습니다.
    if (pending || !confirmLeave()) return
    setPending(true)
    setFailed(false)
    const result = await signOut().catch(() => null)
    if (!result?.ok) {
      setPending(false)
      setFailed(true)
      return
    }
    finishLogout()
  }
  return { logout, pending, failed }
}

export function LogoutButton() {
  const { logout, pending, failed } = useLogout()
  return (
    <>
      <SessionGuard />
      <button
        type="button"
        className="cursor-pointer py-1 font-medium text-primary hover:underline"
        onClick={logout}
        disabled={pending}
      >
        {pending ? "로그아웃 중…" : "로그아웃"}
      </button>
      {failed && (
        <p role="alert">로그아웃하지 못했습니다. 다시 시도해 주세요.</p>
      )}
    </>
  )
}
