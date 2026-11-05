import { Ban, CloudOff, PackageX, RefreshCcw, RotateCcw, ServerCrash, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatPoints, formatTime } from "@/lib/format";
import { TIERS, tierLabel } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

/** Demo-only: which customer is signed in on the app ("" = signed out → self sign-up). */
export function CustomerPicker({ label = "Khách hàng đang mở app" }: { label?: string }) {
  const { state, actions } = useLoyalty();
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="space-y-1.5">
        {state.customers.map((c) => (
          <button
            key={c.id}
            onClick={() => actions.setActiveCustomer(c.id)}
            className={cn(
              "flex w-full items-center gap-2 rounded-xl border p-2 text-left transition",
              c.id === state.activeCustomerId ? "border-primary bg-secondary" : "border-border hover:border-primary/50",
            )}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{c.name}</p>
              <p className="text-[11px] text-muted-foreground">{c.phone}</p>
            </div>
            <div className="text-right">
              <TierBadge tier={c.tier} className="text-[9px]" />
              <p className={cn("text-[11px] tabular", c.balance < 0 ? "text-destructive" : "text-muted-foreground")}>{formatPoints(c.balance)} điểm</p>
            </div>
          </button>
        ))}
        <button
          onClick={() => actions.setActiveCustomer("")}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl border border-dashed p-2 text-left text-sm transition",
            state.activeCustomerId === "" ? "border-primary bg-secondary" : "border-border hover:border-primary/50",
          )}
        >
          <UserPlus className="size-4 text-primary" />
          <span>
            Khách mới — tự đăng ký trên app
            <span className="block text-[11px] text-muted-foreground">UC-03 AF-02 · OTP qua SMS</span>
          </span>
        </button>
      </div>
    </div>
  );
}

export function ProgramSettings() {
  const { state, actions } = useLoyalty();
  const s = state.settings;
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cấu hình chương trình</p>
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm">Tỷ lệ quy đổi</label>
        <Select
          value={String(s.earnRate)}
          onValueChange={(v) =>
            actions.updateSettings({ earnRate: Number(v) }, "FR-02", `Đổi tỷ lệ quy đổi: ${Number(v).toLocaleString("vi-VN")}đ = 1 điểm (áp dụng cho giao dịch mới)`)
          }
        >
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[5000, 10000, 20000].map((r) => (
              <SelectItem key={r} value={String(r)}>
                {r.toLocaleString("vi-VN")}đ = 1 điểm
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <p className="mb-1 text-sm">Ngưỡng hạng (điểm tích luỹ 12 tháng)</p>
        <ul className="grid grid-cols-2 gap-1.5 text-xs">
          {TIERS.map((t) => (
            <li key={t.id} className="flex items-center justify-between rounded-lg bg-muted px-2 py-1.5">
              <span>{tierLabel(t.id)}</span>
              <span className="whitespace-nowrap font-semibold tabular">{t.minPoints === 0 ? "Mặc định" : `≥ ${formatPoints(t.minPoints)}`}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[10px] text-muted-foreground">BR-28 · cấu hình chi tiết thuộc UC-08 (giai đoạn sau)</p>
      </div>
    </div>
  );
}

export function ExceptionControls() {
  const { state, actions } = useLoyalty();
  const s = state.settings;
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mô phỏng ngoại lệ</p>
      <ToggleRow
        icon={<CloudOff className="size-4 text-destructive" />}
        label="Loyalty mất kết nối"
        hint="UC-01 EF-01 · UC-10 EF-03 (quét ưu đãi báo lỗi kết nối)"
        checked={s.loyaltyOffline}
        onChange={(v) => actions.updateSettings({ loyaltyOffline: v }, "UC-01 EF-01", v ? "Mô phỏng Hệ thống Loyalty không phản hồi" : "Loyalty trực tuyến")}
      />
      {(state.queue.length > 0 || s.loyaltyOffline) && (
        <div className="flex items-center justify-between rounded-xl bg-warning/15 p-2.5">
          <span className="text-xs text-warning-foreground">Hàng đợi: {state.queue.length} giao dịch</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const n = actions.syncQueue();
              toast.success(`Đã đồng bộ bù ${n} giao dịch`);
            }}
          >
            <RefreshCcw /> Khôi phục & đồng bộ
          </Button>
        </div>
      )}
      <ToggleRow
        icon={<PackageX className="size-4 text-destructive" />}
        label="Lần nhận ưu đãi tới: vừa hết lượt"
        hint="UC-02 EF-01"
        checked={s.simulateOutOfStock}
        onChange={(v) => actions.updateSettings({ simulateOutOfStock: v })}
      />
      <ToggleRow
        icon={<Ban className="size-4 text-destructive" />}
        label="Lần nhận ưu đãi tới: Admin vừa dừng"
        hint="UC-02 EF-02"
        checked={s.simulateOfferStopped}
        onChange={(v) => actions.updateSettings({ simulateOfferStopped: v })}
      />
      <ToggleRow
        icon={<ServerCrash className="size-4 text-destructive" />}
        label="Lần nhận ưu đãi tới: lỗi hệ thống"
        hint="UC-02 EF-04"
        checked={s.simulateSystemError}
        onChange={(v) => actions.updateSettings({ simulateSystemError: v })}
      />
      <ToggleRow
        icon={<UserX className="size-4 text-destructive" />}
        label="Lần đăng ký tới: lỗi hệ thống"
        hint="UC-03 EF-03"
        checked={s.simulateRegisterError}
        onChange={(v) => actions.updateSettings({ simulateRegisterError: v })}
      />
    </div>
  );
}

export function ResetDemoButton() {
  const { actions } = useLoyalty();
  return (
    <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => actions.reset()}>
      <RotateCcw /> Khôi phục dữ liệu mẫu
    </Button>
  );
}

/** Compact control panel used on the combined demo page (/) */
export function DemoControls() {
  return (
    <div className="space-y-4 rounded-3xl border border-border bg-card p-4 shadow-soft">
      <CustomerPicker />
      <div className="border-t border-border pt-4">
        <ProgramSettings />
      </div>
      <div className="border-t border-border pt-4">
        <ExceptionControls />
      </div>
      <ResetDemoButton />
    </div>
  );
}

function ToggleRow({
  icon,
  label,
  hint,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5">
      {icon}
      <span className="flex-1">
        <span className="block text-sm">{label}</span>
        <span className="block text-[10px] text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export function SystemLog() {
  const { state } = useLoyalty();
  const color = {
    info: "text-muted-foreground",
    success: "text-success",
    warn: "text-warning-foreground",
    error: "text-destructive",
  };
  return (
    <div className="rounded-3xl border border-border bg-card p-4 shadow-soft">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nhật ký hệ thống · truy vết yêu cầu</p>
      <div className="max-h-60 space-y-1.5 overflow-y-auto font-mono text-[11px] leading-relaxed">
        {state.log.length === 0 && <p className="text-muted-foreground">Thực hiện một giao dịch để xem các bước UC được ghi lại tại đây.</p>}
        {state.log.map((l) => (
          <div key={l.id} className="flex gap-2">
            <span className="shrink-0 text-muted-foreground">{formatTime(l.at)}</span>
            <span className={cn("shrink-0 font-semibold", color[l.level])}>[{l.ref}]</span>
            <span>{l.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
