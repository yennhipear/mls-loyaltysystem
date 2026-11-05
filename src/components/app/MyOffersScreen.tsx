import { useState } from "react";
import { CheckCircle2, Gift, Ticket } from "lucide-react";

import { FauxQr, PhoneSheet } from "@/components/app/PhoneSheet";
import { formatDate, formatPoints } from "@/lib/format";
import { formatDiscount, isOfferUsable } from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";
import type { CustomerOffer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type Tab = "unused" | "expired";

/** "Ưu đãi của tôi" — vouchers redeemed + coupons saved (UC-02 postconditions, BR-29 snapshot) */
export function MyOffersScreen({ onBrowse }: { onBrowse: () => void }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const [tab, setTab] = useState<Tab>("unused");
  const [openId, setOpenId] = useState<string | null>(null);
  // Read live so the sheet flips to "Đã dùng" the moment the cashier scans it (UC-10 step 8)
  const open = openId ? (state.customerOffers.find((o) => o.id === openId) ?? null) : null;
  const now = Date.now();

  const mine = state.customerOffers
    .filter((o) => o.customerId === customer.id)
    .sort((a, b) => b.claimedAt.localeCompare(a.claimedAt));
  const isExpired = (o: CustomerOffer) => new Date(o.expiresAt).getTime() < now;
  const list = mine.filter((o) => (tab === "unused" ? o.status === "unused" && !isExpired(o) : isExpired(o) || o.status === "used"));

  return (
    <div className="space-y-3 p-4">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 text-xs">
        {(
          [
            ["unused", "Chưa dùng"],
            ["expired", "Đã dùng / hết hạn"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn("rounded-full py-1.5", tab === k ? "bg-card font-semibold shadow-soft" : "text-muted-foreground")}
          >
            {l}
          </button>
        ))}
      </div>

      {list.length === 0 && (
        <div className="rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">
          <p>{tab === "unused" ? "Bạn chưa có ưu đãi nào." : "Chưa có ưu đãi đã dùng hoặc hết hạn."}</p>
          {tab === "unused" && (
            <button onClick={onBrowse} className="mt-2 font-semibold text-primary underline-offset-4 hover:underline">
              Khám phá Ưu đãi
            </button>
          )}
        </div>
      )}

      <div className="space-y-2">
        {list.map((o) => (
          <button
            key={o.id}
            onClick={() => setOpenId(o.id)}
            className={cn("flex w-full overflow-hidden rounded-2xl border border-border bg-card text-left shadow-soft transition hover:border-primary/50", tab === "expired" && "opacity-60")}
          >
            <div className={cn("flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 border-r-2 border-dashed border-border p-2 text-center", o.kind === "voucher" ? "bg-accent/30" : "bg-secondary")}>
              <span className="text-2xl">{o.emoji}</span>
              <span className="text-[10px] font-semibold text-muted-foreground">{o.kind === "voucher" ? `${formatPoints(o.cost)} điểm` : "Miễn phí"}</span>
            </div>
            <div className="min-w-0 flex-1 p-3">
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {o.kind === "voucher" ? <Gift className="size-3" /> : <Ticket className="size-3" />}
                {o.kind === "voucher" ? "Quà tặng" : "Giảm giá"}
                <span className={cn("ml-auto rounded-full px-1.5 py-0.5 normal-case tracking-normal", tab === "unused" ? "bg-success/15 text-success" : "bg-muted")}>
                  {o.status === "used" ? "Đã dùng" : isExpired(o) ? "Hết hạn" : "Chưa dùng"}
                </span>
              </p>
              <p className="truncate text-sm font-semibold">{o.name}</p>
              <p className="truncate text-xs text-muted-foreground">{o.kind === "voucher" ? o.giftProduct : o.discount && formatDiscount(o.discount)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">HSD: {formatDate(o.expiresAt)}</p>
            </div>
          </button>
        ))}
      </div>

      <PhoneSheet open={!!open} onClose={() => setOpenId(null)}>
        {open && (
          <div className="space-y-3 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{open.kind === "voucher" ? "Voucher quà tặng" : "Coupon giảm giá"}</p>
            <h3 className="font-display text-xl font-bold">{open.name}</h3>
            <p className="text-sm text-muted-foreground">{open.kind === "voucher" ? `Nhận: ${open.giftProduct}` : open.discount && formatDiscount(open.discount)}</p>
            {isOfferUsable(open, new Date(now)) ? (
              <>
                <div className="mx-auto w-fit rounded-2xl border border-border bg-background p-3">
                  <FauxQr value={open.code} className="size-40" />
                </div>
                <p className="font-mono text-lg font-bold tracking-widest">{open.code}</p>
                <p className="text-xs text-muted-foreground">
                  Đưa mã này cho nhân viên quét khi thanh toán · HSD {formatDate(open.expiresAt)} · nhận ngày {formatDate(open.claimedAt)}
                </p>
              </>
            ) : (
              // FR-21 — used or expired offers do not show a QR
              <div className="rounded-2xl bg-muted p-5 text-sm">
                {open.status === "used" ? (
                  <>
                    <CheckCircle2 className="mx-auto mb-2 size-8 text-success" />
                    <p className="font-semibold">Đã dùng</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {open.usedAt ? `Ngày ${formatDate(open.usedAt)}` : ""}
                      {open.usedInvoiceId ? ` · hoá đơn #${open.usedInvoiceId}` : ""}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">Hết hạn</p>
                    <p className="mt-1 text-xs text-muted-foreground">Ưu đãi hết hạn ngày {formatDate(open.expiresAt)} — không còn dùng được.</p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </PhoneSheet>
    </div>
  );
}
