import { Ticket } from "lucide-react";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { formatDate, formatPoints } from "@/lib/format";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

export function AccountScreen() {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const vouchers = state.customerVouchers
    .filter((v) => v.customerId === customer.id)
    .sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt));
  const now = Date.now();

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="grid size-12 place-items-center rounded-full bg-brand font-display text-lg font-bold text-primary-foreground">
          {customer.name.trim().slice(-1) && customer.name.split(" ").at(-1)?.[0]}
        </div>
        <div className="flex-1">
          <p className="font-semibold">{customer.name}</p>
          <p className="text-xs text-muted-foreground">
            {customer.phone} · {customer.memberCode}
          </p>
          <TierBadge tier={customer.tier} className="mt-1" />
        </div>
      </div>

      <div>
        <h3 className="mb-2 flex items-center gap-1.5 font-display text-base font-bold">
          <Ticket className="size-4" /> Voucher của tôi
        </h3>
        {vouchers.length === 0 && <p className="rounded-2xl bg-muted p-4 text-center text-sm text-muted-foreground">Chưa có voucher nào</p>}
        <div className="space-y-2">
          {vouchers.map((v) => {
            const expired = new Date(v.expiresAt).getTime() < now;
            return (
              <div
                key={v.id}
                className={cn("relative flex overflow-hidden rounded-2xl border border-border bg-card shadow-soft", expired && "opacity-50")}
              >
                <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-border bg-secondary p-2 text-center">
                  <span className="font-display text-sm font-bold tabular">{formatPoints(v.cost)}</span>
                  <span className="text-[10px] text-muted-foreground">điểm</span>
                </div>
                <div className="flex-1 p-3">
                  <p className="text-sm font-semibold">{v.name}</p>
                  <p className="font-mono text-xs tracking-wider text-primary">{v.code}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {expired ? "Đã hết hạn" : `HSD: ${formatDate(v.expiresAt)}`} · đổi ngày {formatDate(v.redeemedAt)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
