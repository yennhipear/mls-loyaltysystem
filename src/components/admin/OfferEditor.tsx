import { useState } from "react";
import { AlertTriangle, RefreshCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { formatDiscount, tierLabel, TIERS, validateOffer, type OfferDraft } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { Offer, OfferKind, TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const toDate = (iso?: string) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10) : "");
const fromDate = (d: string, end = false) => (d ? new Date(`${d}T${end ? "23:59:59" : "00:00:00"}+07:00`).toISOString() : "");

function blank(kind: OfferKind): OfferDraft {
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  return {
    kind,
    name: "",
    description: "",
    emoji: kind === "voucher" ? "🎁" : "🏷️",
    tiers: TIERS.map((t) => t.id),
    ...(kind === "voucher" ? { cost: 1500, giftProduct: "" } : { discount: { type: "amount", value: 50000 }, occasion: "other" as const }),
    startAt: fromDate(today),
    endAt: fromDate(in30, true),
    stock: 50,
  };
}

const fromOffer = (o: Offer): OfferDraft => {
  const { version, ...rest } = o;
  return { ...rest, baseVersion: version };
};

/** Create or edit a voucher/coupon: form → preview as the customer sees it → confirm. */
export function OfferEditor({ open, onOpenChange, kind, offer }: { open: boolean; onOpenChange: (v: boolean) => void; kind: OfferKind; offer?: Offer | undefined }) {
  const { state, actions } = useLoyalty();
  const [d, setD] = useState<OfferDraft>(() => (offer ? fromOffer(offer) : blank(kind)));
  const [step, setStep] = useState<"form" | "preview">("form");
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const up = (patch: Partial<OfferDraft>) => setD((x) => ({ ...x, ...patch }));
  const toggleTier = (t: TierId) => up({ tiers: d.tiers.includes(t) ? d.tiers.filter((x) => x !== t) : TIERS.map((x) => x.id).filter((x) => x === t || d.tiers.includes(x)) });
  const isVoucher = d.kind === "voucher";
  const birthday = d.occasion === "birthday";
  const claimed = offer ? state.customerOffers.filter((c) => c.offerId === offer.id).length : 0;

  const setDiscount = (patch: Partial<NonNullable<OfferDraft["discount"]>>) => {
    const next = { type: d.discount?.type ?? ("amount" as const), value: d.discount?.value ?? 0, ...(d.discount?.maxDiscount ? { maxDiscount: d.discount.maxDiscount } : {}), ...patch };
    if (next.type === "amount" || !next.maxDiscount) delete next.maxDiscount;
    up({ discount: next });
  };
  const setMinOrder = (v: string) =>
    setD((x) => {
      const { minOrder: _drop, ...rest } = x;
      return v ? { ...rest, minOrder: Number(v) } : rest;
    });

  const toPreview = () => {
    const invalid = validateOffer(d);
    if (invalid) return setError(invalid);
    setError(null);
    setStep("preview");
  };

  const save = () => {
    const res = actions.saveOffer(d);
    if (!res.ok) {
      setError(res.error);
      setConflict(!!res.conflict);
      setStep("form");
      return;
    }
    toast.success(offer ? "Đã cập nhật ưu đãi" : "Đã tạo ưu đãi mới");
    onOpenChange(false);
  };

  const reload = () => {
    const latest = offer ? state.offers.find((o) => o.id === offer.id) : undefined;
    if (!latest) return onOpenChange(false);
    setD(fromOffer(latest));
    setError(null);
    setConflict(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {step === "preview" ? "Xem trước và xác nhận" : `${offer ? "Sửa" : "Tạo"} ${isVoucher ? "voucher quà tặng" : "coupon giảm giá"}`}
          </DialogTitle>
        </DialogHeader>

        {step === "preview" ? (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Khách hàng sẽ thấy ưu đãi như sau trong mục Ưu đãi trên app:</p>
            <div className="flex overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <div className={cn("flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-r-2 border-dashed border-border p-3 text-center", isVoucher ? "bg-accent/30" : "bg-secondary")}>
                <span className="text-3xl">{d.emoji}</span>
                <span className="text-[11px] font-semibold text-muted-foreground">{isVoucher ? `${formatPoints(d.cost ?? 0)} điểm` : "Miễn phí"}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1 p-3 text-sm">
                <p className="font-semibold">{d.name}</p>
                {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                <p className="text-xs">{isVoucher ? `Quà: ${d.giftProduct}` : d.discount && formatDiscount(d.discount)}</p>
                {!isVoucher && d.minOrder ? <p className="text-xs">Hoá đơn từ {formatVND(d.minOrder)}</p> : null}
                <p className="text-xs text-muted-foreground">
                  {birthday ? "Dùng trong tháng sinh nhật của khách" : `${formatDate(d.startAt ?? "")} – ${formatDate(d.endAt ?? "")}`} · {d.tiers.length === TIERS.length ? "Tất cả hạng" : d.tiers.map(tierLabel).join(", ")} ·{" "}
                  {d.stock === null ? "Không giới hạn số lượng" : `Còn ${d.stock}`}
                </p>
              </div>
            </div>
            {offer && (
              <p className="flex gap-2 rounded-xl bg-warning/15 p-3 text-xs text-warning-foreground">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                Thay đổi áp dụng cho lượt nhận mới. {claimed > 0 ? `${claimed} khách đã nhận trước đó giữ nguyên nội dung và điều kiện lúc nhận.` : "Chưa có khách nào nhận ưu đãi này."}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-[64px_1fr] gap-2">
              <div className="space-y-1">
                <Label htmlFor="of-1">Biểu tượng</Label>
                <Input id="of-1" value={d.emoji} maxLength={4} onChange={(e) => up({ emoji: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="of-2">Tên ưu đãi</Label>
                <Input id="of-2" value={d.name} onChange={(e) => up({ name: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="of-desc">Mô tả</Label>
              <Textarea id="of-desc" rows={2} value={d.description} onChange={(e) => up({ description: e.target.value })} />
            </div>

            {isVoucher ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="of-3">Sản phẩm quà tặng</Label>
                  <Input id="of-3" value={d.giftProduct ?? ""} onChange={(e) => up({ giftProduct: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="of-4">Số điểm đổi</Label>
                  <Input id="of-4" type="number" min={1} value={d.cost ?? ""} onChange={(e) => up({ cost: Number(e.target.value) })} />
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <Label htmlFor="of-discount">Mức giảm</Label>
                  <div className="flex gap-2">
                    <Input id="of-discount" type="number" min={1} value={d.discount?.value ?? ""} onChange={(e) => setDiscount({ value: Number(e.target.value) })} />
                    {(["amount", "percent"] as const).map((t) => (
                      <Button key={t} type="button" size="sm" variant={d.discount?.type === t ? "default" : "outline"} aria-pressed={d.discount?.type === t} onClick={() => setDiscount({ type: t })}>
                        {t === "amount" ? "đ" : "%"}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="of-cap">Giảm tối đa (đ)</Label>
                    <Input
                      id="of-cap"
                      type="number"
                      min={1}
                      disabled={d.discount?.type !== "percent"}
                      placeholder={d.discount?.type === "percent" ? "Không giới hạn" : "Chỉ cho coupon %"}
                      value={d.discount?.maxDiscount ?? ""}
                      onChange={(e) => setDiscount(e.target.value ? { maxDiscount: Number(e.target.value) } : { maxDiscount: 0 })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="of-min">Hoá đơn tối thiểu (đ)</Label>
                    <Input id="of-min" type="number" min={1} placeholder="Không yêu cầu" value={d.minOrder ?? ""} onChange={(e) => setMinOrder(e.target.value)} />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={birthday} onCheckedChange={(v) => up({ occasion: v ? "birthday" : "other" })} />
                  Coupon sinh nhật (hiệu lực trong tháng sinh của khách)
                </label>
              </>
            )}

            <div className="space-y-1">
              <Label>Hạng áp dụng</Label>
              <div className="flex flex-wrap gap-2">
                {TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={d.tiers.includes(t.id)}
                    onClick={() => toggleTier(t.id)}
                    className={cn("rounded-full border px-3 py-1 text-xs font-medium", d.tiers.includes(t.id) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            {!birthday && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="of-5">Bắt đầu</Label>
                  <Input id="of-5" type="date" value={toDate(d.startAt)} onChange={(e) => up({ startAt: fromDate(e.target.value) })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="of-6">Kết thúc (hạn sử dụng)</Label>
                  <Input id="of-6" type="date" value={toDate(d.endAt)} onChange={(e) => up({ endAt: fromDate(e.target.value, true) })} />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="of-stock">Số lượng</Label>
              <div className="flex items-center gap-3">
                <Input id="of-stock" type="number" min={isVoucher && !offer ? 1 : 0} disabled={d.stock === null} value={d.stock ?? ""} onChange={(e) => up({ stock: Number(e.target.value) })} className="w-32" />
                {isVoucher ? (
                  <span className="text-xs text-muted-foreground">Voucher quà tặng luôn có số lượng giới hạn.</span>
                ) : (
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={d.stock === null} onCheckedChange={(v) => up({ stock: v ? null : 50 })} />
                    Áp dụng toàn bộ (không giới hạn)
                  </label>
                )}
              </div>
            </div>

            {error && (
              <div role="alert" className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-sm">
                <p className="font-medium text-destructive">{error}</p>
                {conflict && (
                  <Button type="button" size="sm" variant="outline" onClick={reload}>
                    <RefreshCcw /> Tải lại nội dung mới nhất
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === "preview" ? (
            <>
              <Button variant="outline" onClick={() => setStep("form")}>
                Quay lại chỉnh sửa
              </Button>
              <Button onClick={save}>{offer ? "Xác nhận cập nhật" : "Xác nhận tạo"}</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Huỷ
              </Button>
              <Button onClick={toPreview} disabled={conflict}>
                Xem trước
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
