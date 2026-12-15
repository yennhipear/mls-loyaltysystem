import { Check, ChevronRight, Crown } from "lucide-react";

import { tierCardClass, TierBadge } from "@/components/loyalty/TierBadge";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { effectiveCycleEnd, tierName, tierProgress } from "@/lib/loyalty/engine";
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

      <div className="relative space-y-3 p-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] opacity-70">{keeping ? "Duy trì thứ hạng" : "Lên hạng"}</p>
            <h3 className="mt-0.5 flex items-center gap-1.5 font-display text-xl font-extrabold leading-tight">
              {customer.tier === "vip" && <Crown className="size-5 shrink-0" />}
              <span className="truncate">Hạng {tierName(keeping ? customer.tier : prog.next!.id)}</span>
            </h3>
          </div>
          <div className="grid size-10 shrink-0 place-items-center rounded-full border border-current/35 bg-background/10 font-display text-sm font-bold" title={customer.name}>{initials}</div>
        </div>

        {/* white tracking panel: the numbers stay readable on any tier colour */}
        <div className="rounded-2xl bg-card px-4 py-3 text-foreground shadow-soft ring-1 ring-foreground/10">
          {bars.length > 0 && (
            <div className="space-y-2.5">
              {bars.map((b) => (
                <div key={b.label}>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="whitespace-nowrap text-xs text-muted-foreground">{b.label}</span>
                    <span className="tabular whitespace-nowrap text-[11px] text-muted-foreground">
                      <span className="font-display text-[13px] font-bold text-foreground">{b.value}</span> / {b.goal}
                      {b.done && <Check className="ml-0.5 inline size-3 align-[-1px] text-primary" aria-label="Đã đạt" />}
                    </span>
                  </div>
                  <div role="progressbar" aria-label={b.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(b.percent)} className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${b.percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3", bars.length > 0 && "mt-3 border-t border-border pt-2.5")}>
            <p className="text-[11px] leading-snug text-muted-foreground">
              Thứ hạng sẽ được cập nhật lại sau ngày <span className="font-semibold text-foreground">{formatDate(end.toISOString())}</span>
            </p>
            {onDetails && (
              <button type="button" onClick={onDetails} className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-primary/10 py-1 pl-3 pr-2 text-xs font-semibold text-primary transition hover:bg-primary/20">
                Chi tiết <ChevronRight className="size-3.5" />
              </button>
            )}
          </div>
        </div>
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
