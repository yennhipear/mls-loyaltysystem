import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Crown, Loader2, Lock, PackageX, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { PhoneSheet } from "@/components/app/PhoneSheet";
import { Button } from "@/components/ui/button";
import { formatDate, formatPoints } from "@/lib/format";
import { suggestVouchers, tierProgress, voucherAvailability, type VoucherAvailability } from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty } from "@/lib/loyalty/store";
import type { CustomerVoucher, Voucher } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type Filter = "all" | "discount" | "gift" | "vip";
type Sheet =
  | { kind: "confirm"; voucher: Voucher }
  | { kind: "insufficient"; voucher: Voucher; suggestions: Voucher[] }
  | { kind: "vip"; voucher: Voucher }
  | { kind: "soldout"; voucher: Voucher; suggestions: Voucher[] }
  | { kind: "error"; voucher: Voucher }
  | { kind: "success"; voucher: CustomerVoucher };

/** Wireframe 9.2 — Đổi điểm lấy voucher (UC-02) */
export function RedeemScreen({ onViewMine }: { onViewMine: () => void }) {
  const { state, actions } = useLoyalty();
  const customer = useActiveCustomer();
  const [filter, setFilter] = useState<Filter>("all");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState(false);

  const vouchers = state.vouchers.filter((v) =>
    filter === "all" ? true : filter === "vip" ? v.vipOnly : v.category === filter && !v.vipOnly,
  );

  function select(v: Voucher) {
    const a = voucherAvailability(customer, v);
    if (a === "available") setSheet({ kind: "confirm", voucher: v });
    else if (a === "insufficient") {
      actions.logEvent("UC-02 AF-01", `Khách chọn "${v.name}" nhưng không đủ điểm (${customer.balance}/${v.cost})`, "warn");
      setSheet({ kind: "insufficient", voucher: v, suggestions: suggestVouchers(state, customer, v.id) });
    } else if (a === "vip_locked") setSheet({ kind: "vip", voucher: v });
  }

  async function confirm(v: Voucher) {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 800));
    const res = actions.redeem(customer.id, v.id);
    setBusy(false);
    if (res.ok) setSheet({ kind: "success", voucher: res.voucher });
    else if (res.reason === "out_of_stock") setSheet({ kind: "soldout", voucher: v, suggestions: res.suggestions });
    else if (res.reason === "system_error") setSheet({ kind: "error", voucher: v });
    else if (res.reason === "insufficient") setSheet({ kind: "insufficient", voucher: v, suggestions: res.suggestions });
    else setSheet({ kind: "vip", voucher: v });
  }

  const expiryPreview = (v: Voucher) => formatDate(new Date(Date.now() + v.validDays * 86400000).toISOString());

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-soft">
        <span className="text-sm text-muted-foreground">Điểm khả dụng</span>
        <span key={customer.balance} className="animate-pop font-display text-lg font-extrabold tabular">
          {formatPoints(customer.balance)} điểm
        </span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
        {(
          [
            ["all", "Tất cả"],
            ["discount", "Giảm giá"],
            ["gift", "Quà tặng"],
            ["vip", "VIP only"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              filter === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground",
            )}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {vouchers.map((v) => (
          <VoucherCard key={v.id} voucher={v} state={voucherAvailability(customer, v)} onSelect={() => select(v)} />
        ))}
      </div>

      {/* Sheets */}
      <PhoneSheet open={sheet?.kind === "confirm"} onClose={() => !busy && setSheet(null)}>
        {sheet?.kind === "confirm" && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold">Xác nhận đổi điểm</h3>
            <div className="flex items-center gap-3 rounded-2xl bg-muted p-3">
              <span className="grid size-12 place-items-center rounded-xl bg-card text-2xl">{sheet.voucher.emoji}</span>
              <div>
                <p className="font-semibold">{sheet.voucher.name}</p>
                <p className="text-xs text-muted-foreground">{sheet.voucher.description}</p>
              </div>
            </div>
            <dl className="space-y-1.5 text-sm">
              <SheetRow label="Điểm sẽ bị trừ" value={`−${formatPoints(sheet.voucher.cost)} điểm`} strong />
              <SheetRow label="Số dư sau khi đổi" value={`${formatPoints(customer.balance - sheet.voucher.cost)} điểm`} />
              <SheetRow label="Hạn sử dụng voucher" value={`${sheet.voucher.validDays} ngày (đến ${expiryPreview(sheet.voucher)})`} />
            </dl>
            <p className="text-[11px] text-muted-foreground">Điểm đã đổi sẽ không được hoàn lại, kể cả khi voucher hết hạn (BR-06).</p>
            <Button variant="brand" size="xl" className="w-full" disabled={busy} onClick={() => confirm(sheet.voucher)}>
              {busy ? (
                <>
                  <Loader2 className="animate-spin" /> Đang xử lý…
                </>
              ) : (
                "Xác nhận đổi"
              )}
            </Button>
          </div>
        )}
      </PhoneSheet>

      <PhoneSheet open={sheet?.kind === "insufficient" || sheet?.kind === "soldout"} onClose={() => setSheet(null)}>
        {(sheet?.kind === "insufficient" || sheet?.kind === "soldout") && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {sheet.kind === "insufficient" ? <AlertTriangle className="size-5 text-warning-foreground" /> : <PackageX className="size-5 text-destructive" />}
              <h3 className="font-display text-lg font-bold">{sheet.kind === "insufficient" ? "Không đủ điểm" : "Voucher vừa hết"}</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              {sheet.kind === "insufficient"
                ? `“${sheet.voucher.name}” cần ${formatPoints(sheet.voucher.cost)} điểm. Bạn còn thiếu ${formatPoints(sheet.voucher.cost - customer.balance)} điểm.`
                : `“${sheet.voucher.name}” vừa hết số lượng ngay trước khi bạn xác nhận. Giao dịch đã huỷ, điểm của bạn không bị trừ.`}
            </p>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Gợi ý phù hợp với {formatPoints(customer.balance)} điểm</p>
              {sheet.suggestions.length === 0 ? (
                <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Hiện chưa có voucher phù hợp. Hãy tiếp tục tích điểm nhé!</p>
              ) : (
                <div className="space-y-2">
                  {sheet.suggestions.slice(0, 3).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSheet({ kind: "confirm", voucher: s })}
                      className="flex w-full items-center gap-3 rounded-xl border border-border p-2.5 text-left transition hover:border-primary"
                    >
                      <span className="text-xl">{s.emoji}</span>
                      <span className="flex-1 text-sm font-medium">{s.name}</span>
                      <span className="text-xs font-semibold text-primary tabular">{formatPoints(s.cost)} điểm</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </PhoneSheet>

      <PhoneSheet open={sheet?.kind === "vip"} onClose={() => setSheet(null)}>
        {sheet?.kind === "vip" && (
          <div className="space-y-3 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-tier-vip text-tier-vip-foreground">
              <Crown className="size-7" />
            </div>
            <h3 className="font-display text-lg font-bold">Chỉ dành cho hạng VIP</h3>
            <p className="text-sm text-muted-foreground">
              “{sheet.voucher.name}” là ưu đãi riêng cho khách hàng VIP.{" "}
              {tierProgress(customer.earned12m).next?.id === "vip" &&
                `Tích thêm ${formatPoints(tierProgress(customer.earned12m).remaining)} điểm để mở khoá.`}
            </p>
            <Button variant="outline" className="w-full" onClick={() => setSheet(null)}>
              Đã hiểu
            </Button>
          </div>
        )}
      </PhoneSheet>

      <PhoneSheet open={sheet?.kind === "error"} onClose={() => setSheet(null)}>
        {sheet?.kind === "error" && (
          <div className="space-y-3 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/15 text-destructive">
              <AlertTriangle className="size-7" />
            </div>
            <h3 className="font-display text-lg font-bold">Có lỗi xảy ra</h3>
            <p className="text-sm text-muted-foreground">Giao dịch đã được huỷ hoàn toàn — điểm chưa bị trừ và chưa có mã voucher nào được tạo. Vui lòng thử lại.</p>
            <Button variant="brand" className="w-full" onClick={() => setSheet({ kind: "confirm", voucher: sheet.voucher })}>
              <RotateCcw /> Thử lại
            </Button>
          </div>
        )}
      </PhoneSheet>

      <PhoneSheet open={sheet?.kind === "success"} onClose={() => setSheet(null)}>
        {sheet?.kind === "success" && (
          <div className="space-y-4 text-center">
            <div className="mx-auto grid size-16 animate-pop place-items-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="size-9" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold">Đổi voucher thành công!</h3>
              <p className="text-sm text-muted-foreground">{sheet.voucher.name}</p>
            </div>
            <div className="rounded-2xl border-2 border-dashed border-primary/40 bg-secondary p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Mã voucher</p>
              <p className="font-display text-2xl font-extrabold tracking-widest">{sheet.voucher.code}</p>
              <button
                className="mt-1 inline-flex items-center gap-1 text-xs text-primary"
                onClick={() => {
                  navigator.clipboard?.writeText(sheet.voucher.code);
                  toast.success("Đã sao chép mã voucher");
                }}
              >
                <Copy className="size-3" /> Sao chép
              </button>
            </div>
            <dl className="space-y-1.5 text-left text-sm">
              <SheetRow label="Đã trừ" value={`−${formatPoints(sheet.voucher.cost)} điểm`} />
              <SheetRow label="Số dư còn lại" value={`${formatPoints(customer.balance)} điểm`} strong />
              <SheetRow label="Hạn sử dụng" value={formatDate(sheet.voucher.expiresAt)} />
            </dl>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSheet(null)}>
                Đổi tiếp
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  setSheet(null);
                  onViewMine();
                }}
              >
                Voucher của tôi
              </Button>
            </div>
          </div>
        )}
      </PhoneSheet>
    </div>
  );
}

