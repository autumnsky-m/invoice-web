import {
  DollarSign,
  type LucideIcon,
  Percent,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatCurrency, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

type Stat = {
  label: string
  value: string
  /** 전월 대비 변화율(%) */
  change: number
  icon: LucideIcon
}

type StatsCardsProps = {
  stats: {
    revenue: { value: number; change: number }
    customers: { value: number; change: number }
    orders: { value: number; change: number }
    conversion: { value: number; change: number }
  }
}

/** 핵심 지표 카드 4개 (매출 · 고객 · 주문 · 전환율) */
export function StatsCards({ stats }: StatsCardsProps) {
  const items: Stat[] = [
    {
      label: "총 매출",
      value: formatCurrency(stats.revenue.value),
      change: stats.revenue.change,
      icon: DollarSign,
    },
    {
      label: "고객 수",
      value: formatNumber(stats.customers.value),
      change: stats.customers.change,
      icon: Users,
    },
    {
      label: "주문 수",
      value: formatNumber(stats.orders.value),
      change: stats.orders.change,
      icon: ShoppingCart,
    },
    {
      label: "전환율",
      value: `${stats.conversion.value}%`,
      change: stats.conversion.change,
      icon: Percent,
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ label, value, change, icon: Icon }) => {
        const isUp = change >= 0
        const TrendIcon = isUp ? TrendingUp : TrendingDown

        return (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
              <CardAction>
                <Icon className="size-4 text-muted-foreground" />
              </CardAction>
            </CardHeader>
            <CardContent>
              <p
                className={cn(
                  "flex items-center gap-1 text-xs",
                  isUp
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-destructive"
                )}
              >
                <TrendIcon className="size-3.5" />
                {isUp ? "+" : ""}
                {change}% 전월 대비
              </p>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
