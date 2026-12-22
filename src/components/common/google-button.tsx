import Link from "next/link"

import { GoogleMark } from "@/components/common/google-mark"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export function GoogleButton() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full gap-2.5 rounded-[10px] border-input bg-white px-3 text-[15px] font-medium"
          />
        }
      >
        <GoogleMark />
        Google로 계속하기
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl sm:max-w-sm"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GoogleMark />
            Google 로그인 안내
          </DialogTitle>
          <DialogDescription className="leading-6 break-keep">
            Google 인증은 연동 예정입니다. 예시 계정으로 가입 신청 화면을 미리
            볼 수 있습니다.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" size="lg" />}>
            닫기
          </DialogClose>
          <Link
            href="/account/status?example=google"
            className={buttonVariants({ size: "lg" })}
          >
            가입 신청 예시 보기
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
