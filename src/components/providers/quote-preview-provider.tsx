"use client"

import { useRouter, useSearchParams } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react"

import { toast } from "sonner"

import { useMemberPreview } from "@/components/providers/member-preview-provider"
import { formatDate } from "@/lib/format"
import { createPreviewId, parsePreviewId } from "@/lib/quote/list"
import { normalizeProjectName } from "@/lib/quote/projects"
import {
  expireTrash,
  expiresAt,
  moveToTrash,
  resolveTrash,
  type ProjectState,
  type QuotePreview,
} from "@/lib/quote/trash"
import type { ProjectFolder, QuoteListRow } from "@/lib/quote/types"

type PreviewState = ProjectState & {
  setAlias: (id: string, value: string) => void
  activeProject: string | undefined
  openProject: (name: string, create?: boolean) => void
  save: (preview: QuotePreview) => void
  remove: (target: ProjectFolder | QuoteListRow) => void
  resolve: (
    batchId: string,
    action: "restore" | "purge",
    quoteId?: string
  ) => void
  openDraft: (source?: QuoteListRow) => void
  opening: boolean
}

const PreviewContext = createContext<PreviewState | null>(null)

// 목록과 작성 화면 사이를 오갈 때만 변경을 유지합니다. null은 삭제한 행입니다.
export function QuotePreviewProvider({ children }: { children: ReactNode }) {
  const { viewer } = useMemberPreview()
  const [state, setState] = useState<ProjectState>(() => ({
    changes: new Map(),
    aliases: new Map(),
    manualNames: [],
    trash: [],
  }))
  const latest = useRef(state)
  const undoId = useRef<string | null>(null)
  const commit = useCallback((next: ProjectState) => {
    if (next === latest.current) return
    // 다른 변경 후에는 현재 휴지통에서 남은 대상과 합칠 폴더를 확인합니다.
    if (undoId.current) {
      toast.dismiss(undoId.current)
      undoId.current = null
    }
    latest.current = next
    setState(next)
  }, [])
  const { trash } = state
  useEffect(() => {
    if (!trash.length) return
    let timer: number
    function refresh() {
      window.clearTimeout(timer)
      const now = Date.now()
      const next = expireTrash(latest.current, now)
      commit(next)
      if (!next.trash.length) return
      const deadline = Math.min(...next.trash.map(expiresAt))
      // 30일은 브라우저의 단일 타이머 한도를 넘어 나누어 예약합니다.
      timer = window.setTimeout(
        refresh,
        Math.min(deadline - now, 2_147_000_000)
      )
    }
    refresh()
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [trash, commit])

  // 주소에는 행사명 대신 현재 탭에서만 쓰는 식별자를 넣습니다.
  const [visited, setVisited] = useState(new Map<string, string>())
  const projectKey = useSearchParams().get("project")
  const activeProject = projectKey ? visited.get(projectKey) : undefined
  const sequence = useRef(0)
  const router = useRouter()
  const [opening, startTransition] = useTransition()

  function openProject(name: string, create = false) {
    const normalized = normalizeProjectName(name)
    if (!normalized) return
    const current = latest.current
    if (create && !current.manualNames.includes(normalized))
      commit({ ...current, manualNames: [normalized, ...current.manualNames] })
    const known = Array.from(visited).find(([, value]) => value === normalized)
    const key = known?.[0] ?? crypto.randomUUID()
    if (!known) setVisited((previous) => new Map(previous).set(key, normalized))
    router.push(`/quotes?project=${key}`)
  }

  function setAlias(id: string, value: string) {
    const alias = value.trim()
    const current = latest.current
    if (
      current.changes.get(id) === null ||
      (current.aliases.get(id) ?? "") === alias
    )
      return
    const aliases = new Map(current.aliases)
    if (alias) aliases.set(id, alias)
    else aliases.delete(id)
    commit({ ...current, aliases })
  }

  function save(preview: QuotePreview) {
    // 복제 주소에서 새로고침한 뒤에도 현재 탭의 예시 번호가 겹치지 않게 합니다.
    const parsed = parsePreviewId(preview.row.id)
    if (parsed) sequence.current = Math.max(sequence.current, parsed.sequence)
    const current = latest.current
    if (current.changes.get(preview.row.id) === null) return
    commit({
      ...current,
      changes: new Map(current.changes).set(preview.row.id, preview),
    })
  }

  function resolve(
    batchId: string,
    action: "restore" | "purge",
    quoteId?: string
  ) {
    if (viewer.status !== "approved") return
    const current = latest.current
    const now = Date.now()
    const batch = current.trash.find((entry) => entry.id === batchId)
    const next = resolveTrash(current, batchId, action, now, quoteId)
    commit(next)
    if (!batch || expiresAt(batch) <= now) {
      toast.info("이미 처리했거나 보관 기간이 지난 항목입니다.")
    } else if (next !== current) {
      toast.success(
        action === "restore" ? "프로젝트에 복원했습니다." : "영구 삭제했습니다."
      )
    }
  }

  function remove(target: ProjectFolder | QuoteListRow) {
    if (viewer.status !== "approved") return
    const current = latest.current
    const id = crypto.randomUUID()
    const next = moveToTrash(current, target, {
      id,
      deletedBy: viewer.id,
      deletedAt: Date.now(),
    })
    if (next === current) return
    commit(next)
    undoId.current = id
    toast.success("휴지통으로 이동했습니다.", {
      id,
      action: {
        label: "실행 취소",
        onClick: () => {
          if (undoId.current === id) resolve(id, "restore")
        },
      },
    })
  }

  function openDraft(source?: QuoteListRow) {
    if (opening || (source && latest.current.changes.get(source.id) === null))
      return
    sequence.current += 1
    const id = createPreviewId(source?.id ?? "new", sequence.current)
    const issueDate = formatDate(new Date(), "yyyy-MM-dd")
    const values = source && latest.current.changes.get(source.id)?.values
    // 변경하지 않은 예시의 안·품목은 작성 화면에서 읽습니다.
    save({
      row: {
        id,
        issueDate,
        title: source?.title ?? "",
        clientName: source?.clientName ?? "",
        total: source?.total ?? 0,
        status: "draft",
        documentNumber: null,
      },
      // 폴더에서 새로 만들면 입력칸만 미리 채우고 분류는 견적 저장에 성공했을 때 확정합니다.
      suggestedTitle: source ? undefined : activeProject,
      copiedTitle: source?.title,
      sharePath: null,
      values: values ? { ...structuredClone(values), issueDate } : undefined,
    })
    startTransition(() => router.push(`/quotes/${id}`))
  }

  return (
    <PreviewContext
      value={{
        ...state,
        resolve,
        openDraft,
        opening,
        save,
        remove,
        setAlias,
        activeProject,
        openProject,
      }}
    >
      {children}
    </PreviewContext>
  )
}

export function useQuotePreviews() {
  const state = useContext(PreviewContext)
  if (!state) throw new Error("QuotePreviewProvider 안에서 사용해 주세요.")
  return state
}
