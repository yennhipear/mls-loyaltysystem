import { useState } from "react";
import { ArrowRight } from "lucide-react";

import { MemberCard } from "@/components/app/MemberCard";
import { Button } from "@/components/ui/button";
import { formatDate, formatPoints } from "@/lib/format";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";
import type { PointTxType } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const TX_ICON: Record<PointTxType, string> = { earn: "MH", redeem: "QT", bonus: "VIP", reversal: "TH" };
type Filter = "all" | "plus" | "minus";

/** Wireframe 9.1 — Điểm thưởng của tôi (FR-03, UC-04) */
export function RewardsScreen({ onRedeem }: { onRedeem: () => void }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const [filter, setFilter] = useState<Filter>("all");
  const txs = state.transactions
    .filter((t) => t.customerId === customer.id)
    .filter((t) => (filter === "all" ? true : filter === "plus" ? t.points > 0 : t.points < 0))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20);
  const pending = state.queue.filter((q) => q.customerId === customer.id);

  return (
    <div className="space-y-4 p-4">
      <MemberCard customer={customer} />
      <Button variant="brand" size="xl" className="w-full" onClick={onRedeem}>
        Đổi điểm ngay <ArrowRight />
      </Button>

      {pending.length > 0 && (
        <div className="rounded-2xl border border-dashed border-warning bg-warning/15 p-3 text-xs text-warning-foreground">
          {pending.length} hoá đơn đang chờ đồng bộ điểm — điểm sẽ được cộng bù khi hệ thống ổn định.
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-display text-base font-bold">Lịch sử giao dịch</h3>
          <div className="flex gap-1 rounded-full bg-muted p-0.5 text-xs">
            {(
              [
                ["all", "Tất cả"],
                ["plus", "Tích"],
                ["minus", "Dùng"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={cn("rounded-full px-2.5 py-1", filter === k ? "bg-card font-semibold shadow-soft" : "text-muted-foreground")}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {txs.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">Chưa có giao dịch</li>}
          {txs.map((t) => (
            <li key={t.id} className="flex items-center gap-3 p-3">
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full text-[10px] font-bold",
                  t.points > 0 ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {TX_ICON[t.type]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.title}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(t.createdAt)}
                  {t.multiplier && t.multiplier > 1 ? " · x2 VIP" : ""}
                  {t.delayed ? " · cộng bù" : ""}
                </p>
              </div>
              <span className={cn("font-display text-sm font-bold tabular", t.points > 0 ? "text-success" : "text-destructive")}>
                {t.points > 0 ? "+" : ""}
                {formatPoints(t.points)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
