import { BarChart3 } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatVND } from "@/lib/format";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import { summarizeDailySales } from "@/lib/pos/catalog";

/** Today's till summary for the cashier, read straight from the day's invoices and returns. */
export function SalesSummaryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useLoyalty();
  const now = useNow();
  const summary = summarizeDailySales(state.invoices, now);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="size-5 text-primary" /> Doanh số hôm nay
          </DialogTitle>
          <DialogDescription>Quầy 02 · Chi nhánh Quận 1 · {formatDate(now.toISOString())}</DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl bg-brand p-5 text-primary-foreground">
          <p className="text-sm opacity-80">Doanh thu thuần</p>
          <p className="font-display text-4xl font-extrabold tabular">{formatVND(summary.netRevenue)}</p>
          <p className="mt-1 text-xs opacity-80">
            Đã thu {formatVND(summary.revenue)}
            {summary.refundTotal > 0 ? ` · hoàn trả ${formatVND(summary.refundTotal)}` : ""}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-2">
          <Stat label="Số hoá đơn" value={String(summary.invoiceCount)} hint={`${summary.memberInvoices} thành viên · ${summary.guestInvoices} khách lẻ`} />
          <Stat label="Sản phẩm đã bán" value={String(summary.unitsSold)} />
          <Stat label="Trung bình / hoá đơn" value={formatVND(summary.averageInvoice)} />
          <Stat label="Giảm giá coupon" value={formatVND(summary.couponDiscount)} />
          <Stat label="Lượt trả hàng" value={String(summary.returnCount)} />
          <Stat label="Tiền hoàn trả" value={formatVND(summary.refundTotal)} />
        </dl>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bán chạy hôm nay</p>
          {summary.topProducts.length === 0 ? (
            <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Hôm nay chưa có hoá đơn nào.</p>
          ) : (
            <ol className="space-y-1.5">
              {summary.topProducts.map((row, index) => (
                <li key={row.productId} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-sm">
                  <span className="grid size-6 place-items-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span>
                  <span className="truncate">{row.name}</span>
                  <span className="tabular text-muted-foreground">
                    {row.qty} sp · {formatVND(row.amount)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-lg font-bold tabular">{value}</dd>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
