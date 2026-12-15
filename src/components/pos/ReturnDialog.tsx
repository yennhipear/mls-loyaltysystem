import { useState } from "react";
import { AlertTriangle, CheckCircle2, CloudOff, Loader2, Search, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { findInvoice, LOYALTY_TIMEOUT_MS, refundFor, RETURN_WINDOW_DAYS, returnDeadline, tierLabel, validateReturn, type ReturnError, type ReturnOutcome } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { InvoiceReturn, ReturnCondition } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const ERR: Record<ReturnError, string> = {
  not_found: "Không tìm thấy hoá đơn — POS từ chối trả hàng (không có hoá đơn).",
  expired: `Hoá đơn đã quá hạn trả hàng ${RETURN_WINDOW_DAYS} ngày — POS từ chối.`,
  nothing_selected: "Chọn số lượng sản phẩm khách trả.",
  too_many: "Số lượng trả vượt số lượng còn lại trên hoá đơn.",
  opened: "Sản phẩm đã mở/đã dùng và không lỗi — không đủ điều kiện trả.",
  clearance: "Hàng khuyến mãi xả kho / quà tặng kèm không áp dụng trả.",
};

const COND: { id: ReturnCondition; label: string }[] = [
  { id: "sealed", label: "Còn seal" },
  { id: "defective", label: "Lỗi / giao sai" },
  { id: "opened", label: "Đã mở, đã dùng" },
];

type Done = { ret: InvoiceReturn; invoiceId: string; customerId?: string } & ({ kind: "deducted"; outcome: ReturnOutcome } | { kind: "queued"; waitingForSale?: boolean } | { kind: "no_points" });

/** UC-07 — cashier processes a return; POS decides eligibility, Loyalty takes points back. */
export function ReturnDialog({ open, onClose, onExchange }: { open: boolean; onClose: () => void; onExchange: (customerId: string) => void }) {
  const { state, actions } = useLoyalty();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [cond, setCond] = useState<Record<string, ReturnCondition>>({});
  const [error, setError] = useState<ReturnError | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const invoice = invoiceId ? state.invoices.find((i) => i.id === invoiceId) : undefined;
  const customer = invoice?.customerId ? state.customers.find((c) => c.id === invoice.customerId) : undefined;
  const lines = invoice ? invoice.lines.map((l) => ({ productId: l.productId, qty: qty[l.productId] ?? 0, condition: cond[l.productId] ?? "sealed" })) : [];
  const value = invoice ? invoice.lines.reduce((s, l) => s + l.price * (qty[l.productId] ?? 0), 0) : 0;
  const expired = invoice ? now.getTime() > returnDeadline(invoice).getTime() : false;
  const recent = state.invoices.filter((i) => now.getTime() <= returnDeadline(i).getTime() && i.lines.some((l) => l.qty > l.returnedQty)).slice(0, 4);

  function reset() {
    setQuery("");
    setInvoiceId(null);
    setSearched(false);
    setQty({});
    setCond({});
    setError(null);
    setDone(null);
  }

  function search(q = query) {
    const inv = findInvoice(state, q);
    setSearched(true);
    setInvoiceId(inv?.id ?? null);
    setQty({});
    setCond({});
    setError(null);
    if (!inv) actions.logEvent("UC-07 EF-01", `POS không tìm thấy hoá đơn "${q}" — từ chối trả hàng`, "warn");
  }

  async function confirm() {
    if (!invoice) return;
    const err = validateReturn(invoice, lines, now);
    if (err) {
      setError(err);
      if (err !== "nothing_selected" && err !== "too_many") actions.acceptReturn({ invoiceId: invoice.id, lines }); // logs EF-01
      return;
    }
    const res = actions.acceptReturn({ invoiceId: invoice.id, lines });
    if (!res.ok) return setError(res.reason);
    const base = { ret: res.ret, invoiceId: invoice.id, ...(invoice.customerId ? { customerId: invoice.customerId } : {}) };
    if (state.settings.loyaltyOffline && invoice.customerId) {
      setBusy("Đang chờ Loyalty phản hồi…");
      await new Promise((r) => setTimeout(r, LOYALTY_TIMEOUT_MS));
      actions.queueReturn({ invoiceId: invoice.id, returnId: res.ret.id });
      setBusy(null);
      return setDone({ ...base, kind: "queued" });
    }
    setBusy("Loyalty đang trừ điểm…");
    await new Promise((r) => setTimeout(r, 600));
    const outcome = actions.applyReturnPoints({ invoiceId: invoice.id, returnId: res.ret.id });
    setBusy(null);
    setDone(outcome.held ? { ...base, kind: "queued", waitingForSale: true } : outcome.noEarn ? { ...base, kind: "no_points" } : { ...base, kind: "deducted", outcome });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !busy) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {done ? <CheckCircle2 className="size-5 text-success" /> : <Undo2 className="size-5 text-primary" />}
            {done ? "Trả hàng hoàn tất" : "Trả hàng & thu hồi điểm"}
          </DialogTitle>
          {!done && <DialogDescription>Trả trong {RETURN_WINDOW_DAYS} ngày, có hoá đơn, còn nguyên seal (hàng lỗi/giao sai được trả dù đã mở). Hàng xả kho, quà tặng kèm không áp dụng.</DialogDescription>}
        </DialogHeader>

        {done ? (
          <div className="space-y-3 text-sm">
            <dl className="space-y-1.5">
              <Row label="Hoá đơn gốc" value={`#${done.invoiceId}`} />
              <Row label="Giá trị hàng trả" value={formatVND(done.ret.value)} />
              <Row label="Hoàn tiền (theo hình thức thanh toán ban đầu)" value={formatVND(done.ret.refund)} strong />
            </dl>
            {done.kind === "deducted" && done.outcome.customer && (
              <div className="space-y-1.5 rounded-2xl bg-muted p-3">
                <Row label={`Điểm trừ của ${done.outcome.customer.name}`} value={`−${formatPoints(done.outcome.points)} điểm`} strong />
                <Row label="Số dư mới" value={`${formatPoints(done.outcome.customer.balance)} điểm`} />
                {done.outcome.customer.balance < 0 && <p className="text-xs text-destructive">Số dư âm — khách chưa đổi được voucher; lần tích điểm sau bù phần âm trước.</p>}
                <Row label="Tiến trình hạng kỳ này" value={`${done.outcome.customer.cycleOrders} đơn · ${formatVND(done.outcome.customer.cycleSpend)}`} />
                {done.outcome.tierRevokedTo && (
                  <p className="text-xs font-medium text-destructive">
                    Tiến trình kỳ này không còn đủ điều kiện — hạng của khách chuyển về {tierLabel(done.outcome.tierRevokedTo)} (không thấp hơn hạng bảo lưu).
                  </p>
                )}
                {done.outcome.flagged && <p className="text-xs text-muted-foreground">Khách đã dùng ưu đãi của hạng vừa mất trong kỳ này — hệ thống đã ghi nhận để Quản trị xem xét.</p>}
                <p className="text-xs text-muted-foreground">Đã gửi thông báo trừ điểm tới app của khách.</p>
              </div>
            )}
            {done.kind === "queued" && (
              <p className="rounded-xl border border-dashed border-warning bg-warning/15 p-3 text-xs text-warning-foreground">
                <CloudOff className="mr-1 inline size-3.5" />
                {done.waitingForSale
                  ? "Điểm của hoá đơn này còn đang chờ đồng bộ. Đã hoàn tiền cho khách; yêu cầu trừ điểm được giữ lại và xử lý ngay sau khi điểm được cộng."
                  : "Loyalty không phản hồi. Đã hoàn tiền cho khách; yêu cầu trừ điểm nằm trong hàng đợi và sẽ được xử lý khi Loyalty hoạt động lại."}
              </p>
            )}
            {done.kind === "no_points" && <p className="rounded-xl bg-muted p-3 text-xs">Hoá đơn gốc không tích điểm (khách không đưa mã thành viên) — không trừ điểm, đã ghi log đối soát.</p>}
            <div className="flex gap-2">
              {done.customerId && (
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    onExchange(done.customerId!);
                    reset();
                    onClose();
                  }}
                >
                  Khách đổi sản phẩm khác
                </Button>
              )}
              <Button
                className="flex-1"
                onClick={() => {
                  reset();
                  onClose();
                }}
              >
                Xong
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                search();
              }}
            >
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Mã hoá đơn, VD A1388" aria-label="Mã hoá đơn" />
              <Button type="submit" size="icon" variant="outline" aria-label="Tìm hoá đơn">
                <Search />
              </Button>
            </form>
            {!invoice && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="text-muted-foreground">Hoá đơn gần đây:</span>
                {recent.map((i) => (
                  <button key={i.id} className="rounded-full bg-secondary px-2 py-0.5 font-medium" onClick={() => { setQuery(i.id); search(i.id); }}>
                    #{i.id}
                  </button>
                ))}
                <button className="rounded-full bg-muted px-2 py-0.5" onClick={() => { setQuery("A1198"); search("A1198"); }}>
                  #A1198 (quá hạn)
                </button>
              </div>
            )}
            {searched && !invoice && <Alert text={ERR.not_found} />}

            {invoice && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-muted p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="font-semibold">#{invoice.id}</span>
                    <span className="text-muted-foreground">{formatDate(invoice.createdAt)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {customer ? `${customer.name} · ${customer.memberCode}` : "Khách lẻ — không tích điểm"} · Đã trả {formatVND(invoice.paid)}
                    {invoice.discount > 0 ? ` (coupon −${formatVND(invoice.discount)})` : ""}
                  </p>
                  {expired && <p className="mt-1 text-xs font-medium text-destructive">Quá hạn trả hàng từ {formatDate(returnDeadline(invoice).toISOString())}.</p>}
                </div>
                <ul className="space-y-2">
                  {invoice.lines.map((l) => {
                    const left = l.qty - l.returnedQty;
                    const q = qty[l.productId] ?? 0;
                    return (
                      <li key={l.productId} className={cn("rounded-xl border border-border p-2.5 text-sm", left === 0 && "opacity-50")}>
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{l.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {formatVND(l.price)} × {l.qty}
                              {l.returnedQty ? ` · đã trả ${l.returnedQty}` : ""}
                              {l.clearance ? " · hàng xả kho" : ""}
                            </span>
                          </span>
                          <div className="flex items-center gap-1">
                            <Button size="icon" variant="outline" className="size-7" aria-label={`Bớt ${l.name}`} disabled={q === 0} onClick={() => setQty({ ...qty, [l.productId]: q - 1 })}>
                              −
                            </Button>
                            <span className="w-5 text-center tabular">{q}</span>
                            <Button size="icon" variant="outline" className="size-7" aria-label={`Trả thêm ${l.name}`} disabled={q >= left} onClick={() => setQty({ ...qty, [l.productId]: q + 1 })}>
                              +
                            </Button>
                          </div>
                        </div>
                        {q > 0 && (
                          <div className="mt-2 flex gap-1">
                            {COND.map((c) => (
                              <button
                                key={c.id}
                                onClick={() => setCond({ ...cond, [l.productId]: c.id })}
                                className={cn("rounded-full border px-2 py-0.5 text-xs", (cond[l.productId] ?? "sealed") === c.id ? "border-primary bg-secondary font-semibold" : "border-border text-muted-foreground")}
                              >
                                {c.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {value > 0 && invoice.subtotal > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Hàng trả {formatVND(value)} / {formatVND(invoice.subtotal)} giá trị đơn → hoàn {formatVND(refundFor(value, invoice.paid, invoice.subtotal))} (làm tròn xuống)
                    {customer ? "; điểm thu hồi = điểm đã tích − điểm của phần tiền còn lại." : "."}
                  </p>
                )}
                {error && <Alert text={ERR[error]} />}
                <Button className="w-full" disabled={!!busy || value === 0} onClick={confirm}>
                  {busy ? <Loader2 className="animate-spin" /> : <Undo2 />}
                  {busy ?? "Xác nhận trả hàng & hoàn tiền"}
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Alert({ text }: { text: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {text}
    </p>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular", strong && "font-bold")}>{value}</dd>
    </div>
  );
}
