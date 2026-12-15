import { useState, type ReactNode } from "react";
import { AlertTriangle, RefreshCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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

const EMOJIS = ["🎁", "🏷️", "🎂", "🧴", "💄", "🌿", "✨", "💝"];
const TIER_PRESETS: [string, TierId[]][] = [
  ["Tất cả hạng", ["member", "silver", "gold", "vip"]],
  ["Từ Bạc trở lên", ["silver", "gold", "vip"]],
  ["Từ Vàng trở lên", ["gold", "vip"]],
  ["Chỉ Kim cương", ["vip"]],
];
const sameTiers = (a: TierId[], b: TierId[]) => a.length === b.length && b.every((t) => a.includes(t));

function Group({ step, title, hint, children }: { step: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-center gap-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{step}</span>
        <p className="text-sm font-bold">{title}</p>
        {hint && <p className="ml-auto text-right text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </fieldset>
  );
}

function Field({ id, label, children, className }: { id?: string; label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/** Create or edit a voucher/coupon: grouped form on the left, the card the customer will see updates live on the right. */
export function OfferEditor({ open, onOpenChange, kind, offer }: { open: boolean; onOpenChange: (v: boolean) => void; kind: OfferKind; offer?: Offer | undefined }) {
  const { state, actions } = useLoyalty();
  const [d, setD] = useState<OfferDraft>(() => (offer ? fromOffer(offer) : blank(kind)));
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

  const save = () => {
    const invalid = validateOffer(d);
    if (invalid) return setError(invalid);
    const res = actions.saveOffer(d);
    if (!res.ok) {
      setError(res.error);
      setConflict(!!res.conflict);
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

  const kindLabel = isVoucher ? "voucher quà tặng" : "coupon giảm giá";
  const tiersText = d.tiers.length === TIERS.length ? "Tất cả hạng" : d.tiers.length === 0 ? "Chưa chọn hạng" : d.tiers.map(tierLabel).join(", ");
  const valueText = isVoucher ? `${formatPoints(d.cost ?? 0)} điểm` : d.discount && d.discount.value > 0 ? formatDiscount(d.discount) : "Chưa nhập mức giảm";
  const summary: [string, string][] = [
    ["Loại", isVoucher ? "Voucher quà tặng" : birthday ? "Coupon sinh nhật" : "Coupon giảm giá"],
    [isVoucher ? "Điểm đổi" : "Mức giảm", valueText],
    [isVoucher ? "Quà tặng" : "Điều kiện", isVoucher ? d.giftProduct || "Chưa nhập" : d.minOrder ? `Hoá đơn từ ${formatVND(d.minOrder)}` : "Không yêu cầu"],
    ["Hạng áp dụng", tiersText],
    ["Bắt đầu", birthday ? "Đầu tháng sinh của khách" : d.startAt ? formatDate(d.startAt) : "Chưa chọn"],
    ["Kết thúc", birthday ? "Cuối tháng sinh của khách" : d.endAt ? formatDate(d.endAt) : "Chưa chọn"],
    ["Số lượng", d.stock === null ? "Không giới hạn" : `${d.stock} lượt`],
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] gap-0 overflow-y-auto p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-border px-6 py-4 text-left">
          <DialogTitle className="font-display text-xl">{offer ? "Sửa" : "Tạo"} {kindLabel}</DialogTitle>
          <DialogDescription>
            {isVoucher ? "Khách dùng điểm để đổi lấy quà, nhận tại quầy." : "Khách lưu miễn phí và dùng để giảm giá trên hoá đơn."} Ô xem trước bên phải cập nhật theo nội dung bạn nhập.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            <Group step={1} title="Thông tin chung">
              <Field id="of-2" label="Tên ưu đãi">
                <Input id="of-2" placeholder={isVoucher ? "VD: Son dưỡng môi mini" : "VD: Giảm 50.000đ cho hoá đơn từ 500.000đ"} value={d.name} onChange={(e) => up({ name: e.target.value })} />
              </Field>
              <Field id="of-desc" label="Mô tả ngắn">
                <Textarea id="of-desc" rows={2} value={d.description} onChange={(e) => up({ description: e.target.value })} />
              </Field>
              <Field id="of-1" label="Biểu tượng">
                <div className="flex flex-wrap items-center gap-1.5">
                  {EMOJIS.map((e) => (
                    <button key={e} type="button" aria-label={`Chọn biểu tượng ${e}`} aria-pressed={d.emoji === e} onClick={() => up({ emoji: e })} className={cn("grid size-9 place-items-center rounded-lg border text-lg transition", d.emoji === e ? "border-primary bg-secondary" : "border-border hover:border-primary/50")}>
                      {e}
                    </button>
                  ))}
                  <Input id="of-1" value={d.emoji} maxLength={4} onChange={(e) => up({ emoji: e.target.value })} className="h-9 w-16 text-center" />
                </div>
              </Field>
            </Group>

            <Group step={2} title={isVoucher ? "Quà tặng & điểm đổi" : "Giá trị giảm & điều kiện"}>
              {isVoucher ? (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                  <Field id="of-3" label="Sản phẩm quà tặng">
                    <Input id="of-3" placeholder="VD: Son dưỡng môi 3g" value={d.giftProduct ?? ""} onChange={(e) => up({ giftProduct: e.target.value })} />
                  </Field>
                  <Field id="of-4" label="Số điểm đổi">
                    <Input id="of-4" type="number" min={1} value={d.cost ?? ""} onChange={(e) => up({ cost: Number(e.target.value) })} />
                  </Field>
                </div>
              ) : (
                <>
                  <Field label="Cách giảm">
                    <div className="grid grid-cols-2 gap-2">
                      {(["amount", "percent"] as const).map((t) => (
                        <button key={t} type="button" aria-pressed={d.discount?.type === t} onClick={() => setDiscount({ type: t })} className={cn("rounded-lg border px-3 py-2 text-left text-sm transition", d.discount?.type === t ? "border-primary bg-secondary font-semibold text-primary" : "border-border text-muted-foreground hover:border-primary/50")}>
                          {t === "amount" ? "Giảm số tiền (đ)" : "Giảm theo phần trăm (%)"}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field id="of-discount" label={d.discount?.type === "percent" ? "Mức giảm (%)" : "Mức giảm (đ)"}>
                      <Input id="of-discount" type="number" min={1} value={d.discount?.value ?? ""} onChange={(e) => setDiscount({ value: Number(e.target.value) })} />
                    </Field>
                    <Field id="of-cap" label="Giảm tối đa (đ)">
                      <Input
                        id="of-cap"
                        type="number"
                        min={1}
                        disabled={d.discount?.type !== "percent"}
                        placeholder={d.discount?.type === "percent" ? "Không giới hạn" : "Chỉ cho coupon %"}
                        value={d.discount?.maxDiscount ?? ""}
                        onChange={(e) => setDiscount(e.target.value ? { maxDiscount: Number(e.target.value) } : { maxDiscount: 0 })}
                      />
                    </Field>
                    <Field id="of-min" label="Hoá đơn tối thiểu (đ)">
                      <Input id="of-min" type="number" min={1} placeholder="Không yêu cầu" value={d.minOrder ?? ""} onChange={(e) => setMinOrder(e.target.value)} />
                    </Field>
                  </div>
                </>
              )}
            </Group>

            <Group step={3} title="Thời gian hiệu lực" hint={birthday ? "Theo tháng sinh của từng khách" : "Tính đến hết ngày kết thúc"}>
              {!isVoucher && (
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Loại thời gian">
                  {([["other", "Khoảng ngày cố định"], ["birthday", "Tháng sinh nhật"]] as const).map(([v, label]) => (
                    <button key={v} type="button" aria-pressed={(d.occasion ?? "other") === v} onClick={() => up({ occasion: v })} className={cn("rounded-lg border px-3 py-2 text-left text-sm transition", (d.occasion ?? "other") === v ? "border-primary bg-secondary font-semibold text-primary" : "border-border text-muted-foreground hover:border-primary/50")}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {birthday ? (
                <p className="rounded-lg bg-muted px-3 py-2.5 text-xs text-muted-foreground">Coupon sinh nhật có hiệu lực từ đầu đến cuối tháng sinh của mỗi khách, không cần chọn ngày.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field id="of-5" label="Ngày bắt đầu">
                    <Input id="of-5" type="date" value={toDate(d.startAt)} onChange={(e) => up({ startAt: fromDate(e.target.value) })} />
                  </Field>
                  <Field id="of-6" label="Ngày kết thúc">
                    <Input id="of-6" type="date" min={toDate(d.startAt)} value={toDate(d.endAt)} onChange={(e) => up({ endAt: fromDate(e.target.value, true) })} />
                  </Field>
                </div>
              )}
            </Group>

            <Group step={4} title="Đối tượng & số lượng">
              <Field label="Hạng áp dụng">
                <div className="flex flex-wrap gap-1.5">
                  {TIER_PRESETS.map(([label, tiers]) => (
                    <button key={label} type="button" onClick={() => up({ tiers })} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium transition", sameTiers(d.tiers, tiers) ? "border-primary bg-secondary text-primary" : "border-dashed border-border text-muted-foreground hover:border-primary/50")}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {TIERS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={d.tiers.includes(t.id)}
                      onClick={() => toggleTier(t.id)}
                      className={cn("rounded-full border px-3.5 py-1.5 text-xs font-medium transition", d.tiers.includes(t.id) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-primary/50")}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </Field>
              <Field id="of-stock" label="Số lượng phát hành">
                <div className="flex flex-wrap items-center gap-3">
                  <Input id="of-stock" type="number" min={isVoucher && !offer ? 1 : 0} disabled={d.stock === null} value={d.stock ?? ""} onChange={(e) => up({ stock: Number(e.target.value) })} className="w-32" />
                  {isVoucher ? (
                    <span className="text-xs text-muted-foreground">Voucher quà tặng luôn có số lượng giới hạn.</span>
                  ) : (
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={d.stock === null} onCheckedChange={(v) => up({ stock: v ? null : 50 })} />
                      Không giới hạn số lượng
                    </label>
                  )}
                </div>
              </Field>
            </Group>
          </div>

          <aside aria-label="Xem trước" className="min-w-0 space-y-3 lg:sticky lg:top-0 lg:self-start">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Khách hàng sẽ thấy trên app</p>
            <div className="flex overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <div className={cn("flex w-20 shrink-0 flex-col items-center justify-center gap-1 border-r-2 border-dashed border-border p-3 text-center", isVoucher ? "bg-accent/30" : "bg-secondary")}>
                <span className="text-3xl">{d.emoji}</span>
                <span className="text-[11px] font-semibold text-muted-foreground">{isVoucher ? `${formatPoints(d.cost ?? 0)} điểm` : "Miễn phí"}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1 p-3 text-sm">
                <p className={cn("font-semibold", !d.name && "text-muted-foreground")}>{d.name || "Tên ưu đãi"}</p>
                {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                <p className="text-xs">{isVoucher ? `Quà: ${d.giftProduct || "—"}` : valueText}</p>
                {!isVoucher && d.minOrder ? <p className="text-xs">Hoá đơn từ {formatVND(d.minOrder)}</p> : null}
                <p className="text-xs text-muted-foreground">{birthday ? "Dùng trong tháng sinh nhật" : `${d.startAt ? formatDate(d.startAt) : "…"} – ${d.endAt ? formatDate(d.endAt) : "…"}`}</p>
              </div>
            </div>
            <dl className="divide-y divide-border rounded-xl border border-border bg-card text-xs">
              {summary.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[92px_minmax(0,1fr)] gap-2 px-3 py-2">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {offer && (
              <p className="flex gap-2 rounded-xl bg-warning/15 p-3 text-xs text-warning-foreground">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                Thay đổi áp dụng cho lượt nhận mới. {claimed > 0 ? `${claimed} khách đã nhận trước đó giữ nguyên nội dung và điều kiện lúc nhận.` : "Chưa có khách nào nhận ưu đãi này."}
              </p>
            )}
          </aside>
        </div>

        <DialogFooter className="sticky bottom-0 items-center gap-3 border-t border-border bg-background px-6 py-4 sm:justify-between">
          <div className="min-w-0 flex-1">
            {error && (
              <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
                <p className="font-medium text-destructive">{error}</p>
                {conflict && (
                  <Button type="button" size="sm" variant="outline" onClick={reload}>
                    <RefreshCcw /> Tải lại nội dung mới nhất
                  </Button>
                )}
              </div>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
            <Button onClick={save} disabled={conflict}>{offer ? "Lưu thay đổi" : `Tạo ${isVoucher ? "voucher" : "coupon"}`}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
