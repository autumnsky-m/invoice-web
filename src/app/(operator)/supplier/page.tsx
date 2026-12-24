import type { Metadata } from "next"
import { requireMember } from "@/lib/auth/session"

import { SupplierForm } from "@/components/forms/supplier-form"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { quoteStore } from "@/lib/quote-store/store"

export const metadata: Metadata = {
  title: "공급자 정보",
}

export default async function SupplierPage() {
  await requireMember()
  return (
    <>
      <OperatorPageHeader title="공급자 정보" />
      <SupplierForm {...await quoteStore.getSupplierSettings()} />
    </>
  )
}
