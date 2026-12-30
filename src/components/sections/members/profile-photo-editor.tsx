import { Camera, Check, Trash2, ZoomIn, ZoomOut } from "lucide-react"
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react"
import { useUnmount } from "usehooks-ts"

import { MemberAvatar } from "@/components/common/member-avatar"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  maxPhotoZoom,
  minPhotoZoom,
  movePhoto,
  photoFileError,
  profilePhotoSize,
  profilePhotoTypes,
  zoomPhoto,
  type PhotoCrop,
} from "@/lib/profile-photo"

const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
const zoomStep = 10

type ProfilePhotoEditorProps = {
  photo: string | null
  name: string
  onChange: (photo: string | null) => void
  onBusyChange: (busy: boolean) => void
}

export function ProfilePhotoEditor({
  photo,
  name,
  onChange,
  onBusyChange,
}: ProfilePhotoEditorProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const image = useRef<ImageBitmap | null>(null)
  const request = useRef(0)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [state, setState] = useState<"idle" | "loading" | PhotoCrop>("idle")
  const [error, setError] = useState("")
  const phase = typeof state === "string" ? state : "editing"

  function discardImage() {
    request.current++
    drag.current = null
    image.current?.close()
    image.current = null
  }

  useUnmount(() => {
    if (!request.current) return
    discardImage()
    onBusyChange(false)
  })

  function finish(message = "") {
    discardImage()
    setState("idle")
    setError(message)
    onBusyChange(false)
  }

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ""
    if (!file) return

    discardImage()
    const selection = request.current
    setState("loading")
    setError("")
    onBusyChange(true)
    try {
      const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
      if (selection !== request.current) return
      const invalid = photoFileError(file, header)
      if (invalid) return finish(invalid)

      const bitmap = await createImageBitmap(file)
      // 다시 선택하거나 창을 닫은 뒤 완료된 디코딩 결과는 즉시 폐기합니다.
      if (selection !== request.current) {
        bitmap.close()
        return
      }
      image.current = bitmap
      setState(zoomPhoto(bitmap))
    } catch {
      if (selection === request.current) {
        finish("사진을 읽을 수 없습니다. 다른 파일을 선택해 주세요.")
      }
    }
  }

  useLayoutEffect(() => {
    // 사진을 읽는 동안 사용자가 이름 입력란 등으로 옮긴 포커스를 유지합니다.
    const active = document.activeElement
    if (active !== chooseButton.current && !active?.contains(input.current))
      return
    if (phase === "editing") canvas.current?.focus()
    else if (phase === "idle" && request.current) chooseButton.current?.focus()
  }, [phase])

  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d")
    const bitmap = image.current
    if (!context || !bitmap || typeof state === "string") return
    const scale = profilePhotoSize / state.size
    // 사진을 줄였거나 옮겨서 생긴 빈 곳은 흰색으로 저장합니다.
    context.fillStyle = "#fff"
    context.fillRect(0, 0, profilePhotoSize, profilePhotoSize)
    // 큰 사진을 한 번에 줄여도 계단 현상이 덜 생기게 합니다.
    context.imageSmoothingQuality = "high"
    context.drawImage(
      bitmap,
      -state.x * scale,
      -state.y * scale,
      bitmap.width * scale,
      bitmap.height * scale
    )
  }, [state])

  function pan(dx: number, dy: number) {
    const bitmap = image.current
    if (!bitmap) return
    setState((current) =>
      typeof current === "string" ? current : movePhoto(bitmap, current, dx, dy)
    )
  }

  function zoom(percent: (current: number) => number) {
    const bitmap = image.current
    if (!bitmap) return
    setState((current) =>
      typeof current === "string"
        ? current
        : zoomPhoto(bitmap, percent(current.zoom), current)
    )
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const previous = drag.current
    if (previous?.id !== event.pointerId) return
    const width = event.currentTarget.clientWidth
    if (!width) return
    pan(
      (event.clientX - previous.x) / width,
      (event.clientY - previous.y) / width
    )
    previous.x = event.clientX
    previous.y = event.clientY
  }

  function moveByKey(event: KeyboardEvent<HTMLCanvasElement>) {
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault()
    const distance = event.shiftKey ? 0.12 : 0.03
    pan(direction[0] * distance, direction[1] * distance)
  }

  function applyPhoto() {
    const preview = canvas.current
    if (!preview?.getContext("2d")) return finish("사진을 편집할 수 없습니다.")
    let result: string
    try {
      result = preview.toDataURL("image/webp", 0.9)
    } catch {
      return finish("사진을 적용할 수 없습니다. 다른 사진을 선택해 주세요.")
    }
    onChange(result)
    finish()
  }

  const choosePhoto = (
    <Button
      ref={chooseButton}
      type="button"
      variant="outline"
      className="h-9"
      onClick={() => input.current?.click()}
    >
      <Camera aria-hidden />
      {state !== "idle" ? "다른 사진 선택" : photo ? "사진 변경" : "사진 등록"}
    </Button>
  )

  return (
    <section aria-label="프로필 사진" className="min-w-0 space-y-2">
      <input
        ref={input}
        type="file"
        accept={profilePhotoTypes}
        aria-label="프로필 사진 파일 선택"
        className="hidden"
        onChange={selectPhoto}
      />
      {state === "idle" ? (
        <div className="flex flex-wrap items-center gap-4">
          <MemberAvatar
            name={name}
            photo={photo}
            className="size-20 text-2xl"
          />
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap gap-2">
              {choosePhoto}
              {photo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="text-muted-foreground hover:bg-destructive/5 hover:text-destructive"
                  aria-label="사진 삭제"
                  title="사진 삭제"
                  onClick={() => {
                    setError("")
                    onChange(null)
                    chooseButton.current?.focus()
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              JPG, PNG, WebP · 최대 5MB
            </p>
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-accent/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">프로필 사진</span>
            {choosePhoto}
          </div>
          {state === "loading" ? (
            <p
              role="status"
              className="py-3 text-center text-sm text-muted-foreground"
            >
              사진을 여는 중입니다.
            </p>
          ) : (
            <>
              <canvas
                ref={canvas}
                width={profilePhotoSize}
                height={profilePhotoSize}
                tabIndex={0}
                aria-label="사진 위치 조정"
                aria-describedby={`${id}-help`}
                onPointerDown={startDrag}
                onPointerMove={moveDrag}
                onLostPointerCapture={() => {
                  drag.current = null
                }}
                onKeyDown={moveByKey}
                className="mx-auto aspect-square h-auto w-full max-w-64 cursor-grab touch-none rounded-full border bg-card shadow-sm outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:cursor-grabbing"
              />
              <p
                id={`${id}-help`}
                className="text-center text-xs leading-5 break-keep text-muted-foreground"
              >
                사진을 드래그하거나 방향키로 옮기세요.
              </p>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor={id}>사진 크기</Label>
                  <span className="text-sm font-medium text-primary tabular-nums">
                    {state.zoom}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="사진 축소"
                    title="축소"
                    // 끝에 닿아 눌리지 않아도 키보드 위치는 남깁니다.
                    disabled={state.zoom <= minPhotoZoom}
                    focusableWhenDisabled
                    className="data-disabled:pointer-events-none data-disabled:opacity-50"
                    onClick={() => zoom((current) => current - zoomStep)}
                  >
                    <ZoomOut aria-hidden />
                  </Button>
                  <input
                    id={id}
                    type="range"
                    min={minPhotoZoom}
                    max={maxPhotoZoom}
                    value={state.zoom}
                    aria-valuetext={`${state.zoom}%`}
                    className="block h-7 min-w-0 flex-1 cursor-pointer accent-primary"
                    onChange={(event) => {
                      const next = event.currentTarget.valueAsNumber
                      zoom(() => next)
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="사진 확대"
                    title="확대"
                    disabled={state.zoom >= maxPhotoZoom}
                    focusableWhenDisabled
                    className="data-disabled:pointer-events-none data-disabled:opacity-50"
                    onClick={() => zoom((current) => current + zoomStep)}
                  >
                    <ZoomIn aria-hidden />
                  </Button>
                </div>
              </div>
            </>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => finish()}
            >
              편집 취소
            </Button>
            {phase === "editing" && (
              <Button type="button" className="h-10" onClick={applyPhoto}>
                <Check aria-hidden /> 사진 적용
              </Button>
            )}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm break-keep text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
