import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TIERS, type OfferDraft } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { Offer, OfferKind, TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const toDate = (iso?: string) => (iso ? iso.slice(0, 10) : "");
const fromDate = (d: string, end = false) => (d ? new Date(`${d}T${end ? "23:59:59" : "00:00:00"}+07:00`).toISOString() : undefined);

function blank(kind: OfferKind): OfferDraft {
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  return {
    kind,
    name: "",
    description: "",
    emoji: kind === "voucher" ? "🎁" : "🏷️",
    tiers: TIERS.map((t) => t.id),
    ...(kind === "voucher" ? { cost: 300, giftProduct: "" } : { discount: { type: "amount", value: 50000 }, occasion: "other" as const }),
    startAt: fromDate(today),
    endAt: fromDate(in30, true),
    stock: 50,
  };
}

export function OfferEditor({ open, onOpenChange, kind, offer }: { open: boolean; onOpenChange: (v: boolean) => void; kind: OfferKind; offer?: Offer | undefined }) {
  const { actions } = useLoyalty();
  const [d, setD] = useState<OfferDraft>(() => (offer ? { ...offer } : blank(kind)));
  const [error, setError] = useState<string | null>(null);
  const up = (patch: Partial<OfferDraft>) => setD((x) => ({ ...x, ...patch }));
  const toggleTier = (t: TierId) => up({ tiers: d.tiers.includes(t) ? d.tiers.filter((x) => x !== t) : TIERS.map((x) => x.id).filter((x) => x === t || d.tiers.includes(x)) });
  const isVoucher = d.kind === "voucher";
  const birthday = d.occasion === "birthday";

  const save = () => {
    const res = actions.saveOffer(d);
    if (!res.ok) return setError(res.error);
    toast.success(offer ? "Đã cập nhật ưu đãi" : "Đã tạo ưu đãi mới");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {offer ? "Sửa" : "Tạo"} {isVoucher ? "voucher quà tặng (UC-09)" : "coupon giảm giá (UC-05)"}
          </DialogTitle>
        </DialogHeader>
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
                <Label>Mức giảm</Label>
                <div className="flex gap-2">
                  <Input type="number" min={1} value={d.discount?.value ?? ""} onChange={(e) => up({ discount: { type: d.discount?.type ?? "amount", value: Number(e.target.value) } })} />
                  {(["amount", "percent"] as const).map((t) => (
                    <Button key={t} type="button" size="sm" variant={d.discount?.type === t ? "default" : "outline"} onClick={() => up({ discount: { type: t, value: d.discount?.value ?? 0 } })}>
                      {t === "amount" ? "đ" : "%"}
                    </Button>
                  ))}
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
            <Label>Số lượng</Label>
            <div className="flex items-center gap-3">
              <Input type="number" min={0} disabled={d.stock === null} value={d.stock ?? ""} onChange={(e) => up({ stock: Number(e.target.value) })} className="w-32" />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={d.stock === null} onCheckedChange={(v) => up({ stock: v ? null : 50 })} />
                Áp dụng toàn bộ (không giới hạn)
              </label>
            </div>
          </div>

          {offer && <p className="text-xs text-muted-foreground">Khách đã nhận trước đó giữ nguyên nội dung lúc nhận (BR-29).</p>}
          {error && <p className="text-sm font-medium text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button onClick={save}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
