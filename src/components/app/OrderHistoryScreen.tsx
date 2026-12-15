import { useState } from "react";
import { ReceiptText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { orderHistory } from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";

const PAGE = 10;

/** Order history of the signed-in customer — opened from "Chi tiết" on the home rank card. */
export function OrderHistoryScreen() {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const [openId, setOpenId] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const orders = orderHistory(state, customer.id);

  return (
    <div className="space-y-3 p-4">
      <p className="text-xs text-muted-foreground">
        Kỳ này: <b className="text-foreground">{customer.cycleOrders} đơn hợp lệ</b> · chi tiêu <b className="text-foreground">{formatVND(customer.cycleSpend)}</b>. Đơn từ {formatVND(state.settings.minOrderValue)} mới được tính là đơn hợp lệ.
      </p>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card shadow-soft">
        {orders.length === 0 && (
          <li className="flex flex-col items-center gap-2 p-6 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-secondary text-secondary-foreground">
              <ReceiptText className="size-6" />
            </span>
            <p className="text-sm text-muted-foreground">Bạn chưa có đơn hàng nào.</p>
          </li>
        )}
        {orders.slice(0, shown).map((inv) => {
          const refunded = inv.returns.reduce((s, r) => s + r.refund, 0);
          const earn = state.transactions.find((t) => t.type === "earn" && t.invoiceId === inv.id);
          return (
            <li key={inv.id}>
              <button type="button" onClick={() => setOpenId(openId === inv.id ? null : inv.id)} className="flex w-full items-center gap-3 p-3 text-left">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">Hoá đơn #{inv.id}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(inv.createdAt)} · {inv.lines.reduce((s, l) => s + l.qty, 0)} sản phẩm{refunded > 0 ? " · có trả hàng" : ""}
                  </p>
                </div>
                <span className="font-display text-sm font-bold tabular">{formatVND(inv.paid)}</span>
              </button>
              {openId === inv.id && (
                <div className="mx-3 mb-3 space-y-2 rounded-xl bg-muted p-3 text-xs">
                  <ul className="space-y-1">
                    {inv.lines.map((l) => (
                      <li key={l.productId} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">
                          {l.name} × {l.qty}
                          {l.returnedQty ? ` (đã trả ${l.returnedQty})` : ""}
                        </span>
                        <span className="shrink-0 tabular">{formatVND(l.price * l.qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="space-y-1 border-t border-border pt-2">
                    {inv.discount > 0 && <Detail label="Giảm giá coupon" value={`−${formatVND(inv.discount)}`} />}
                    <Detail label="Đã thanh toán" value={formatVND(inv.paid)} />
                    {refunded > 0 && <Detail label="Đã hoàn do trả hàng" value={`−${formatVND(refunded)}`} />}
                    <Detail label="Điểm đã tích" value={earn ? `+${formatPoints(earn.points)}` : "Đang chờ đồng bộ"} />
                  </dl>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {orders.length > shown && (
        <Button variant="outline" size="sm" className="w-full" onClick={() => setShown(shown + PAGE)}>
          Xem thêm đơn hàng cũ hơn ({orders.length - shown})
        </Button>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular">{value}</dd>
    </div>
  );
}
