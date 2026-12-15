import { useState } from "react";
import { ArrowRight, Sprout } from "lucide-react";

import { MemberCard } from "@/components/app/MemberCard";
import { Button } from "@/components/ui/button";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { bucketLabel, customerBuckets, daysUntilVN, orderHistory, pointHistory, type HistoryFilter } from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty, useNow } from "@/lib/loyalty/store";
import type { PointTxType } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const TX_ICON: Record<PointTxType, string> = { earn: "MH", redeem: "QT", reversal: "TH", expire: "HH" };
const TX_LABEL: Record<PointTxType, string> = { earn: "Tích điểm", redeem: "Đổi quà", reversal: "Trả hàng", expire: "Hết hạn" };
const PAGE = 10;

/** Points wallet, point history and order history of the signed-in customer. */
export function RewardsScreen({ onRedeem, initialView = "points" }: { onRedeem: () => void; initialView?: "points" | "orders" }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const now = useNow();
  const [view, setView] = useState<"points" | "orders">(initialView);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const all = pointHistory(state, customer.id);
  const filtered = pointHistory(state, customer.id, filter);
  const txs = filtered.slice(0, shown);
  const orders = orderHistory(state, customer.id);
  const pending = state.queue.filter((q) => q.customerId === customer.id && q.kind !== "return");
  const buckets = customerBuckets(state, customer.id).filter((b) => !b.sweptAt && b.remaining > 0);

  return (
    <div className="space-y-4 p-4">
      <MemberCard customer={customer} />
      <Button variant="brand" size="xl" className="w-full" onClick={onRedeem}>
        Xem ưu đãi <ArrowRight />
      </Button>

      {pending.length > 0 && (
        <div className="rounded-2xl border border-dashed border-warning bg-warning/15 p-3 text-xs text-warning-foreground">
          {pending.length} hoá đơn đang chờ đồng bộ điểm — điểm sẽ được cộng bù khi hệ thống ổn định.
        </div>
      )}

      {buckets.length > 0 && (
        <section aria-label="Hạn dùng điểm" className="rounded-2xl border border-border bg-card p-3 shadow-soft">
          <h3 className="font-display text-sm font-bold">Hạn dùng điểm</h3>
          <p className="text-xs text-muted-foreground">Điểm tích trong một tháng hết hạn cùng lúc; khi đổi quà, điểm sắp hết hạn được dùng trước.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {buckets.map((b) => {
              const days = daysUntilVN(now, new Date(b.expiresAt));
              return (
                <li key={b.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {bucketLabel(b)} <span className="text-xs text-muted-foreground">· hết hạn {formatDate(b.expiresAt)}</span>
                  </span>
                  <span className={cn("shrink-0 font-medium tabular", days <= 30 && "text-accent-foreground")}>
                    {formatPoints(b.remaining)}
                    {days <= 30 ? ` · còn ${Math.max(0, days)} ngày` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div role="tablist" aria-label="Loại lịch sử" className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 text-xs">
        {(
          [
            ["points", "Lịch sử điểm"],
            ["orders", "Lịch sử đơn hàng"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={view === k}
            onClick={() => {
              setView(k);
              setShown(PAGE);
              setOpenId(null);
            }}
            className={cn("rounded-full py-1.5", view === k ? "bg-card font-semibold shadow-soft" : "text-muted-foreground")}
          >
            {l}
          </button>
        ))}
      </div>

      {view === "points" ? (
        <div>
          <div className="mb-2 flex flex-wrap gap-1 rounded-full bg-muted p-0.5 text-xs">
            {(
              [
                ["all", "Tất cả"],
                ["earn", "Tích điểm"],
                ["deduct", "Trừ điểm"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => {
                  setFilter(k);
                  setShown(PAGE);
                }}
                aria-pressed={filter === k}
                className={cn("flex-1 rounded-full px-2.5 py-1", filter === k ? "bg-card font-semibold shadow-soft" : "text-muted-foreground")}
              >
                {l}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {all.length === 0 && (
              <li className="flex flex-col items-center gap-2 p-6 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-secondary text-secondary-foreground">
                  <Sprout className="size-6" />
                </span>
                <p className="font-display font-bold">Bạn chưa có giao dịch nào</p>
                <p className="text-xs text-muted-foreground">Đọc số điện thoại hoặc đưa mã QR thành viên cho thu ngân khi mua hàng — cứ {formatVND(state.settings.earnRate)} được 1 điểm.</p>
                <Button variant="outline" size="sm" onClick={onRedeem}>
                  Khám phá ưu đãi
                </Button>
              </li>
            )}
            {all.length > 0 && txs.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">Không có giao dịch thuộc loại này</li>}
            {txs.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => setOpenId(openId === t.id ? null : t.id)} className="flex w-full items-center gap-3 p-3 text-left">
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-[10px] font-bold", t.points > 0 ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground")}>{TX_ICON[t.type]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(t.createdAt)} · {TX_LABEL[t.type]}
                      {t.delayed ? " · cộng bù" : ""}
                    </p>
                  </div>
                  <span className={cn("font-display text-sm font-bold tabular", t.points > 0 ? "text-success" : "text-destructive")}>
                    {t.points > 0 ? "+" : ""}
                    {formatPoints(t.points)}
                  </span>
                </button>
                {openId === t.id && (
                  <dl className="mx-3 mb-3 space-y-1 rounded-xl bg-muted p-3 text-xs">
                    {t.invoiceId && <Detail label="Hoá đơn" value={`#${t.invoiceId}`} />}
                    {t.amount != null && <Detail label={t.type === "reversal" ? "Tiền hoàn" : "Tiền thanh toán tính điểm"} value={formatVND(t.amount)} />}
                    {t.discount ? <Detail label="Giảm giá coupon" value={formatVND(t.discount)} /> : null}
                    {t.rate && <Detail label="Tỷ lệ áp dụng" value={`${formatVND(t.rate)} = 1 điểm`} />}
                    {t.type === "earn" && <Detail label="Tính là đơn hợp lệ" value={t.countedOrder ? "Có" : "Không"} />}
                    <Detail label="Thời gian" value={new Date(t.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} />
                  </dl>
                )}
              </li>
            ))}
          </ul>
          {filtered.length > shown && (
            <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => setShown(shown + PAGE)}>
              Xem thêm giao dịch cũ hơn ({filtered.length - shown})
            </Button>
          )}
        </div>
      ) : (
        <div>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {orders.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">Bạn chưa có đơn hàng nào.</li>}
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
            <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => setShown(shown + PAGE)}>
              Xem thêm đơn hàng cũ hơn ({orders.length - shown})
            </Button>
          )}
        </div>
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
