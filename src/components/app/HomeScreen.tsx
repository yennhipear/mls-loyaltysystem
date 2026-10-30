import { Gift, QrCode, Sparkles, Ticket, Wallet } from "lucide-react";

import { MemberCard } from "@/components/app/MemberCard";
import { FauxQr } from "@/components/app/PhoneSheet";
import { formatPoints } from "@/lib/format";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";

export function HomeScreen({ go }: { go: (tab: "offers" | "points" | "account") => void }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const myVouchers = state.customerVouchers.filter((v) => v.customerId === customer.id);
  const firstName = customer.name.split(" ").slice(-1)[0];

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="text-sm text-muted-foreground">Xin chào,</p>
        <h2 className="font-display text-2xl font-extrabold">{firstName} 🌿</h2>
      </div>

      <MemberCard customer={customer} compact />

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

      {state.settings.vipPromoActive && (
        <div className="relative overflow-hidden rounded-2xl card-vip p-4">
          <Sparkles className="absolute right-3 top-3 size-5 opacity-70" />
          <p className="text-xs uppercase tracking-[0.2em] opacity-70">Đang diễn ra</p>
          <p className="font-display text-lg font-bold">{state.settings.vipPromoName}</p>
          <p className="text-xs opacity-80">
            {customer.tier === "vip" ? "Mọi hoá đơn của bạn đang được nhân đôi điểm." : "Lên hạng VIP để được nhân đôi điểm trong các đợt khuyến mãi."}
          </p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {[
          { icon: Gift, label: "Đổi quà", onClick: () => go("offers") },
          { icon: Wallet, label: "Lịch sử điểm", onClick: () => go("points") },
          { icon: Ticket, label: `Voucher (${myVouchers.length})`, onClick: () => go("account") },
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

      <p className="text-center text-xs text-muted-foreground">
        Tỷ lệ hiện tại: {formatPoints(state.settings.earnRate)}đ = 1 điểm
      </p>
    </div>
  );
}
