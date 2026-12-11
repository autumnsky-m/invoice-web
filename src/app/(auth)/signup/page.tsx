import type { Metadata } from "next"

import { SignupForm } from "@/components/forms/signup-form"

export const metadata: Metadata = {
  title: "회원가입",
}

/** 회원가입 "/signup" */
export default function SignupPage() {
  return <SignupForm />
}
