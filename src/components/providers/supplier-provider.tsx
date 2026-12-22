"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

import type { Supplier } from "@/lib/validations/quote"

type SupplierState = {
  supplier: Supplier | null
  setSupplier: (value: Supplier) => void
}

const SupplierContext = createContext<SupplierState | null>(null)

/** 운영자 레이아웃이 유지되는 동안에만 공급자 정보 변경을 공유합니다. */
export function SupplierProvider({ children }: { children: ReactNode }) {
  const [supplier, setSupplier] = useState<Supplier | null>(null)

  return (
    <SupplierContext value={{ supplier, setSupplier }}>
      {children}
    </SupplierContext>
  )
}

export function useSupplier(defaultSupplier: Supplier) {
  const context = useContext(SupplierContext)
  if (!context) {
    throw new Error("useSupplier는 SupplierProvider 안에서 사용해야 합니다.")
  }
  return {
    supplier: context.supplier ?? defaultSupplier,
    setSupplier: context.setSupplier,
  }
}
