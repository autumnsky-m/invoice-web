"use client"

import { useFormStatus } from "react-dom"
import { toast } from "sonner"

import { GoogleMark } from "@/components/common/google-mark"
import { Button } from "@/components/ui/button"
import { actionFallback } from "@/lib/action-fallback"
import { signInWithGoogle } from "@/lib/auth/actions"

function SignInButton() {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      disabled={pending}
      variant="outline"
      className="h-12 w-full gap-2.5 rounded-[10px] border-input bg-white px-3 text-[15px] font-medium"
    >
      <GoogleMark />
      {pending ? "Google로 이동 중…" : "Google로 계속하기"}
    </Button>
  )
}

export function GoogleButton({ next = "/quotes" }: { next?: string }) {
  async function signIn(form: FormData) {
    const sent = await signInWithGoogle(form).then(
      () => true,
      actionFallback(false)
    )
    if (!sent)
      toast.error(
        "Google로 이동하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요."
      )
  }

  return (
    <form action={signIn}>
      <input type="hidden" name="next" value={next} />
      <SignInButton />
    </form>
  )
}
