"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, TriangleAlert } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { useBoolean } from "usehooks-ts"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  languageOptions,
  planOptions,
  type SettingsValues,
  settingsSchema,
} from "@/lib/validations/settings"

const BIO_MAX = 160

/** 계정 설정 폼 — 다양한 입력 요소 + zod 검증 + 저장 토스트 + 삭제 확인창 예제 */
export function SettingsForm() {
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    // 실제 서비스에서는 서버에서 불러온 사용자 정보로 채우세요.
    defaultValues: {
      name: "홍길동",
      email: "user@example.com",
      bio: "",
      language: "ko",
      plan: "free",
      emailNotifications: true,
      marketing: false,
    },
  })
  const deleteDialog = useBoolean(false)

  async function onSubmit(values: SettingsValues) {
    // TODO: 실제 저장 API 연결
    await new Promise((resolve) => setTimeout(resolve, 800))
    // 저장한 값을 새 기준값으로 설정 → "변경됨" 상태 초기화
    form.reset(values)
    toast.success("설정을 저장했습니다.")
  }

  const { isSubmitting, isDirty } = form.formState

  return (
    <div className="grid gap-6">
      <form
        id="settings-form"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <Card>
          <CardHeader>
            <CardTitle>프로필</CardTitle>
            <CardDescription>
              다른 사용자에게 보이는 정보입니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="grid gap-6 md:grid-cols-2">
                <Controller
                  name="name"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="settings-name">이름</FieldLabel>
                      <Input
                        {...field}
                        id="settings-name"
                        autoComplete="name"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  name="email"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="settings-email">이메일</FieldLabel>
                      <Input
                        {...field}
                        id="settings-email"
                        type="email"
                        autoComplete="email"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </div>
              <Controller
                name="bio"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="settings-bio">자기소개</FieldLabel>
                    <Textarea
                      {...field}
                      id="settings-bio"
                      placeholder="간단한 소개를 적어 주세요."
                      className="min-h-24 resize-none"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldDescription className="text-right tabular-nums">
                      {field.value.length}/{BIO_MAX}
                    </FieldDescription>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <FieldSeparator />

              <Controller
                name="language"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="md:max-w-xs"
                  >
                    <FieldLabel htmlFor="settings-language">언어</FieldLabel>
                    <Select
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      items={languageOptions}
                    >
                      <SelectTrigger
                        id="settings-language"
                        className="w-full"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {languageOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="plan"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldTitle>요금제</FieldTitle>
                    <RadioGroup
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      className="grid gap-3 md:grid-cols-3"
                    >
                      {planOptions.map((option) => (
                        <FieldLabel
                          key={option.value}
                          htmlFor={`plan-${option.value}`}
                        >
                          <Field orientation="horizontal">
                            <FieldContent>
                              <FieldTitle>{option.label}</FieldTitle>
                              <FieldDescription>
                                {option.description}
                              </FieldDescription>
                            </FieldContent>
                            <RadioGroupItem
                              value={option.value}
                              id={`plan-${option.value}`}
                            />
                          </Field>
                        </FieldLabel>
                      ))}
                    </RadioGroup>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <FieldSeparator />

              <Controller
                name="emailNotifications"
                control={form.control}
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel htmlFor="settings-email-noti">
                        이메일 알림
                      </FieldLabel>
                      <FieldDescription>
                        주문·계정 관련 중요 알림을 받습니다.
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="settings-email-noti"
                      name={field.name}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </Field>
                )}
              />
              <Controller
                name="marketing"
                control={form.control}
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel htmlFor="settings-marketing">
                        마케팅 정보 수신
                      </FieldLabel>
                      <FieldDescription>
                        새 기능과 이벤트 소식을 받습니다.
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="settings-marketing"
                      name={field.name}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </Field>
                )}
              />
            </FieldGroup>
          </CardContent>
          <CardFooter className="justify-end gap-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => form.reset()}
              disabled={!isDirty || isSubmitting}
            >
              되돌리기
            </Button>
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              저장
            </Button>
          </CardFooter>
        </Card>
      </form>

      {/* 위험 구역 — 확인 대화상자 예제 */}
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">계정 삭제</CardTitle>
          <CardDescription>
            계정과 모든 데이터가 영구적으로 삭제되며 되돌릴 수 없습니다.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-end">
          <AlertDialog
            open={deleteDialog.value}
            onOpenChange={deleteDialog.setValue}
          >
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              계정 삭제
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                  <TriangleAlert className="size-5 text-destructive" />
                  정말 삭제하시겠습니까?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  이 작업은 되돌릴 수 없습니다. 계정과 관련된 모든 데이터가
                  삭제됩니다.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>취소</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    // TODO: 실제 계정 삭제 API 연결
                    deleteDialog.setFalse()
                    toast.error("계정 삭제는 예제에서 실행되지 않습니다.")
                  }}
                >
                  삭제
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>
    </div>
  )
}
