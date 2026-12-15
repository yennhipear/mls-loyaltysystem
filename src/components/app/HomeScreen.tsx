import { AlertTriangle, ChevronRight, Gift, QrCode, Ticket, Wallet } from "lucide-react";

import { TierProgressCard } from "@/components/app/MemberCard";
import { FauxQr } from "@/components/app/PhoneSheet";
import { formatDiscount, isBirthdayMonth, isVipOnly, listOffers, myOfferState } from "@/lib/loyalty/engine";
import { formatPoints } from "@/lib/format";
import { useActiveCustomer, useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Offer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

/** Home: greeting with the full name, rank-maintenance card, member code, quick actions and a shortlist of offers. */
export function HomeScreen({ go, onOrderHistory }: { go: (tab: "offers" | "mine" | "points") => void; onOrderHistory: () => void }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const now = useNow();
  const unused = state.customerOffers.filter((o) => o.customerId === customer.id && ["unused", "needs_tier"].includes(myOfferState(o, customer, now))).length;

  // Two offers the customer can act on right now — redeemable ones first
  const picks = listOffers(state, customer, "all", now)
    .sort((a, b) => Number(b.availability === "available") - Number(a.availability === "available"))
    .slice(0, 2);

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="text-sm text-muted-foreground">Xin chào,</p>
        <h2 className="font-display text-2xl font-extrabold leading-tight">{customer.name} 🌿</h2>
      </div>

      <TierProgressCard customer={customer} onDetails={onOrderHistory} />

      {customer.balance < 0 && (
        <div className="flex gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs">
          <AlertTriangle className="size-4 shrink-0 text-destructive" />
          Số dư đang âm do trả hàng — tạm thời chưa đổi được voucher. Điểm tích lần tới sẽ bù vào phần âm trước.
        </div>
      )}

      {isBirthdayMonth(customer, now) && (
        <button onClick={() => go("offers")} className="flex w-full items-center gap-3 rounded-2xl card-gold p-4 text-left shadow-soft">
          <span className="text-3xl">🎂</span>
          <span>
            <span className="block font-display font-bold">Tháng sinh nhật của bạn!</span>
            <span className="block text-xs opacity-80">Lưu coupon sinh nhật trong mục Ưu đãi — dùng đến hết tháng.</span>
          </span>
        </button>
      )}

      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-soft">
        <div className="rounded-xl bg-background p-1.5">
          <FauxQr value={customer.memberCode} className="size-20" />
        </div>
        <div className="flex-1">
          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <QrCode className="size-3.5" /> Mã thành viên
          </p>
          <p className="font-display text-lg font-bold tracking-wider">{customer.memberCode}</p>
          <p className="text-xs text-muted-foreground">Đưa mã này cho thu ngân để tích điểm khi thanh toán.</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { icon: Gift, label: "Ưu đãi", onClick: () => go("offers") },
          { icon: Ticket, label: `Của tôi (${unused})`, onClick: () => go("mine") },
          { icon: Wallet, label: "Điểm của tôi", onClick: () => go("points") },
        ].map((a) => (
          <button
            key={a.label}
            onClick={a.onClick}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-card p-3 text-xs font-medium shadow-soft transition hover:-translate-y-0.5"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground">
              <a.icon className="size-5" />
            </span>
            {a.label}
          </button>
        ))}
      </div>

      {picks.length > 0 && (
        <section aria-label="Ưu đãi dành cho bạn" className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="font-display text-sm font-bold">Ưu đãi dành cho bạn</h3>
            <button onClick={() => go("offers")} className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary">
              Xem tất cả <ChevronRight className="size-3.5" />
            </button>
          </div>
          {picks.map(({ offer }) => (
            <button
              key={offer.id}
              onClick={() => go("offers")}
              className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-2.5 text-left shadow-soft transition hover:-translate-y-0.5"
            >
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-2xl", offerTone(offer))}>{offer.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{offer.name}</span>
                <span className="block text-xs tabular text-muted-foreground">
                  {offer.kind === "voucher" ? `${formatPoints(offer.cost ?? 0)} điểm` : formatDiscount(offer.discount!)}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}

function offerTone(offer: Offer) {
  return isVipOnly(offer) ? "card-vip" : offer.kind === "voucher" ? "bg-accent/30" : "bg-secondary";
}
