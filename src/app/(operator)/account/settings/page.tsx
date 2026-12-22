import type { Metadata } from "next"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { AccountSettings } from "@/components/sections/members/account-settings"
import { getPreviewAccount, previewGoogleEmail } from "@/lib/mock/members"

export const metadata: Metadata = { title: "내 계정" }

export default function SettingsPage() {
  return (
    <>
      <OperatorPageHeader title="내 계정" />
      <AccountSettings
        exampleEmail={getPreviewAccount().googleEmail ?? previewGoogleEmail}
      />
    </>
  )
}
