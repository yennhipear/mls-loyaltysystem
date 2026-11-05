import { AlertTriangle, Gift, QrCode, Ticket, Wallet } from "lucide-react";

import { MemberCard } from "@/components/app/MemberCard";
import { FauxQr } from "@/components/app/PhoneSheet";
import { formatPoints } from "@/lib/format";
import { isBirthdayMonth } from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";

export function HomeScreen({ go }: { go: (tab: "offers" | "mine" | "points") => void }) {
  const { state } = useLoyalty();
  const customer = useActiveCustomer();
  const now = Date.now();
  const unused = state.customerOffers.filter(
    (o) => o.customerId === customer.id && o.status === "unused" && new Date(o.expiresAt).getTime() >= now,
  ).length;
  const firstName = customer.name.split(" ").slice(-1)[0];

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="text-sm text-muted-foreground">Xin chào,</p>
        <h2 className="font-display text-2xl font-extrabold">{firstName} 🌿</h2>
      </div>

      <MemberCard customer={customer} compact />

      {customer.balance < 0 && (
        <div className="flex gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs">
          <AlertTriangle className="size-4 shrink-0 text-destructive" />
          Số dư đang âm do trả hàng — tạm thời chưa đổi được voucher. Điểm tích lần tới sẽ bù vào phần âm trước.
        </div>
      )}

      {isBirthdayMonth(customer, new Date()) && (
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
          { icon: Wallet, label: "Lịch sử điểm", onClick: () => go("points") },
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

      <p className="text-center text-xs text-muted-foreground">Tỷ lệ hiện tại: {formatPoints(state.settings.earnRate)}đ = 1 điểm</p>
    </div>
  );
}
