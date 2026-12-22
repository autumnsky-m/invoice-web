"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Pencil } from "lucide-react"
import { useState } from "react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { useMemberPreview } from "@/components/providers/member-preview-provider"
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
import { profileSchema } from "@/lib/validations/auth"

import { ProfilePhotoEditor } from "./profile-photo-editor"

function ProfileForm({ onSaved }: { onSaved: () => void }) {
  const { viewer, saveProfile } = useMemberPreview()
  const [photo, setPhoto] = useState(viewer.photo)
  const [busy, setBusy] = useState(false)
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: viewer.name },
  })
  const name = useWatch({ control, name: "name" })
  return (
    <form
      className="grid min-w-0 gap-5"
      noValidate
      onSubmit={handleSubmit((values) => {
        if (busy) return
        saveProfile({ name: values.name, photo })
        onSaved()
        toast.success("프로필을 변경했습니다.", {
          description: "이 탭의 미리보기에만 반영됩니다.",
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
        <Button type="submit" size="lg" disabled={busy}>
          프로필 저장
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ProfileDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full rounded-[10px] sm:w-auto xl:w-full"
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
        {open && <ProfileForm onSaved={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  )
}
