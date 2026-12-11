import type { Metadata } from "next"

import { PageHeader } from "@/components/common/page-header"
import { SettingsForm } from "@/components/forms/settings-form"

export const metadata: Metadata = {
  title: "설정",
}

/** 설정 "/settings" — 폼 예제 */
export default function SettingsPage() {
  return (
    <div className="mx-auto grid w-full max-w-4xl gap-6">
      <PageHeader
        title="설정"
        description="계정 정보와 알림 설정을 관리합니다."
      />
      <SettingsForm />
    </div>
  )
}
