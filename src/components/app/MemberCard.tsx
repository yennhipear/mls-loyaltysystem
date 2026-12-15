import { tierCardClass, TierBadge } from "@/components/loyalty/TierBadge";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { effectiveCycleEnd, tierLabel, tierProgress } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Customer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

/** Rank progress for the current cycle: both conditions, what is missing, and when the cycle ends. */
export function TierProgressCard({ customer }: { customer: Customer }) {
  const { state } = useLoyalty();
  const now = useNow();
  const prog = tierProgress(customer, state.settings.tierRules);
  const end = effectiveCycleEnd(customer, now);
  const target = prog.next ?? prog.current;
  const need = prog.up ?? prog.keep;
  const missing = (n: { ordersRemaining: number; spendRemaining: number }) =>
    [n.ordersRemaining > 0 ? `${n.ordersRemaining} đơn hợp lệ` : "", n.spendRemaining > 0 ? `chi tiêu ${formatVND(n.spendRemaining)}` : ""].filter(Boolean).join(" và ");

  return (
    <section aria-label="Tiến trình hạng" className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-bold">{prog.next ? `Tiến trình lên hạng ${tierLabel(prog.next.id)}` : `Tiến trình giữ hạng ${tierLabel(prog.current.id)}`}</h3>
          <p className="text-xs text-muted-foreground">Kỳ này kết thúc ngày {formatDate(end.toISOString())}</p>
        </div>
        <TierBadge tier={customer.tier} />
      </div>
      {need && (
        <div className="space-y-2">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted-foreground">Số đơn hợp lệ</span>
              <span className="font-medium tabular">
                {customer.cycleOrders}/{target.orders}
              </span>
            </div>
            <Progress value={need.ordersPercent} className="h-2" aria-label="Số đơn hợp lệ" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted-foreground">Chi tiêu trong kỳ</span>
              <span className="font-medium tabular">
                {formatVND(customer.cycleSpend)}/{formatVND(target.spend)}
              </span>
            </div>
            <Progress value={need.spendPercent} className="h-2" aria-label="Chi tiêu trong kỳ" />
          </div>
        </div>
      )}
      <div className="space-y-1 text-xs">
        {prog.up && <p>{missing(prog.up) ? `Còn thiếu ${missing(prog.up)} để lên hạng ${tierLabel(prog.next!.id)} (cần đạt cả hai).` : ""}</p>}
        {prog.keep &&
          (prog.keep.met ? (
            <p className="text-success">Bạn đã đủ điều kiện giữ hạng {tierLabel(customer.tier)} cho kỳ sau.</p>
          ) : (
            <p className="text-muted-foreground">
              Để giữ hạng {tierLabel(customer.tier)} sau ngày {formatDate(end.toISOString())}, bạn cần thêm {missing(prog.keep)}.
            </p>
          ))}
        {customer.skipCloseCycleId && <p className="text-muted-foreground">Bạn mới tham gia nên kỳ đầu tiên được kéo dài đến hết kỳ kế tiếp.</p>}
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
