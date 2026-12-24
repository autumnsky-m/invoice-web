"use client"

import { useRouter } from "next/navigation"
import { nextRemovalTick } from "@/lib/member-retention"
import { useEffect, createContext, useContext, type ReactNode } from "react"
import type { getAdminDirectory } from "@/lib/auth/admin-directory"

type Directory = Awaited<ReturnType<typeof getAdminDirectory>>
const Context = createContext<Directory | null>(null)

export function AdminProvider({
  data,
  children,
}: {
  data: Directory
  children: ReactNode
}) {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => router.refresh()
    const untilTransfer =
      data.transfer?.status === "pending"
        ? Date.parse(data.transfer.expiresAt) - data.now
        : Infinity
    const delay = Math.min(
      untilTransfer,
      nextRemovalTick(data.members, data.now)
    )
    const timer = Number.isFinite(delay)
      ? setTimeout(refresh, Math.max(1000, delay + 50))
      : undefined
    window.addEventListener("focus", refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("focus", refresh)
    }
  }, [router, data])
  return <Context value={data}>{children}</Context>
}

export function useAdminDirectory() {
  const value = useContext(Context)
  if (!value) throw new Error("관리자 센터에서만 사용할 수 있습니다.")
  return value
}
