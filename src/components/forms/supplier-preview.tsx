import Image from "next/image"
import type { SupplierImages } from "@/lib/supplier-images"
import { Eye } from "lucide-react"
import { useWatch, type Control } from "react-hook-form"

import { quoteLabels } from "@/lib/quote/labels"
import type { Supplier } from "@/lib/validations/quote"

import { supplierFields } from "./supplier-fields"

export function SupplierPreview({
  control,
  images,
}: {
  control: Control<Supplier>
  images: SupplierImages
}) {
  const values = useWatch({ control })
  const filled = supplierFields.filter((name) => values[name]?.trim())

  return (
    <aside
      aria-labelledby="preview-label"
      className="@container min-w-0 space-y-4 @min-[45rem]:sticky @min-[45rem]:top-6"
    >
      <h2
        id="preview-label"
        className="flex items-center gap-2 text-base font-semibold tracking-tight"
      >
        <Eye className="size-[18px] text-primary" aria-hidden />
        견적서 미리보기
      </h2>
      <div className="rounded-2xl border bg-accent/45 bg-[radial-gradient(#d8d8ec_0.8px,transparent_0.8px)] bg-size-[14px_14px] p-3 @min-[20rem]:p-5 @sm:p-6">
        <div className="mx-auto max-w-md rounded-lg border bg-card px-4 py-6 shadow-[0_5px_15px_-6px_rgba(41,40,108,0.16)] @min-[20rem]:px-5">
          <div className="mb-5 flex items-center justify-between gap-3 border-b-2 border-foreground pb-3.5">
            <span className="text-xl font-bold tracking-[0.18em]">
              {quoteLabels.heading}
            </span>
            {images.logo ? (
              <Image
                src={images.logo}
                unoptimized
                width={110}
                height={36}
                className="h-9 max-w-[48%] object-contain object-right"
                alt="회사 로고"
              />
            ) : (
              <div aria-hidden className="grid justify-items-end gap-1.5">
                <span className="h-1 w-12 rounded-full bg-border" />
                <span className="h-1 w-20 rounded-full bg-border" />
              </div>
            )}
          </div>
          <h3 className="mb-3 text-sm font-bold text-accent-foreground">
            {quoteLabels.supplierHeading}
          </h3>
          <div className={images.seal ? "relative min-h-14" : undefined}>
            {images.seal && (
              <Image
                unoptimized
                src={images.seal}
                alt="회사 도장"
                width={54}
                height={54}
                className="absolute top-0 right-0 size-[54px] object-contain"
              />
            )}
            {filled.length ? (
              <dl className="space-y-2.5 text-[13px] leading-5">
                {filled.map((name, index) => (
                  <div
                    key={name}
                    className={`grid grid-cols-[5.875rem_minmax(0,1fr)] gap-2 ${images.seal && index < 2 ? "pr-16" : ""}`}
                  >
                    <dt className="break-keep text-muted-foreground">
                      {quoteLabels.supplier[name]}
                    </dt>
                    <dd
                      className={
                        name === "companyName"
                          ? "font-bold wrap-anywhere"
                          : "font-medium wrap-anywhere tabular-nums"
                      }
                    >
                      {values[name]}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p
                className={`py-8 text-center text-sm leading-6 break-keep text-muted-foreground ${images.seal ? "pr-16" : ""}`}
              >
                {images.seal
                  ? "공급자 정보를 입력해 주세요."
                  : "정보를 입력하면 여기에 표시됩니다."}
              </p>
            )}
          </div>
          <div aria-hidden className="mt-5 space-y-2.5 border-t pt-4">
            <div className="h-1.5 w-3/4 rounded-full bg-muted" />
            <div className="h-1.5 w-2/5 rounded-full bg-muted" />
          </div>
        </div>
      </div>
      <p className="text-sm leading-6 break-keep text-muted-foreground">
        비워 둔 항목은 견적서에 표시되지 않습니다.
      </p>
    </aside>
  )
}
