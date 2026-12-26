"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil } from "lucide-react"
import { useState } from "react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { actionFallback } from "@/lib/action-fallback"
import { saveProfile } from "@/lib/auth/lifecycle"
import { Button } from "@/components/ui/button"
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { nameMaxLength, profileSchema } from "@/lib/validations/auth"

import { ProfilePhotoEditor } from "./profile-photo-editor"

type Profile = { name: string; signupName: string; photo: string | null }
function ProfileForm({
  onSaved,
  viewer,
}: {
  onSaved: () => void
  viewer: Profile
}) {
  const [photo, setPhoto] = useState(viewer.photo)
  const [busy, setBusy] = useState(false)
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: viewer.name },
  })
  const name = useWatch({ control, name: "name" })
  return (
    <form
      className="grid min-w-0 gap-5"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        if (busy) return
        const error = await saveProfile(
          values.name,
          photo === viewer.photo ? undefined : photo
        ).catch(
          actionFallback(
            "프로필을 저장하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요."
          )
        )
        if (error) {
          toast.error(error)
          return
        }
        onSaved()
        toast.success("프로필을 변경했습니다.", {
          position: "top-center",
          duration: 2000,
        })
      })}
    >
      <ProfilePhotoEditor
        name={name.trim() || viewer.name}
        photo={photo}
        onChange={setPhoto}
        onBusyChange={setBusy}
      />
      <Field data-invalid={!!errors.name} className="min-w-0 gap-2">
        <FieldLabel htmlFor="display-name">표시 이름</FieldLabel>
        <Input
          id="display-name"
          {...register("name")}
          maxLength={nameMaxLength}
          autoComplete="off"
          required
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "display-name-error" : "signup-name"}
          className="h-11 rounded-[10px] px-3.5"
        />
        {errors.name && (
          <FieldError id="display-name-error" errors={[errors.name]} />
        )}
        <p
          id="signup-name"
          className="text-[13px] leading-5 wrap-anywhere text-muted-foreground"
        >
          가입 이름{" "}
          <span className="ml-1 font-medium text-foreground">
            {viewer.signupName}
          </span>
        </p>
      </Field>
      <DialogFooter className="mx-0 mb-0 flex-row justify-end border-0 bg-transparent p-0">
        <DialogClose
          render={<Button type="button" variant="outline" size="lg" />}
        >
          취소
        </DialogClose>
        <Button type="submit" size="lg" disabled={busy || isSubmitting}>
          {isSubmitting ? "저장 중…" : "프로필 저장"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ProfileDialog({ viewer }: { viewer: Profile }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full rounded-[10px] sm:w-auto"
          />
        }
      >
        <Pencil aria-hidden />
        프로필 수정
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-2xl p-5 sm:max-w-[420px] sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            프로필 수정
          </DialogTitle>
          <DialogDescription className="leading-5 break-keep">
            업무에 사용할 이름과 사진을 설정하세요. 가입 이름과 이메일은
            변경되지 않습니다.
          </DialogDescription>
        </DialogHeader>
        {open && <ProfileForm viewer={viewer} onSaved={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  )
}
