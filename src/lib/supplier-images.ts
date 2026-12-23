export const imageSlots = ["logo", "seal"] as const
export type ImageSlot = (typeof imageSlots)[number]
export type SupplierImages = Record<ImageSlot, string | null>
export const noImages: SupplierImages = { logo: null, seal: null }
export const imageLimits = {
  logo: { width: 480, height: 160 },
  seal: { width: 256, height: 256 },
} as const
export const pngPrefix = "data:image/png;base64,"
