import { useState } from "react";
import { AlertTriangle, Bookmark, BookmarkCheck, CheckCircle2, Copy, Gift, Loader2, Lock, PackageX, RotateCcw, Ticket } from "lucide-react";
import { toast } from "sonner";

import { FauxQr, PhoneSheet } from "@/components/app/PhoneSheet";
import { Button } from "@/components/ui/button";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import {
  formatDiscount,
  isVipOnly,
  listOffers,
  offerAvailability,
  offerWindow,
  tierLabel,
  type ClaimError,
  type OfferAvailability,
  type OfferFilter,
} from "@/lib/loyalty/engine";
import { useActiveCustomer, useLoyalty, useNow } from "@/lib/loyalty/store";
import type { CustomerOffer, Offer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type Sheet =
  | { kind: "detail"; offerId: string }
  | { kind: "confirm"; offerId: string }
  | { kind: "failed"; offer: Offer; reason: ClaimError }
  | { kind: "success"; claimed: CustomerOffer };

const FILTERS: [OfferFilter, string][] = [
  ["all", "Tất cả"],
  ["gift", "Quà tặng"],
  ["discount", "Giảm giá"],
  ["vip", "Chỉ VIP"],
];

/** UC-02 — mục "Ưu đãi": đổi voucher quà tặng bằng điểm / lưu coupon giảm giá miễn phí */
export function OffersScreen({ onViewMine }: { onViewMine: () => void }) {
  const { state, actions } = useLoyalty();
  const customer = useActiveCustomer();
  const [filter, setFilter] = useState<OfferFilter>("all");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow();

  const items = listOffers(state, customer, filter, now);
  const findOffer = (id: string) => state.offers.find((o) => o.id === id);

  async function claim(offer: Offer) {
    setBusy(true);
    await new Promise((r) => setTimeout(r, offer.kind === "voucher" ? 800 : 400));
    const res = actions.claimOffer(customer.id, offer.id);
    setBusy(false);
    if (res.ok) {
      if (offer.kind === "coupon") {
        toast.success(`Đã lưu “${offer.name}” vào Ưu đãi của tôi`);
        setSheet(null);
      } else setSheet({ kind: "success", claimed: res.claimed });
    } else setSheet({ kind: "failed", offer, reason: res.reason });
  }

  const detailOffer = sheet?.kind === "detail" || sheet?.kind === "confirm" ? findOffer(sheet.offerId) : undefined;
  const detailState = detailOffer ? offerAvailability(state, customer, detailOffer, now) : undefined;
  const detailWindow = detailOffer ? offerWindow(detailOffer, customer, now) : null;

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-soft">
        <span className="text-sm text-muted-foreground">Điểm khả dụng</span>
        <span key={customer.balance} className={cn("animate-pop font-display text-lg font-extrabold tabular", customer.balance < 0 && "text-destructive")}>
          {formatPoints(customer.balance)} điểm
        </span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto scrollbar-none" role="tablist" aria-label="Lọc ưu đãi">
        {FILTERS.map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={filter === k}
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

      {items.length === 0 && (
        <p className="rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">Chưa có ưu đãi phù hợp trong mục này.</p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {items.map(({ offer, availability }) => (
          <OfferCard
            key={offer.id}
            offer={offer}
            state={availability}
            busy={busy}
            onOpen={() => setSheet({ kind: "detail", offerId: offer.id })}
            onSave={() => claim(offer)}
          />
        ))}
      </div>

      {/* Step 3 — detail */}
      <PhoneSheet open={sheet?.kind === "detail"} onClose={() => !busy && setSheet(null)}>
        {sheet?.kind === "detail" && detailOffer && detailState && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl text-3xl", offerTone(detailOffer))}>{detailOffer.emoji}</span>
              <div>
                <KindChip offer={detailOffer} />
                <h3 className="font-display text-lg font-bold leading-tight">{detailOffer.name}</h3>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{detailOffer.description}</p>
            <dl className="space-y-1.5 rounded-2xl bg-muted p-3 text-sm">
              {detailOffer.kind === "voucher" ? (
                <>
                  <SheetRow label="Quà tặng" value={detailOffer.giftProduct ?? detailOffer.name} />
                  <SheetRow label="Số điểm đổi" value={`${formatPoints(detailOffer.cost ?? 0)} điểm`} strong />
                </>
              ) : (
                <>
                  <SheetRow label="Mức giảm" value={formatDiscount(detailOffer.discount!)} strong />
                  {detailOffer.minOrder ? <SheetRow label="Hoá đơn tối thiểu" value={formatVND(detailOffer.minOrder)} /> : null}
                  <SheetRow label="Chi phí" value="Miễn phí (không trừ điểm)" />
                </>
              )}
              <SheetRow
                label="Hạn dùng"
                value={detailOffer.occasion === "birthday" ? `Hết tháng sinh nhật (${detailWindow ? formatDate(detailWindow.end.toISOString()) : "—"})` : detailWindow ? `Đến hết ${formatDate(detailWindow.end.toISOString())}` : "—"}
              />
              <SheetRow label="Áp dụng cho hạng" value={detailOffer.tiers.map(tierLabel).join(", ")} />
              <SheetRow label="Số lượng còn lại" value={detailOffer.stock === null ? "Không giới hạn" : `${detailOffer.stock}`} />
            </dl>

            <BlockReason offer={detailOffer} state={detailState} balance={customer.balance} />

            {detailOffer.kind === "voucher" ? (
              <Button
                variant="brand"
                size="xl"
                className="w-full"
                disabled={detailState !== "available"}
                onClick={() => setSheet({ kind: "confirm", offerId: detailOffer.id })}
              >
                {detailState === "out_of_tier" && <Lock />}
                {detailState === "sold_out" ? "Hết lượt" : "Đổi"}
              </Button>
            ) : (
              <Button variant="brand" size="xl" className="w-full" disabled={detailState !== "available" || busy} onClick={() => claim(detailOffer)}>
                {busy ? <Loader2 className="animate-spin" /> : detailState === "saved" ? <BookmarkCheck /> : <Bookmark />}
                {detailState === "saved" ? "Đã lưu" : detailState === "sold_out" ? "Hết lượt" : "Lưu"}
              </Button>
            )}
          </div>
        )}
      </PhoneSheet>

      {/* Step 6 — confirm */}
      <PhoneSheet open={sheet?.kind === "confirm"} onClose={() => !busy && setSheet(null)}>
        {sheet?.kind === "confirm" && detailOffer && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold">Xác nhận đổi điểm</h3>
            <div className="flex items-center gap-3 rounded-2xl bg-muted p-3">
              <span className="grid size-12 place-items-center rounded-xl bg-card text-2xl">{detailOffer.emoji}</span>
              <div>
                <p className="font-semibold">{detailOffer.name}</p>
                <p className="text-xs text-muted-foreground">{detailOffer.giftProduct}</p>
              </div>
            </div>
            <dl className="space-y-1.5 text-sm">
              <SheetRow label="Điểm sẽ bị trừ" value={`−${formatPoints(detailOffer.cost ?? 0)} điểm`} strong />
              <SheetRow label="Số dư sau khi đổi" value={`${formatPoints(customer.balance - (detailOffer.cost ?? 0))} điểm`} />
              <SheetRow label="Hạn dùng voucher" value={detailWindow ? `Đến hết ${formatDate(detailWindow.end.toISOString())}` : "—"} />
            </dl>
            <p className="text-[11px] text-muted-foreground">Điểm đã đổi không được hoàn lại, kể cả khi voucher chưa dùng và đã hết hạn.</p>
            <div className="flex gap-2">
              <Button variant="outline" size="xl" className="flex-1" disabled={busy} onClick={() => setSheet({ kind: "detail", offerId: detailOffer.id })}>
                Quay lại
              </Button>
              <Button variant="brand" size="xl" className="flex-[2]" disabled={busy} onClick={() => claim(detailOffer)}>
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" /> Đang xử lý…
                  </>
                ) : (
                  "Xác nhận đổi"
                )}
              </Button>
            </div>
          </div>
        )}
      </PhoneSheet>

      {/* Exceptions */}
      <PhoneSheet open={sheet?.kind === "failed"} onClose={() => setSheet(null)}>
        {sheet?.kind === "failed" && <FailedContent offer={sheet.offer} reason={sheet.reason} balance={customer.balance} onRetry={() => claim(sheet.offer)} onClose={() => setSheet(null)} />}
      </PhoneSheet>

      {/* Step 8 — success */}
      <PhoneSheet open={sheet?.kind === "success"} onClose={() => setSheet(null)}>
        {sheet?.kind === "success" && (
          <div className="space-y-4 text-center">
            <div className="mx-auto grid size-16 animate-pop place-items-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="size-9" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold">Đổi voucher thành công!</h3>
              <p className="text-sm text-muted-foreground">{sheet.claimed.name} đã vào “Ưu đãi của tôi”</p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-secondary p-3 text-left">
              <div className="rounded-lg bg-background p-1">
                <FauxQr value={sheet.claimed.code} className="size-16" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Mã voucher</p>
                <p className="font-display text-lg font-extrabold tracking-wider">{sheet.claimed.code}</p>
                <button
                  className="inline-flex items-center gap-1 text-xs text-primary"
                  onClick={() => {
                    navigator.clipboard?.writeText(sheet.claimed.code);
                    toast.success("Đã sao chép mã voucher");
                  }}
                >
                  <Copy className="size-3" /> Sao chép
                </button>
              </div>
            </div>
            <dl className="space-y-1.5 text-left text-sm">
              <SheetRow label="Đã trừ" value={`−${formatPoints(sheet.claimed.cost)} điểm`} />
              <SheetRow label="Số dư còn lại" value={`${formatPoints(customer.balance)} điểm`} strong />
              <SheetRow label="Hạn dùng" value={formatDate(sheet.claimed.expiresAt)} />
            </dl>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSheet(null)}>
                Xem ưu đãi khác
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  setSheet(null);
                  onViewMine();
                }}
              >
                <Ticket /> Ưu đãi của tôi
              </Button>
            </div>
          </div>
        )}
      </PhoneSheet>
    </div>
  );
}

