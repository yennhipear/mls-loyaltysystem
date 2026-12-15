import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Gift, Loader2, QrCode, RotateCw } from "lucide-react";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { HOLD_MINUTES, LOYALTY_TIMEOUT_MS, lowestTier, myOfferState, tierLabel, type GiftError } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Customer, CustomerOffer } from "@/lib/loyalty/types";

function errorText(reason: GiftError, offer?: CustomerOffer) {
  switch (reason) {
    case "offline":
      return "Không kết nối được Hệ thống Loyalty. Voucher chưa bị đánh dấu “Đã dùng” — chưa trao quà, vui lòng thử quét lại.";
    case "not_found":
      return "Mã không tồn tại trong Hệ thống Loyalty — không trao quà.";
    case "not_voucher":
      return "Đây là coupon giảm giá, chỉ dùng được trên hoá đơn mua hàng. Mục này chỉ nhận voucher quà tặng.";
    case "used":
      return `Voucher đã được sử dụng${offer?.usedAt ? ` ngày ${formatDate(offer.usedAt)}` : ""}. Mỗi mã chỉ dùng được 1 lần.`;
    case "expired":
      return `Voucher đã hết hạn${offer ? ` ngày ${formatDate(offer.expiresAt)}` : ""} — không trao quà.`;
    case "out_of_tier":
      return `Voucher cần hạng ${offer ? tierLabel(lowestTier(offer.tiers)) : ""} — hạng hiện tại của khách không đủ điều kiện. Voucher vẫn “Chưa dùng”.`;
    case "held":
      return `Voucher đang được giữ cho hoá đơn #${offer?.hold?.invoiceId ?? ""} chưa thanh toán. Gỡ khỏi hoá đơn đó hoặc chờ ${HOLD_MINUTES} phút.`;
  }
}

/** "Đổi quà bằng voucher" — the customer shows a voucher QR and takes the gift without buying anything. */
export function GiftVoucherDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, actions } = useLoyalty();
  const now = useNow();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<null | { countdown?: number }>(null);
  const [error, setError] = useState<{ reason: GiftError; code: string; offer?: CustomerOffer } | null>(null);
  const [done, setDone] = useState<{ offer: CustomerOffer; customer: Customer } | null>(null);

  useEffect(() => {
    if (!open) {
      setCode("");
      setError(null);
      setBusy(null);
      setDone(null);
    }
  }, [open]);

  useEffect(() => {
    if (!busy?.countdown) return;
    const t = setTimeout(() => setBusy((b) => (b?.countdown ? { countdown: b.countdown - 1 } : b)), 1000);
    return () => clearTimeout(t);
  }, [busy]);

  // Demo helper: the voucher QR currently open on the customer app
  const appCustomer = state.customers.find((c) => c.id === state.activeCustomerId);
  const onApp = appCustomer ? state.customerOffers.filter((o) => o.customerId === appCustomer.id && o.kind === "voucher" && myOfferState(o, appCustomer, now) === "unused") : [];

  async function scan(raw: string) {
    const c = raw.trim().toUpperCase();
    if (!c || busy) return;
    setError(null);
    if (state.settings.loyaltyOffline) {
      setBusy({ countdown: LOYALTY_TIMEOUT_MS / 1000 });
      await new Promise((r) => setTimeout(r, LOYALTY_TIMEOUT_MS));
    } else {
      setBusy({});
      await new Promise((r) => setTimeout(r, 600));
    }
    const res = actions.redeemVoucherGift(c);
    setBusy(null);
    if (res.ok) setDone({ offer: res.offer, customer: res.customer });
    else setError({ reason: res.reason, code: c, ...(res.offer ? { offer: res.offer } : {}) });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {done ? <CheckCircle2 className="size-5 text-success" /> : <Gift className="size-5 text-primary" />}
            {done ? "Đã trao quà cho khách" : "Đổi quà bằng voucher"}
          </DialogTitle>
          {!done && <DialogDescription>Quét mã QR voucher trong “Ưu đãi của tôi” trên app của khách. Khách không cần mua hàng; không tạo hoá đơn và không tích điểm.</DialogDescription>}
        </DialogHeader>

        {done ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-3 rounded-2xl bg-muted p-4">
              <span className="text-3xl">{done.offer.emoji}</span>
              <div className="min-w-0">
                <p className="font-semibold">{done.offer.giftProduct ?? done.offer.name}</p>
                <p className="text-xs text-muted-foreground">Voucher {done.offer.code}</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{done.customer.name}</span>
                <span className="text-xs text-muted-foreground">{done.customer.memberCode}</span>
              </span>
              <TierBadge tier={done.customer.tier} />
            </div>
            <p className="text-xs text-muted-foreground">Voucher đã chuyển sang “Đã dùng” trong app của khách. Không phát sinh hoá đơn, điểm thưởng hay tiến trình hạng.</p>
            <Button className="w-full" onClick={onClose}>
              Xong
            </Button>
          </div>
        ) : busy ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted py-8 text-sm">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p>Đang kiểm tra voucher với Hệ thống Loyalty…{busy.countdown ? ` ${busy.countdown}s` : ""}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <QrCode className="size-3.5" /> Voucher đang mở trên app{appCustomer ? ` · ${appCustomer.name}` : ""}
              </p>
              {onApp.length === 0 ? (
                <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">{appCustomer ? "Khách đang đăng nhập app chưa có voucher quà tặng nào còn dùng được." : "Chưa có khách đăng nhập app."}</p>
              ) : (
                <div className="space-y-1.5">
                  {onApp.map((o) => (
                    <button key={o.id} onClick={() => scan(o.code)} className="flex w-full items-center gap-3 rounded-xl border border-border p-2.5 text-left transition hover:border-primary hover:bg-secondary">
                      <span className="text-2xl">{o.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{o.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          Quà: {o.giftProduct ?? ""} · {o.code}
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-primary">Quét</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <form
              className="space-y-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                scan(code);
              }}
            >
              <label htmlFor="gift-code" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Hoặc nhập mã trên QR
              </label>
              <div className="flex gap-2">
                <Input id="gift-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="VD: MLS-7KQ2X9PA" className="font-mono uppercase" />
                <Button type="submit" disabled={!code.trim()}>
                  Kiểm tra
                </Button>
              </div>
            </form>
            {error && (
              <div role="alert" className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
                <p className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <span>
                    <b className="font-mono">{error.code}</b> — {errorText(error.reason, error.offer)}
                  </span>
                </p>
                {error.reason === "offline" && (
                  <Button size="sm" variant="outline" onClick={() => scan(error.code)}>
                    <RotateCw /> Thử quét lại
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
