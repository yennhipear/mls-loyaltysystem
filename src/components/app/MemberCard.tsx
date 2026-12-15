import { Check, ChevronRight, Crown } from "lucide-react";

import { tierCardClass, TierBadge } from "@/components/loyalty/TierBadge";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { effectiveCycleEnd, tierLabel, tierName, tierProgress } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Customer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

/**
 * Home card: progress towards KEEPING the current rank for the next cycle (not towards the next rank).
 * A Thành viên has nothing to keep, so the card shows the way to the first rank instead.
 */
export function TierProgressCard({ customer, onDetails }: { customer: Customer; onDetails?: () => void }) {
  const { state } = useLoyalty();
  const now = useNow();
  const prog = tierProgress(customer, state.settings.tierRules);
  const end = effectiveCycleEnd(customer, now);
  const keeping = prog.keep !== null;
  const target = keeping ? prog.current : prog.next;
  const need = prog.keep ?? prog.up;
  const missing = (n: { ordersRemaining: number; spendRemaining: number }) =>
    [n.ordersRemaining > 0 ? `${n.ordersRemaining} đơn hợp lệ` : "", n.spendRemaining > 0 ? `chi tiêu ${formatVND(n.spendRemaining)}` : ""].filter(Boolean).join(" và ");

  const initials = customer.name
    .split(" ")
    .slice(-2)
    .map((w) => w[0])
    .join("");
  const bars = need && target ? [
    { label: "Số đơn hợp lệ", value: String(customer.cycleOrders), goal: String(target.orders), percent: need.ordersPercent, done: need.ordersRemaining === 0 },
    { label: "Chi tiêu trong kỳ", value: formatVND(customer.cycleSpend), goal: formatVND(target.spend), percent: need.spendPercent, done: need.spendRemaining === 0 },
  ] : [];

  return (
    <section aria-label="Tiến trình hạng" className={cn("relative overflow-hidden rounded-3xl shadow-elevated", tierCardClass[customer.tier])}>
      {/* soft light and hairline frame, like an embossed membership card */}
      <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-background/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-10 size-56 rounded-full bg-background/10 blur-2xl" />
      <div className="pointer-events-none absolute inset-1.5 rounded-[1.25rem] border border-current/20" />

      <div className="relative space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] opacity-70">{keeping ? "Duy trì thứ hạng" : "Lên hạng"}</p>
            <h3 className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold leading-tight">
              {customer.tier === "vip" && <Crown className="size-5 shrink-0" />}
              <span className="truncate">Hạng {tierName(keeping ? customer.tier : prog.next!.id)}</span>
            </h3>
            <p className="mt-0.5 truncate text-xs opacity-75">{customer.name}</p>
          </div>
          <div className="grid size-11 shrink-0 place-items-center rounded-full border border-current/35 bg-background/10 font-display text-sm font-bold">{initials}</div>
        </div>

        {/* white tracking panel: the numbers stay readable on any tier colour */}
        <div className="rounded-2xl bg-card p-4 text-foreground shadow-soft ring-1 ring-foreground/10">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            Kỳ này đến {formatDate(end.toISOString())}
            <span className="h-px flex-1 bg-border" />
          </div>

          {bars.length > 0 && (
            <div className="mt-3 space-y-3">
              {bars.map((b) => (
                <div key={b.label}>
                  <div className="mb-1.5 flex items-end justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">{b.label}</span>
                    <span className="tabular text-right leading-tight">
                      <span className="block font-display text-sm font-bold text-foreground">
                        {b.value}
                        {b.done && <Check className="ml-1 inline size-3.5 align-[-1px] text-primary" aria-label="Đã đạt" />}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">mục tiêu {b.goal}</span>
                    </span>
                  </div>
                  <div role="progressbar" aria-label={b.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(b.percent)} className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${b.percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-1 text-xs leading-relaxed text-foreground">
            {prog.keep ? (
              prog.keep.met ? (
                <p className="font-medium">Bạn đã đủ điều kiện duy trì hạng {tierLabel(customer.tier)} cho kỳ sau.</p>
              ) : (
                <p>
                  Cần thêm <b className="text-primary">{missing(prog.keep)}</b> để duy trì hạng {tierLabel(customer.tier)} sau ngày {formatDate(end.toISOString())}.
                </p>
              )
            ) : (
              prog.up && (
                <p>
                  Còn thiếu <b className="text-primary">{missing(prog.up)}</b> để lên hạng {tierLabel(prog.next!.id)} (cần đạt cả hai).
                </p>
              )
            )}
            {customer.skipCloseCycleId && <p className="text-muted-foreground">Bạn mới tham gia nên kỳ đầu tiên được kéo dài đến hết kỳ kế tiếp.</p>}
          </div>
        </div>

        {onDetails && (
          <div className="flex justify-end border-t border-current/20 pt-3">
            <button type="button" onClick={onDetails} className="inline-flex items-center gap-0.5 rounded-full text-xs font-semibold tracking-wide underline-offset-4 hover:underline">
              Chi tiết <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export function MemberCard({ customer }: { customer: Customer; compact?: boolean }) {
  const initials = customer.name
    .split(" ")
    .slice(-2)
    .map((w) => w[0])
    .join("");
  return (
    <div className={cn("relative overflow-hidden rounded-3xl p-5 shadow-elevated", tierCardClass[customer.tier])}>
      <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-background/10" />
      <div className="pointer-events-none absolute -bottom-16 -left-6 size-40 rounded-full bg-background/10" />
      <div className="relative flex items-start justify-between">
        <TierBadge tier={customer.tier} className="bg-background/85 text-foreground" />
        <div className="grid size-10 place-items-center rounded-full border border-current/30 text-sm font-bold">{initials}</div>
      </div>
      <div className="relative mt-4 text-center">
        <p className="text-xs uppercase tracking-[0.2em] opacity-75">Điểm khả dụng</p>
        <p key={customer.balance} className="animate-pop font-display text-5xl font-extrabold tabular">
          {formatPoints(customer.balance)}
        </p>
        <p className="text-sm opacity-80">điểm</p>
      </div>
    </div>
  );
}