function VoucherCard({ voucher, state, onSelect }: { voucher: Voucher; state: VoucherAvailability; onSelect: () => void }) {
  const label: Record<VoucherAvailability, string> = {
    available: "Đổi ngay",
    insufficient: "Không đủ điểm",
    vip_locked: "Chỉ VIP",
    out_of_stock: "Đã hết",
  };
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft", state === "out_of_stock" && "opacity-60")}>
      <div className={cn("relative grid h-20 place-items-center text-4xl", voucher.vipOnly ? "card-vip" : voucher.category === "gift" ? "bg-accent/30" : "bg-secondary")}>
        {voucher.emoji}
        {voucher.stock > 0 && voucher.stock <= 10 && (
          <span className="absolute left-2 top-2 rounded-full bg-background/90 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">Còn {voucher.stock}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-2.5">
        <p className="text-sm font-semibold leading-tight">{voucher.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground tabular">{formatPoints(voucher.cost)} điểm</p>
        <button
          onClick={onSelect}
          disabled={state === "out_of_stock"}
          className={cn(
            "mt-2 flex h-8 items-center justify-center gap-1 rounded-lg text-xs font-semibold transition",
            state === "available" && "bg-primary text-primary-foreground hover:bg-primary/90",
            state === "insufficient" && "border border-border bg-muted text-muted-foreground",
            state === "vip_locked" && "border border-foreground/70 text-foreground",
            state === "out_of_stock" && "bg-muted text-muted-foreground",
          )}
        >
          {state === "vip_locked" && <Lock className="size-3" />}
          {label[state]}
        </button>
      </div>
    </div>
  );
}

function SheetRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right tabular", strong && "font-bold")}>{value}</dd>
    </div>
  );
}
