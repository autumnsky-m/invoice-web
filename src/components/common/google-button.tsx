"use client"

import { useFormStatus } from "react-dom"
import { GoogleMark } from "@/components/common/google-mark"
import { Button } from "@/components/ui/button"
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
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <SignInButton />
    </form>
  )
}
