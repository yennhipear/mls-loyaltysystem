import { useEffect, useState } from "react";
import { AlertTriangle, Gift, Loader2, QrCode, RotateCw, ScanLine, Ticket } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { formatDiscount, isOfferUsable, LOYALTY_TIMEOUT_MS, type UseOfferError } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { CustomerOffer } from "@/lib/loyalty/types";

function errorText(reason: UseOfferError, offer: CustomerOffer | undefined, invoiceId: string, appliedCoupon?: CustomerOffer) {
  switch (reason) {
    case "offline":
      return "Không kết nối được Hệ thống Loyalty. Ưu đãi chưa bị đánh dấu “Đã dùng” — vui lòng thử quét lại.";
    case "no_customer":
      return "Vui lòng chọn khách hàng cho hoá đơn trước khi áp dụng ưu đãi.";
    case "wrong_customer":
      return "Ưu đãi này không thuộc về khách hàng trên hoá đơn.";
    case "not_found":
      return "Mã không tồn tại trong Hệ thống Loyalty — không áp dụng.";
    case "used":
      return offer?.usedInvoiceId === invoiceId
        ? "Mã này đã được áp dụng cho hoá đơn hiện tại."
        : `Mã đã được sử dụng${offer?.usedAt ? ` ngày ${formatDate(offer.usedAt)}` : ""}${offer?.usedInvoiceId ? ` (hoá đơn #${offer.usedInvoiceId})` : ""}. Mỗi mã chỉ dùng được 1 lần.`;
    case "expired":
      return `Ưu đãi đã hết hạn${offer ? ` ngày ${formatDate(offer.expiresAt)}` : ""} — không áp dụng.`;
    case "second_coupon":
      return `Hoá đơn đã áp dụng coupon “${appliedCoupon?.name ?? ""}”. Mỗi hoá đơn chỉ áp dụng tối đa 1 coupon.`;
    case "mixed_offer":
      return "Không dùng chung coupon và voucher trên cùng một hoá đơn — mỗi hoá đơn chỉ chọn một loại ưu đãi.";
  }
}

/** UC-10 steps 4–8 — cashier scans the offer QR the customer opens in "Ưu đãi của tôi". */
export function ScanOfferDialog({
  open,
  onClose,
  invoiceId,
  customerId,
  applied,
  onApplied,
}: {
  open: boolean;
  onClose: () => void;
  invoiceId: string;
  customerId: string | null;
  applied: CustomerOffer[];
  onApplied: (offer: CustomerOffer) => void;
}) {
  const { state, actions } = useLoyalty();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<null | { countdown?: number }>(null);
  const [error, setError] = useState<{ reason: UseOfferError; offer?: CustomerOffer; code: string } | null>(null);

  useEffect(() => {
    if (!open) {
      setCode("");
      setError(null);
      setBusy(null);
    }
  }, [open]);

  useEffect(() => {
    if (!busy?.countdown) return;
    const t = setTimeout(() => setBusy((b) => (b?.countdown ? { countdown: b.countdown - 1 } : b)), 1000);
    return () => clearTimeout(t);
  }, [busy]);

  const appCustomer = state.customers.find((c) => c.id === customerId);
  const now = new Date();
  const appOffers = appCustomer ? state.customerOffers.filter((o) => o.customerId === appCustomer.id) : [];
  const presentable = appOffers.filter((o) => isOfferUsable(o, now));
  const rejectSamples = appOffers.filter((o) => !isOfferUsable(o, now)).slice(0, 3);
  const appliedCoupon = applied.find((o) => o.kind === "coupon");

  async function scan(raw: string) {
    const c = raw.trim().toUpperCase();
    if (!c || busy) return;
    setError(null);
    actions.logEvent("UC-10 B5", `POS gửi mã ${c} (hoá đơn #${invoiceId}) sang Loyalty kiểm tra`);
    if (state.settings.loyaltyOffline) {
      setBusy({ countdown: LOYALTY_TIMEOUT_MS / 1000 });
      await new Promise((r) => setTimeout(r, LOYALTY_TIMEOUT_MS));
    } else {
      setBusy({});
      await new Promise((r) => setTimeout(r, 600));
    }
    const res = actions.redeemOfferAtPos({ code: c, invoiceId, customerId, appliedIds: applied.map((o) => o.id) });
    setBusy(null);
    if (res.ok) {
      onApplied(res.offer);
      toast.success(res.offer.kind === "voucher" ? `Voucher hợp lệ — trao quà: ${res.offer.giftProduct ?? res.offer.name}` : `Đã áp dụng coupon “${res.offer.name}”`);
      onClose();
    } else {
      setError({ reason: res.reason, code: c, ...(res.offer ? { offer: res.offer } : {}) });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="size-5 text-primary" /> Quét QR ưu đãi · Hoá đơn #{invoiceId}
          </DialogTitle>
          <DialogDescription>Khách mở Tài khoản → Ưu đãi của tôi → chọn ưu đãi để hiện mã QR. Mỗi hoá đơn chỉ 1 coupon, không dùng chung với voucher.</DialogDescription>
        </DialogHeader>

        {busy ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted py-8 text-sm">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p>Đang kiểm tra mã với Hệ thống Loyalty…{busy.countdown ? ` ${busy.countdown}s` : ""}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <QrCode className="size-3.5" /> Ưu đãi của khách trên hoá đơn{appCustomer ? ` · ${appCustomer.name}` : ""}
              </p>
              {!appCustomer || presentable.length === 0 ? (
                <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
                  {appCustomer ? "Khách chưa có ưu đãi nào còn hạn, chưa dùng." : "Chưa chọn khách hàng cho hoá đơn."}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {presentable.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => scan(o.code)}
                      className="flex w-full items-center gap-3 rounded-xl border border-border p-2.5 text-left transition hover:border-primary hover:bg-secondary"
                    >
                      <span className="text-2xl">{o.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {o.kind === "voucher" ? <Gift className="size-3" /> : <Ticket className="size-3" />}
                          {o.kind === "voucher" ? "Voucher quà tặng" : "Coupon giảm giá"}
                        </span>
                        <span className="block truncate text-sm font-semibold">{o.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {o.kind === "voucher" ? `Quà: ${o.giftProduct ?? ""}` : o.discount && formatDiscount(o.discount)} · {o.code}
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
              <label htmlFor="offer-code" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Hoặc nhập mã trên QR
              </label>
              <div className="flex gap-2">
                <Input id="offer-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="VD: MLS-7KQ2X9PA" className="font-mono uppercase" />
                <Button type="submit" disabled={!code.trim()}>
                  Kiểm tra
                </Button>
              </div>
              {rejectSamples.length > 0 && (
                <p className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                  Thử mã bị từ chối:
                  {rejectSamples.map((o) => (
                    <button type="button" key={o.id} onClick={() => setCode(o.code)} className="rounded-md bg-muted px-1.5 py-0.5 font-mono hover:bg-secondary">
                      {o.code} ({o.status === "used" ? "đã dùng" : "hết hạn"})
                    </button>
                  ))}
                </p>
              )}
            </form>

            {error && (
              <div role="alert" className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
                <p className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <span>
                    <b className="font-mono">{error.code}</b> — {errorText(error.reason, error.offer, invoiceId, appliedCoupon)}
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
