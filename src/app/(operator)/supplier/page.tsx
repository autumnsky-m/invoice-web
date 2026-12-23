import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { SupplierForm } from "@/components/forms/supplier-form"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { selectedPreviewAccount } from "@/lib/mock/members"
import { quoteStore } from "@/lib/quote-store/store"

export const metadata: Metadata = {
  title: "공급자 정보",
}

export default async function SupplierPage() {
  await connection()
  if (selectedPreviewAccount()?.status !== "approved") notFound()
  return (
    <>
      <OperatorPageHeader title="공급자 정보" />
      <SupplierForm {...await quoteStore.getSupplierSettings()} />
    </>
  )
}
