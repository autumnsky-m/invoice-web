import Link from "next/link"

import { Button } from "@/components/ui/button"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { remoteChangeMessage, type RemoteChange } from "@/lib/quote/presence"

const linkStyle = "font-semibold text-primary underline underline-offset-4"

/** 다른 화면의 변경으로 저장이 막혔을 때 입력을 잃지 않는 다음 작업을 안내합니다. */
export function ConflictBanner({
  quoteId,
  remote,
  stale,
  dirty,
  published,
  supplierEditing,
  pending,
  onSaveCopy,
}: {
  quoteId: string
  remote: RemoteChange | null
  stale: boolean
  dirty: boolean
  published: boolean
  supplierEditing: boolean
  pending: boolean
  onSaveCopy: () => void
}) {
  const removed = remote?.kind === "trash" || remote?.kind === "gone"
  // 이 화면을 새로 읽으면 버려지는 입력이 있는지 확인합니다.
  const keepOpen = (dirty && !stale) || supplierEditing
  const cause = remote
    ? remoteChangeMessage(remote)
    : stale
      ? "자동 보관 이후 저장된 견적이 바뀌어 덮어쓸 수 없습니다."
      : "다른 화면에서 견적이 변경되었습니다."

  return (
    <div
      id="quote-conflict"
      tabIndex={-1}
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning bg-warning/15 px-4 py-3 text-sm leading-6 break-keep"
    >
      <span>
        <strong className="font-semibold">{cause}</strong>{" "}
        {dirty
          ? "저장과 발행을 중단했습니다. 입력한 내용은 이 창에 남아 있습니다."
          : published
            ? "최신 내용을 확인해 주세요."
            : "저장과 발행을 중단했습니다."}
      </span>
      <div className="ml-auto flex flex-wrap items-center gap-3">
        {dirty && (
          <Button type="button" disabled={pending} onClick={onSaveCopy}>
            내 내용을 새 견적으로 저장
          </Button>
        )}
        {removed ? (
          !dirty && (
            <Link
              href="/quotes"
              onNavigate={guardNavigation}
              className={linkStyle}
            >
              목록으로
            </Link>
          )
        ) : keepOpen ? (
          <a
            href={`/quotes/${quoteId}`}
            target="_blank"
            rel="noopener noreferrer"
            className={linkStyle}
          >
            새 탭에서 최신본 확인
          </a>
        ) : (
          // 입력이 그대로이거나 불러온 복구본은 브라우저에 남으므로 다시 읽어도 됩니다.
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => window.location.reload()}
          >
            {stale ? "저장된 내용으로 돌아가기" : "최신 내용 불러오기"}
          </Button>
        )}
      </div>
    </div>
  )
}
