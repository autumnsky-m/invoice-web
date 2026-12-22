import type { Metadata } from "next"

import { SupplierForm } from "@/components/forms/supplier-form"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { mockSaveSupplier } from "@/lib/mock/actions"
import { mockSupplier } from "@/lib/mock/supplier"

export const metadata: Metadata = {
  title: "공급자 정보",
}

export default function SupplierPage() {
  return (
    <>
      <OperatorPageHeader title="공급자 정보" />
      <SupplierForm supplier={mockSupplier} saveAction={mockSaveSupplier} />
    </>
  )
}
