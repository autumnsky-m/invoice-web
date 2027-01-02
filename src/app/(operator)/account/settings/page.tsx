import type { Metadata } from "next"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { AccountSettings } from "@/components/sections/members/account-settings"
import { requireMember } from "@/lib/auth/session"
import { getAccountState } from "@/lib/auth/account"

export const metadata: Metadata = { title: "내 계정" }

export default async function SettingsPage() {
  const { id, name, signupName, email, role, photo, company } =
    await requireMember()
  const account = await getAccountState()
  return (
    <>
      <OperatorPageHeader title="내 계정" />
      <AccountSettings
        viewer={{ id, name, signupName, email, role, photo }}
        account={account}
        company={company}
      />
    </>
  )
}
