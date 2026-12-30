export const profilePhotoSize = 320
export const minPhotoZoom = 25
export const maxPhotoZoom = 300

// 확장자만 바꾼 파일을 거르기 위해 파일 앞부분도 확인합니다.
const signatures = new Map<string, (number | null)[]>([
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  // WebP의 RIFF와 WEBP 사이 네 바이트는 파일 크기입니다.
  [
    "image/webp",
    [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50],
  ],
])

export const profilePhotoTypes = Array.from(signatures.keys()).join(",")

export function photoFileError(
  file: Pick<File, "size" | "type">,
  header: Uint8Array
): string | undefined {
  const signature = signatures.get(file.type)
  if (!signature) return "JPG, PNG, WebP 사진만 선택할 수 있습니다."
  if (file.size > 5 * 1024 * 1024) return "5MB 이하의 사진을 선택해 주세요."
  if (
    !file.size ||
    signature.some((byte, i) => byte !== null && header[i] !== byte)
  ) {
    return "사진을 읽을 수 없습니다. 다른 파일을 선택해 주세요."
  }
}

type Dimensions = { width: number; height: number }
export type PhotoCrop = { x: number; y: number; size: number; zoom: number }

// 줄이거나 원하는 곳에 둘 수 있게 빈 곳을 허용하되, 틀의 가운데는 사진 위에 둔다.
function fitCrop(image: Dimensions, crop: PhotoCrop): PhotoCrop {
  const half = crop.size / 2
  return {
    ...crop,
    x: Math.max(-half, Math.min(crop.x, image.width - half)),
    y: Math.max(-half, Math.min(crop.y, image.height - half)),
  }
}

/** 원본 픽셀 기준으로 자를 영역을 구합니다. 확대할 때는 현재 중심을 유지합니다. */
export function zoomPhoto(
  image: Dimensions,
  percent = 100,
  previous?: PhotoCrop
): PhotoCrop {
  const zoom = Math.max(minPhotoZoom, Math.min(percent, maxPhotoZoom))
  const size = Math.min(image.width, image.height) / (zoom / 100)
  const centerX = previous ? previous.x + previous.size / 2 : image.width / 2
  const centerY = previous ? previous.y + previous.size / 2 : image.height / 2
  return fitCrop(image, {
    x: centerX - size / 2,
    y: centerY - size / 2,
    size,
    zoom,
  })
}

/** 화면에서 사진을 옮긴 비율만큼 원본의 자르기 영역은 반대로 움직입니다. */
export function movePhoto(
  image: Dimensions,
  crop: PhotoCrop,
  dx: number,
  dy: number
): PhotoCrop {
  return fitCrop(image, {
    ...crop,
    x: crop.x - dx * crop.size,
    y: crop.y - dy * crop.size,
  })
}
