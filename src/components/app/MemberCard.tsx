import { tierCardClass, TierBadge } from "@/components/loyalty/TierBadge";
import { Progress } from "@/components/ui/progress";
import { formatPoints } from "@/lib/format";
import { tierProgress } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { Customer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

export function MemberCard({ customer, compact }: { customer: Customer; compact?: boolean }) {
  const { state } = useLoyalty();
  const prog = tierProgress(customer.tier, customer.earned12m, state.settings.tierThresholds);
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
      {!compact && (
        <div className="relative mt-4">
          <Progress value={prog.percent} className="h-2 bg-background/30 [&>div]:bg-background" />
          <p className="mt-1.5 text-xs opacity-85">
            {prog.next
              ? `Còn ${formatPoints(prog.remaining)} điểm để lên hạng ${prog.next.name}`
              : "Bạn đang ở hạng cao nhất"}
            <span className="opacity-70"> · tích luỹ 12 tháng: {formatPoints(customer.earned12m)}</span>
          </p>
        </div>
      )}
    </div>
  );
}
