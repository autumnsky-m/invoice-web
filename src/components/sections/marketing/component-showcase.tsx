"use client"

import { Bell, Info, Mail, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { CopyButton } from "@/components/common/copy-button"
import { EmptyState } from "@/components/common/empty-state"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type DemoProps = {
  title: string
  description?: string
  /** 복사 버튼으로 제공할 사용 예시 코드 */
  code: string
  children: React.ReactNode
}

/** 예제 한 칸 — 제목 + 미리보기 + 코드 복사 버튼 */
function Demo({ title, description, code, children }: DemoProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex min-h-24 flex-wrap items-center justify-center gap-3 rounded-lg border border-dashed p-6">
          {children}
        </div>
        <div className="flex items-start gap-2 rounded-md bg-muted p-3">
          <pre className="flex-1 overflow-x-auto font-mono text-xs leading-relaxed">
            <code>{code}</code>
          </pre>
          <CopyButton value={code} label="코드 복사" />
        </div>
      </CardContent>
    </Card>
  )
}

/** 설치된 UI 컴포넌트 미리보기 모음 */
export function ComponentShowcase() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Demo
        title="Button"
        description="variant(종류)와 size(크기)를 조합해 사용합니다."
        code={`<Button>기본</Button>
<Button variant="outline">외곽선</Button>
<Button variant="destructive"><Trash2 /> 삭제</Button>`}
      >
        <Button>기본</Button>
        <Button variant="secondary">보조</Button>
        <Button variant="outline">외곽선</Button>
        <Button variant="ghost">고스트</Button>
        <Button variant="destructive">
          <Trash2 /> 삭제
        </Button>
        <Button variant="link">링크</Button>
        <Button size="icon" aria-label="추가">
          <Plus />
        </Button>
      </Demo>

      <Demo
        title="Badge · Avatar"
        code={`<Badge variant="secondary">보조</Badge>
<Avatar><AvatarFallback>홍</AvatarFallback></Avatar>`}
      >
        <Badge>기본</Badge>
        <Badge variant="secondary">보조</Badge>
        <Badge variant="outline">외곽선</Badge>
        <Badge variant="destructive">경고</Badge>
        <Avatar>
          <AvatarFallback>홍</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>KM</AvatarFallback>
        </Avatar>
      </Demo>

      <Demo
        title="Toast (sonner)"
        description="어디서든 toast() 함수로 알림을 띄웁니다."
        code={`import { toast } from "sonner"

toast.success("저장했습니다.")
toast.error("오류가 발생했습니다.")`}
      >
        <Button variant="outline" onClick={() => toast("기본 알림입니다.")}>
          기본
        </Button>
        <Button
          variant="outline"
          onClick={() => toast.success("저장했습니다.")}
        >
          성공
        </Button>
        <Button
          variant="outline"
          onClick={() => toast.error("오류가 발생했습니다.")}
        >
          오류
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast("메일을 보냈습니다.", {
              action: {
                label: "실행 취소",
                onClick: () => toast("취소했습니다."),
              },
            })
          }
        >
          액션 포함
        </Button>
      </Demo>

      <Demo
        title="Dialog · Popover · Tooltip"
        description="트리거는 render prop으로 버튼을 지정합니다."
        code={`<Dialog>
  <DialogTrigger render={<Button variant="outline" />}>
    열기
  </DialogTrigger>
  <DialogContent>...</DialogContent>
</Dialog>`}
      >
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>
            대화상자
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>뉴스레터 구독</DialogTitle>
              <DialogDescription>
                새 소식을 이메일로 받아보세요.
              </DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="demo-email">이메일</FieldLabel>
              <Input
                id="demo-email"
                type="email"
                placeholder="you@example.com"
              />
            </Field>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                취소
              </DialogClose>
              <DialogClose
                render={<Button />}
                onClick={() => toast.success("구독했습니다.")}
              >
                구독
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>
            <Bell /> 팝오버
          </PopoverTrigger>
          <PopoverContent>
            <PopoverHeader>
              <PopoverTitle>알림</PopoverTitle>
              <PopoverDescription>새 알림이 3개 있습니다.</PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>

        <Tooltip>
          <TooltipTrigger render={<Button variant="outline" />}>
            툴팁
          </TooltipTrigger>
          <TooltipContent>마우스를 올리면 보이는 설명</TooltipContent>
        </Tooltip>
      </Demo>

      <Demo
        title="Form 요소"
        description="실제 검증 예제는 /login, /signup, /settings 페이지를 참고하세요."
        code={`<Field>
  <FieldLabel htmlFor="email">이메일</FieldLabel>
  <Input id="email" type="email" />
</Field>`}
      >
        <div className="grid w-full max-w-xs gap-4">
          <Field>
            <FieldLabel htmlFor="demo-input">이메일</FieldLabel>
            <Input id="demo-input" type="email" placeholder="you@example.com" />
          </Field>
          <Field orientation="horizontal">
            <Checkbox id="demo-check" defaultChecked />
            <FieldLabel htmlFor="demo-check" className="font-normal">
              약관에 동의합니다
            </FieldLabel>
          </Field>
          <Field orientation="horizontal">
            <Switch id="demo-switch" />
            <FieldLabel htmlFor="demo-switch" className="font-normal">
              알림 받기
            </FieldLabel>
          </Field>
        </div>
      </Demo>

      <Demo
        title="Tabs"
        code={`<Tabs defaultValue="account">
  <TabsList>
    <TabsTrigger value="account">계정</TabsTrigger>
  </TabsList>
  <TabsContent value="account">...</TabsContent>
</Tabs>`}
      >
        <Tabs defaultValue="account" className="w-full max-w-sm">
          <TabsList>
            <TabsTrigger value="account">계정</TabsTrigger>
            <TabsTrigger value="password">비밀번호</TabsTrigger>
          </TabsList>
          <TabsContent
            value="account"
            className="pt-2 text-sm text-muted-foreground"
          >
            계정 정보를 변경합니다.
          </TabsContent>
          <TabsContent
            value="password"
            className="pt-2 text-sm text-muted-foreground"
          >
            비밀번호를 변경합니다.
          </TabsContent>
        </Tabs>
      </Demo>

      <Demo
        title="Alert"
        code={`<Alert>
  <Info />
  <AlertTitle>안내</AlertTitle>
  <AlertDescription>내용</AlertDescription>
</Alert>`}
      >
        <Alert>
          <Info />
          <AlertTitle>안내</AlertTitle>
          <AlertDescription>변경 사항은 저장 후 적용됩니다.</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <Mail />
          <AlertTitle>전송 실패</AlertTitle>
          <AlertDescription>메일 주소를 다시 확인해 주세요.</AlertDescription>
        </Alert>
      </Demo>

      <Demo
        title="Skeleton · EmptyState"
        description="로딩 중 자리 표시와 데이터 없음 화면입니다."
        code={`<Skeleton className="h-4 w-48" />
<EmptyState title="데이터가 없습니다" />`}
      >
        <div className="flex w-full items-center gap-4">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <EmptyState
          className="w-full"
          title="데이터가 없습니다"
          description="첫 항목을 추가해 보세요."
        />
      </Demo>
    </div>
  )
}
