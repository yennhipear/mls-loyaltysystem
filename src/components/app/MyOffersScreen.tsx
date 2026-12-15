import { useState } from "react";
import { CheckCircle2, Gift, Lock, Ticket } from "lucide-react";

import { FauxQr, PhoneSheet } from "@/components/app/PhoneSheet";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { formatDiscount, lowestTier, myOfferState, tierLabel, type MyOfferState } from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty, useNow } from "@/lib/loyalty/store";
import type { CustomerOffer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type Tab = "unused" | "used" | "expired";

const TABS: [Tab, string][] = [
  ["unused", "Chưa dùng"],
  ["used", "Đã dùng"],
  ["expired", "Hết hạn"],
];

const EMPTY: Record<Tab, string> = {
  unused: "Bạn chưa có ưu đãi nào.",
  used: "Chưa có ưu đãi nào đã dùng.",
  expired: "Chưa có ưu đãi nào hết hạn.",
};

const tabOf = (s: MyOfferState): Tab => (s === "used" ? "used" : s === "expired" ? "expired" : "unused");

/** "Ưu đãi của tôi" — vouchers exchanged + coupons saved, in three groups. */
export function MyOffersScreen({ onBrowse }: { onBrowse: () => void }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("unused");
  const [openId, setOpenId] = useState<string | null>(null);
  // Read live so the sheet flips to "Đã dùng" the moment the invoice is paid or the gift is handed over
  const open = openId ? (state.customerOffers.find((o) => o.id === openId) ?? null) : null;

  const mine = state.customerOffers.filter((o) => o.customerId === customer.id).sort((a, b) => b.claimedAt.localeCompare(a.claimedAt));
  const stateOf = (o: CustomerOffer) => myOfferState(o, customer, now);
  const list = mine.filter((o) => tabOf(stateOf(o)) === tab);
  const count = (t: Tab) => mine.filter((o) => tabOf(stateOf(o)) === t).length;
  const conditions = (o: CustomerOffer) => (o.kind === "voucher" ? o.giftProduct : `${o.discount ? formatDiscount(o.discount) : ""}${o.minOrder ? ` · đơn từ ${formatVND(o.minOrder)}` : ""}`);
  const openState = open ? stateOf(open) : null;

  return (
    <div className="space-y-3 p-4">
      <div role="tablist" aria-label="Trạng thái ưu đãi" className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1 text-xs">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("rounded-full py-1.5", tab === k ? "bg-card font-semibold shadow-soft" : "text-muted-foreground")}
          >
            {l} ({count(k)})
          </button>
        ))}
      </div>

      {list.length === 0 && (
        <div className="rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">
          <p>{EMPTY[tab]}</p>
          {tab === "unused" && (
            <button onClick={onBrowse} className="mt-2 font-semibold text-primary underline-offset-4 hover:underline">
              Khám phá Ưu đãi
            </button>
          )}
        </div>
      )}

      <div className="space-y-2">
        {list.map((o) => {
          const st = stateOf(o);
          return (
            <button
              key={o.id}
              onClick={() => setOpenId(o.id)}
              className={cn("flex w-full overflow-hidden rounded-2xl border border-border bg-card text-left shadow-soft transition hover:border-primary/50", tab !== "unused" && "opacity-60")}
            >
              <div className={cn("flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 border-r-2 border-dashed border-border p-2 text-center", o.kind === "voucher" ? "bg-accent/30" : "bg-secondary")}>
                <span className="text-2xl">{o.emoji}</span>
                <span className="text-[10px] font-semibold text-muted-foreground">{o.kind === "voucher" ? `${formatPoints(o.cost)} điểm` : "Miễn phí"}</span>
              </div>
              <div className="min-w-0 flex-1 p-3">
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {o.kind === "voucher" ? <Gift className="size-3" /> : <Ticket className="size-3" />}
                  {o.kind === "voucher" ? "Quà tặng" : "Giảm giá"}
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 py-0.5 normal-case tracking-normal",
                      st === "unused" ? "bg-success/15 text-success" : st === "needs_tier" ? "bg-warning/20 text-warning-foreground" : "bg-muted",
                    )}
                  >
                    {st === "used" ? "Đã dùng" : st === "expired" ? "Hết hạn" : st === "needs_tier" ? `Cần hạng ${tierLabel(lowestTier(o.tiers))}` : "Chưa dùng"}
                  </span>
                </p>
                <p className="truncate text-sm font-semibold">{o.name}</p>
                <p className="truncate text-xs text-muted-foreground">{conditions(o)}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">HSD: {formatDate(o.expiresAt)}</p>
              </div>
            </button>
          );
        })}
      </div>

      <PhoneSheet open={!!open} onClose={() => setOpenId(null)}>
        {open && (
          <div className="space-y-3 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{open.kind === "voucher" ? "Voucher quà tặng" : "Coupon giảm giá"}</p>
            <h3 className="font-display text-xl font-bold">{open.name}</h3>
            <p className="text-sm text-muted-foreground">{open.kind === "voucher" ? `Nhận: ${open.giftProduct}` : conditions(open)}</p>
            {openState === "unused" ? (
              <>
                <div className="mx-auto w-fit rounded-2xl border border-border bg-background p-3">
                  <FauxQr value={open.code} className="size-40" />
                </div>
                <p className="font-mono text-lg font-bold tracking-widest">{open.code}</p>
                <p className="text-xs text-muted-foreground">
                  {open.kind === "voucher" ? "Đưa mã này cho nhân viên quét tại quầy để nhận quà — không cần mua hàng" : "Đưa mã này cho nhân viên quét khi thanh toán"} · HSD {formatDate(open.expiresAt)} · nhận ngày{" "}
                  {formatDate(open.claimedAt)}
                </p>
              </>
            ) : (
              // Used, expired or out-of-rank offers do not show a QR
              <div className="rounded-2xl bg-muted p-5 text-sm">
                {openState === "used" ? (
                  <>
                    <CheckCircle2 className="mx-auto mb-2 size-8 text-success" />
                    <p className="font-semibold">Đã dùng</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {open.usedAt ? `Ngày ${formatDate(open.usedAt)}` : ""}
                      {open.usedInvoiceId ? ` · hoá đơn #${open.usedInvoiceId}` : open.usedVia === "gift" ? " · đổi quà tại quầy" : ""}
                    </p>
                  </>
                ) : openState === "needs_tier" ? (
                  <>
                    <Lock className="mx-auto mb-2 size-8 text-muted-foreground" />
                    <p className="font-semibold">Cần hạng {tierLabel(lowestTier(open.tiers))}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Hạng hiện tại của bạn là {tierLabel(customer.tier)}. Ưu đãi vẫn được giữ đến {formatDate(open.expiresAt)} và sẽ hiện lại mã QR khi bạn đạt đủ hạng.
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
