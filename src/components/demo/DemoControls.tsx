import { Ban, CloudOff, PackageX, RefreshCcw, RotateCcw, ServerCrash, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatDateTime, formatPoints } from "@/lib/format";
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
          </span>
        </button>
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
        hint="quét ưu đãi báo lỗi kết nối"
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
        hint=""
        checked={s.simulateOutOfStock}
        onChange={(v) => actions.updateSettings({ simulateOutOfStock: v })}
      />
      <ToggleRow
        icon={<Ban className="size-4 text-destructive" />}
        label="Lần nhận ưu đãi tới: Admin vừa dừng"
        hint=""
        checked={s.simulateOfferStopped}
        onChange={(v) => actions.updateSettings({ simulateOfferStopped: v })}
      />
      <ToggleRow
        icon={<ServerCrash className="size-4 text-destructive" />}
        label="Lần nhận ưu đãi tới: lỗi hệ thống"
        hint=""
        checked={s.simulateSystemError}
        onChange={(v) => actions.updateSettings({ simulateSystemError: v })}
      />
      <ToggleRow
        icon={<UserX className="size-4 text-destructive" />}
        label="Lần đăng ký tới: lỗi hệ thống"
        hint=""
        checked={s.simulateRegisterError}
        onChange={(v) => actions.updateSettings({ simulateRegisterError: v })}
      />
      <ToggleRow
        icon={<ServerCrash className="size-4 text-destructive" />}
        label="Lần lưu cấu hình tới: lỗi hệ thống"
        hint=""
        checked={s.simulateConfigError}
        onChange={(v) => actions.updateSettings({ simulateConfigError: v })}
      />
      <ToggleRow
        icon={<ServerCrash className="size-4 text-destructive" />}
        label="Lần chạy tác vụ tới: dừng giữa chừng"
        hint="chạy lại không xử lý trùng"
        checked={s.simulateJobError}
        onChange={(v) => actions.updateSettings({ simulateJobError: v })}
      />
      <ToggleRow
        icon={<CloudOff className="size-4 text-destructive" />}
        label="Thông báo tới: gửi thất bại"
        hint="giao dịch vẫn hoàn tất"
        checked={s.simulateNotifyError}
        onChange={(v) => actions.updateSettings({ simulateNotifyError: v })}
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
        {hint && <span className="block text-[10px] text-muted-foreground">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export function SystemLog() {
  const { state, actions } = useLoyalty();
  const color = {
    info: "text-muted-foreground",
    success: "text-success",
    warn: "text-warning-foreground",
    error: "text-destructive",
  };
  const failed = state.notifications.filter((n) => n.delivery === "failed");
  return (
    <div className="space-y-4">
      {failed.length > 0 && (
        <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Thông báo gửi thất bại</p>
          <ul className="space-y-2 text-sm">
            {failed.map((n) => (
              <li key={n.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{n.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {state.customers.find((c) => c.id === n.customerId)?.name ?? "—"} · {n.channel === "push" ? "Thông báo app" : "SMS"} · đã thử {n.attempts} lần
                  </span>
                </span>
                <Button size="sm" variant="outline" onClick={() => actions.resendNotification(n.id)}>
                  <RefreshCcw /> Gửi lại
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-3xl border border-border bg-card p-4 shadow-soft">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nhật ký hệ thống</p>
        <div className="max-h-[480px] space-y-2 overflow-y-auto text-xs leading-relaxed">
          {state.log.length === 0 && <p className="text-muted-foreground">Chưa có giao dịch.</p>}
          {state.log.map((l) => (
            <div key={l.id} className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-2">
              <span className="whitespace-nowrap tabular text-muted-foreground">{formatDateTime(l.at)}</span>
              <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full bg-current", color[l.level])} />
              <span className="min-w-0">
                <span className="font-semibold">{l.ref}</span>
                {l.actor ? <span className="text-muted-foreground"> · {l.actor}</span> : null} — {l.message}
                {l.before !== undefined && (
                  <span className="block text-muted-foreground">
                    Trước: {l.before} → Sau: {l.after}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
