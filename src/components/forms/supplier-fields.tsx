import { Controller, type Control } from "react-hook-form"

import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { quoteLabels } from "@/lib/quote/labels"
import { cn } from "@/lib/utils"
import type { Supplier } from "@/lib/validations/quote"

export const companyFields = [
  "companyName",
  "representative",
  "businessNumber",
  "address",
  "businessType",
  "businessItem",
] as const
export const contactFields = ["phone", "fax"] as const
export const supplierFields = [...companyFields, ...contactFields] as const

export function SupplierFields({
  control,
  names = supplierFields,
}: {
  control: Control<Supplier>
  names?: readonly (keyof Supplier)[]
}) {
  return (
    <div className="grid min-w-0 gap-x-4 gap-y-3 @sm:grid-cols-2">
      {names.map((name) => {
        const id = `supplier-${name}`
        const phone = name === "phone" || name === "fax"
        const number = phone || name === "businessNumber"
        return (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className={cn(
                  "min-w-0 gap-1.5",
                  (name === "businessNumber" || name === "address") &&
                    "col-span-full"
                )}
              >
                <div className="flex items-baseline gap-2">
                  <FieldLabel htmlFor={id} className="tracking-tight">
                    {quoteLabels.supplier[name]}
                  </FieldLabel>
                  {name === "companyName" && (
                    <span
                      id={id + "-note"}
                      className="text-xs font-medium text-accent-foreground"
                    >
                      발행 시 필수
                    </span>
                  )}
                </div>
                <Input
                  {...field}
                  id={id}
                  type={phone ? "tel" : "text"}
                  inputMode={number ? "tel" : undefined}
                  placeholder={number ? "숫자와 하이픈(-)" : undefined}
                  aria-invalid={fieldState.invalid}
                  aria-describedby={
                    fieldState.invalid
                      ? id + "-error"
                      : name === "companyName"
                        ? id + "-note"
                        : undefined
                  }
                  className="enabled:hover:border-ring"
                />
                {fieldState.invalid && (
                  <FieldError id={id + "-error"} errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        )
      })}
    </div>
  )
}