function offerTone(offer: Offer) {
  return isVipOnly(offer) ? "card-vip" : offer.kind === "voucher" ? "bg-accent/30" : "bg-secondary";
}

function KindChip({ offer }: { offer: Offer }) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
      {offer.kind === "voucher" ? <Gift className="size-3" /> : <Ticket className="size-3" />}
      {offer.kind === "voucher" ? "Voucher quà tặng" : offer.occasion === "birthday" ? "Coupon sinh nhật" : "Coupon giảm giá"}
    </span>
  );
}

function BlockReason({ offer, state, balance }: { offer: Offer; state: OfferAvailability; balance: number }) {
  const msg =
    state === "insufficient"
      ? `Bạn còn thiếu ${formatPoints((offer.cost ?? 0) - balance)} điểm để đổi voucher này. Hãy chọn voucher khác.`
      : state === "negative_balance"
        ? `Số dư đang âm (${formatPoints(balance)} điểm) do trả hàng nên chưa thể đổi voucher. Điểm tích sau sẽ bù vào phần âm trước.`
        : state === "out_of_tier"
          ? `Ngoài hạng áp dụng — Áp dụng cho hạng: ${offer.tiers.map(tierLabel).join(", ")}.`
          : state === "blocked"
            ? "Tài khoản của bạn tạm thời chưa nhận được ưu đãi này. Vui lòng liên hệ cửa hàng để được hỗ trợ."
          : state === "sold_out"
            ? "Ưu đãi đã hết lượt."
            : state === "saved"
              ? "Bạn đã lưu coupon này. Mỗi coupon chỉ lưu được 1 lần."
              : null;
  if (!msg) return null;
  return (
    <p className={cn("flex gap-2 rounded-xl p-2.5 text-xs", state === "saved" ? "bg-success/10 text-foreground" : "bg-warning/15 text-warning-foreground")}>
      {state === "out_of_tier" ? <Lock className="mt-0.5 size-3.5 shrink-0" /> : state === "saved" ? <BookmarkCheck className="mt-0.5 size-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />}
      {msg}
    </p>
  );
}

function FailedContent({
  offer,
  reason,
  balance,
  onRetry,
  onClose,
}: {
  offer: Offer;
  reason: ClaimError;
  balance: number;
  onRetry: () => void;
  onClose: () => void;
}) {
  const copy: Record<ClaimError, [string, string]> = {
    sold_out: ["Hết lượt", `“${offer.name}” vừa hết lượt. Giao dịch đã huỷ, điểm của bạn không bị trừ.`],
    unavailable: ["Ưu đãi không còn khả dụng", `“${offer.name}” đã hết hạn hoặc đã bị dừng. Danh sách ưu đãi đã được cập nhật.`],
    insufficient: ["Số dư điểm đã thay đổi", `Số dư hiện tại (${formatPoints(balance)} điểm) không còn đủ để đổi “${offer.name}”. Giao dịch bị từ chối, không trừ điểm.`],
    negative_balance: ["Số dư đang âm", `Số dư ${formatPoints(balance)} điểm — chưa thể đổi voucher cho đến khi số dư không còn âm.`],
    out_of_tier: ["Ngoài hạng áp dụng", `Áp dụng cho hạng: ${offer.tiers.map(tierLabel).join(", ")}.`],
    blocked: ["Chưa thể nhận ưu đãi này", "Tài khoản của bạn tạm thời chưa nhận được ưu đãi này. Vui lòng liên hệ cửa hàng để được hỗ trợ."],
    already_saved: ["Bạn đã lưu coupon này", "Mỗi coupon chỉ lưu được 1 lần. Xem trong Ưu đãi của tôi."],
    system_error: ["Có lỗi xảy ra", "Vui lòng thử lại. Điểm chưa bị trừ và số lượng ưu đãi không thay đổi."],
  };
  const [title, body] = copy[reason];
  return (
    <div className="space-y-3 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-destructive/15 text-destructive">
        {reason === "sold_out" ? <PackageX className="size-7" /> : reason === "out_of_tier" ? <Lock className="size-7" /> : <AlertTriangle className="size-7" />}
      </div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <p className="text-sm text-muted-foreground">{body}</p>
      {reason === "system_error" ? (
        <Button variant="brand" className="w-full" onClick={onRetry}>
          <RotateCcw /> Thử lại
        </Button>
      ) : (
        <Button variant="outline" className="w-full" onClick={onClose}>
          Quay lại danh sách
        </Button>
      )}
    </div>
  );
}

function OfferCard({
  offer,
  state,
  busy,
  onOpen,
  onSave,
}: {
  offer: Offer;
  state: OfferAvailability;
  busy: boolean;
  onOpen: () => void;
  onSave: () => void;
}) {
  const dim = state === "sold_out" || state === "out_of_tier";
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft", dim && "opacity-70")}>
      <button onClick={onOpen} className="relative grid h-20 place-items-center text-4xl" aria-label={`Xem chi tiết ${offer.name}`}>
        <span className={cn("absolute inset-0", offerTone(offer))} />
        <span className="relative">{offer.emoji}</span>
        {offer.stock !== null && offer.stock > 0 && offer.stock <= 10 && (
          <span className="absolute left-2 top-2 rounded-full bg-background/90 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">Còn {offer.stock}</span>
        )}
        {state === "out_of_tier" && (
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-foreground/75 py-0.5 text-[10px] font-semibold text-background">
            <Lock className="size-3" /> Ngoài hạng áp dụng
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col p-2.5">
        <button onClick={onOpen} className="text-left">
          <p className="text-sm font-semibold leading-tight">{offer.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular">
            {offer.kind === "voucher" ? `${formatPoints(offer.cost ?? 0)} điểm` : formatDiscount({ type: offer.discount!.type, value: offer.discount!.value })}
          </p>
        </button>
        <div className="mt-auto pt-2">
          {offer.kind === "voucher" ? (
            <button
              onClick={onOpen}
              className={cn(
                "flex h-8 w-full items-center justify-center gap-1 rounded-lg text-xs font-semibold transition",
                state === "available" ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border border-border bg-muted text-muted-foreground",
              )}
            >
              {state === "out_of_tier" && <Lock className="size-3" />}
              {state === "available" ? "Đổi" : state === "sold_out" ? "Hết lượt" : state === "out_of_tier" ? "Đã khoá" : state === "blocked" ? "Tạm khoá" : "Không đủ điểm"}
            </button>
          ) : (
            <button
              onClick={onSave}
              disabled={state !== "available" || busy}
              className={cn(
                "flex h-8 w-full items-center justify-center gap-1 rounded-lg text-xs font-semibold transition",
                state === "available" ? "border border-primary text-primary hover:bg-primary hover:text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {state === "saved" ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
              {state === "saved" ? "Đã lưu" : state === "sold_out" ? "Hết lượt" : state === "blocked" ? "Tạm khoá" : "Lưu"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SheetRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={cn("text-right tabular", strong && "font-bold")}>{value}</dd>
    </div>
  );
}
