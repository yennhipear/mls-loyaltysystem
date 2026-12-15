import { Bell, CakeSlice, CalendarDays, Info, LogOut, Phone, QrCode } from "lucide-react";

import { FauxQr } from "@/components/app/PhoneSheet";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_NOTIF_PREFS } from "@/lib/loyalty/engine";
import type { NotificationPrefs } from "@/lib/loyalty/types";
import { formatDate } from "@/lib/format";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";

export function AccountScreen() {
  const { actions } = useLoyalty();
  const customer = useActiveCustomer();
  const prefs = { ...DEFAULT_NOTIF_PREFS, ...customer.notifPrefs };
  const toggle = (k: keyof NotificationPrefs, v: boolean) => actions.setNotificationPrefs(customer.id, { ...prefs, [k]: v });

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="grid size-12 place-items-center rounded-full bg-brand font-display text-lg font-bold text-primary-foreground">
          {customer.name.split(" ").at(-1)?.[0]}
        </div>
        <div className="flex-1">
          <p className="font-semibold">{customer.name}</p>
          <p className="text-xs text-muted-foreground">{customer.memberCode}</p>
          <TierBadge tier={customer.tier} className="mt-1" />
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-soft">
        <div className="rounded-xl bg-background p-1.5">
          <FauxQr value={customer.memberCode} className="size-20" />
        </div>
        <p className="flex-1 text-xs text-muted-foreground">
          <span className="mb-1 flex items-center gap-1 font-semibold uppercase tracking-wider">
            <QrCode className="size-3.5" /> QR thành viên
          </span>
          Thu ngân quét mã này hoặc nhập số điện thoại để tích điểm.
        </p>
      </div>

      <dl className="divide-y divide-border rounded-2xl border border-border bg-card text-sm shadow-soft">
        <Row icon={<Phone className="size-4" />} label="Số điện thoại" value={customer.phone} />
        <Row
          icon={<CakeSlice className="size-4" />}
          label="Ngày sinh"
          value={customer.birthday ? formatDate(`${customer.birthday}T12:00:00+07:00`) : "Chưa khai báo"}
        />
        <Row icon={<CalendarDays className="size-4" />} label="Ngày tham gia" value={formatDate(customer.joinedAt)} />
        <Row icon={<Info className="size-4" />} label="Đồng ý chính sách dữ liệu" value={customer.consentAt ? formatDate(customer.consentAt) : "Chưa ghi nhận"} />
      </dl>
      <p className="flex gap-2 rounded-xl bg-muted p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Ngày sinh không thể tự sửa trên app. Vui lòng nhờ nhân viên cửa hàng cập nhật
        {customer.birthday ? "." : " để nhận coupon sinh nhật."}
      </p>

      <section className="rounded-2xl border border-border bg-card shadow-soft">
        <h3 className="flex items-center gap-2 px-4 pt-3 font-display text-sm font-bold">
          <Bell className="size-4" /> Cài đặt thông báo
        </h3>
        <div className="divide-y divide-border">
          {(
            [
              ["transaction", "Trạng thái giao dịch", "Điểm cộng bù sau khi hệ thống đồng bộ lại"],
              ["points", "Biến động điểm", "Cộng điểm, trừ điểm khi trả hàng, điểm hết hạn"],
              ["offers", "Đổi quà / lưu ưu đãi", "Đổi voucher, lưu coupon, nhận quà tại quầy"],
              ["tier", "Thay đổi hạng", "Lên hạng, đổi hạng khi trả hàng hoặc khi chốt kỳ"],
              ["expiry", "Nhắc điểm sắp hết hạn", "Trước 7 ngày và 1 ngày"],
              ["retention", "Nhắc giữ hạng", "Trước khi kỳ kết thúc 14 ngày và 3 ngày"],
            ] as const
          ).map(([k, label, hint]) => (
            <label key={k} className="flex cursor-pointer items-center gap-3 px-4 py-3">
              <span className="flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
              <Switch checked={prefs[k]} onCheckedChange={(v) => toggle(k, v)} aria-label={label} />
            </label>
          ))}
        </div>
        <p className="px-4 pb-3 text-[11px] text-muted-foreground">Thông báo tài khoản (chào mừng, bảo mật) luôn được gửi.</p>
      </section>

      <Button variant="outline" className="w-full" onClick={() => actions.setActiveCustomer("")}>
        <LogOut /> Đăng xuất
      </Button>
    </div>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="text-muted-foreground">{icon}</span>
      <dt className="flex-1 text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular">{value}</dd>
    </div>
  );
}
