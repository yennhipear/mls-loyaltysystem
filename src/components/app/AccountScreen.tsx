import { CakeSlice, CalendarDays, Info, LogOut, Phone, QrCode } from "lucide-react";

import { FauxQr } from "@/components/app/PhoneSheet";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";

export function AccountScreen() {
  const { actions } = useLoyalty();
  const customer = useActiveCustomer();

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
      </dl>
      <p className="flex gap-2 rounded-xl bg-muted p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Ngày sinh không thể tự sửa trên app. Vui lòng nhờ nhân viên cửa hàng cập nhật (BR-26)
        {customer.birthday ? "." : " để nhận coupon sinh nhật."}
      </p>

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
