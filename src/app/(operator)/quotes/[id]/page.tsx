import { Trash2 } from "lucide-react"
import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { requireMember } from "@/lib/auth/session"
import { z } from "zod"

import { EmptyState } from "@/components/common/empty-state"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { buttonVariants } from "@/components/ui/button"
import { QuoteEditorSession } from "@/components/sections/quote-editor/quote-editor-session"
import { quoteStore } from "@/lib/quote-store/store"
import { quoteFormSchema } from "@/lib/validations/quote"

export const metadata: Metadata = {
  title: "견적 작성",
}

export default async function QuoteEditorPage({
  params,
}: PageProps<"/quotes/[id]">) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  await requireMember()
  const editor = await quoteStore.getEditor(id)
  if (!editor) notFound()
  if (editor.kind === "trash") {
    return (
      <QuoteEditorSession
        key={id}
        editor={null}
        fallback={<TrashedQuote folderId={editor.folderId} />}
      />
    )
  }
  const { quote, supplier } = editor

  return (
    <QuoteEditorSession
      key={id}
      editor={{
        id,
        status: quote.status,
        sharePath:
          quote.status === "published" && quote.shareToken
            ? `/q/${quote.shareToken}`
            : null,
        revision: quote.revision,
        supplierRevision: editor.supplierRevision,
        updatedAt: quote.updatedAt,
        documentNumber: quote.documentNumber,
        alias: quote.alias ?? "",
        supplier,
        images: editor.images,
        defaultValues: quoteFormSchema.parse(quote),
      }}
      fallback={null}
    />
  )
}

function TrashedQuote({ folderId }: { folderId: string | null }) {
  return (
    <>
      <OperatorPageHeader title="견적 작성" />
      <EmptyState
        icon={Trash2}
        className="m-5 min-h-80 rounded-2xl border-solid bg-card px-5 break-keep"
        title="휴지통으로 이동한 견적입니다"
        description="휴지통에서 복원한 후 다시 열 수 있습니다."
        action={
          <Link
            href={folderId ? `/trash?folder=${folderId}` : "/trash"}
            className={buttonVariants({ variant: "outline" })}
          >
            휴지통으로 이동
          </Link>
        }
      />
    </>
  )
}
