import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CakeSlice,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Gift,
  Loader2,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  ScanBarcode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Ticket,
  Trash2,
  Undo2,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";

import { FauxQr } from "@/components/app/PhoneSheet";
import { GiftVoucherDialog } from "@/components/pos/GiftVoucherDialog";
import { SalesSummaryDialog } from "@/components/pos/SalesSummaryDialog";
import { ReturnDialog } from "@/components/pos/ReturnDialog";
import { ScanOfferDialog } from "@/components/pos/ScanOfferDialog";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import {
  calcEarnedPoints,
  couponDiscountAmount,
  formatDiscount,
  LOYALTY_TIMEOUT_MS,
  maskPhone,
  normalizePhone,
  searchCustomersByIdentifier,
  searchCustomersByName,
  tierLabel,
  type EarnOutcome,
  type RegisterError,
} from "@/lib/loyalty/engine";
import { PRODUCT_CATEGORIES, PRODUCTS, type ProductCategory } from "@/lib/loyalty/seed";
import { clampCartQty, findProductByBarcode, getCatalogPage, isProductSortOption, PRODUCT_SORT_OPTIONS, sortCatalogProducts, stockOnHand, type ProductSortOption } from "@/lib/pos/catalog";

/** Category tints in the botanical palette (sage, apricot, clay, moss…). */
const CATEGORY_TINT: Record<ProductCategory, string> = {
  "Chăm Sóc Da Mặt": "border-secondary bg-secondary/60",
  "Trang Điểm": "border-accent/35 bg-accent/15",
  "Chăm Sóc Tóc Và Da Đầu": "border-success/30 bg-success/10",
  "Chăm Sóc Cơ Thể": "border-warning/30 bg-warning/10",
  "Chăm Sóc Cá Nhân": "border-pos-border bg-pos-muted",
  "Thực Phẩm Chức Năng": "border-primary/20 bg-primary/5",
};
import { useLoyalty } from "@/lib/loyalty/store";
import type { Customer, CustomerOffer } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type LookupState = "idle" | "found" | "notfound" | "candidates" | "guest" | "register";
/** subtotal − coupon discount = amount paid; points are earned on the amount paid (after the coupon) */
interface Bill {
  invoiceId: string;
  subtotal: number;
  discount: number;
  amount: number;
  offers: CustomerOffer[];
}
type Result =
  | (Bill & { kind: "earned"; outcome: EarnOutcome })
  | (Bill & { kind: "queued"; customerName: string })
  | (Bill & { kind: "guest"; memberName?: string });

const STEPS = ["Nhận diện KH", "Giỏ hàng", "Thanh toán", "Cộng điểm"];

const REG_ERR: Record<RegisterError, string> = {
  invalid_phone: "Số điện thoại không hợp lệ — cần 10 chữ số, bắt đầu bằng 0.",
  invalid_name: "Vui lòng nhập họ tên khách hàng.",
  invalid_birthday: "Ngày sinh không hợp lệ.",
  no_consent: "Khách cần đồng ý chính sách bảo vệ dữ liệu cá nhân trước khi đăng ký.",
  duplicate: "Số điện thoại đã được đăng ký.",
  system_error: "Lỗi hệ thống — chưa tạo tài khoản. Vui lòng thử lại.",
};

const posInput = "border-pos-border bg-pos text-pos-foreground placeholder:text-pos-foreground/40";

export function PosTerminal() {
  const { state, actions } = useLoyalty();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | "all">("all");
  const [sortOption, setSortOption] = useState<ProductSortOption>("newest");
  const [catalogPageNumber, setCatalogPageNumber] = useState(1);
  const [lookup, setLookup] = useState<LookupState>("idle");
  const [memberId, setMemberId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Customer[]>([]);
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const [verifyDigits, setVerifyDigits] = useState("");
  const [verifyError, setVerifyError] = useState(false);
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regBirthday, setRegBirthday] = useState("");
  const [regConsent, setRegConsent] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [regError, setRegError] = useState<{ reason: RegisterError; existing?: Customer } | null>(null);
  const [regBusy, setRegBusy] = useState(false);
  const [registered, setRegistered] = useState<Customer | null>(null);
  const [editBirthday, setEditBirthday] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [processing, setProcessing] = useState<null | { label: string; countdown?: number }>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [applied, setApplied] = useState<CustomerOffer[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [scanNote, setScanNote] = useState<{ ok: boolean; text: string } | null>(null);

  const member = memberId ? state.customers.find((c) => c.id === memberId) ?? null : null;
  const identifierMatches = searchCustomersByIdentifier(state, query);
  const productListRef = useRef<HTMLDivElement>(null);
  const stock = useMemo(() => stockOnHand(PRODUCTS, state.invoices), [state.invoices]);
  const visibleProducts = useMemo(() => {
    const categoryProducts = categoryFilter === "all" ? PRODUCTS : PRODUCTS.filter((product) => product.category === categoryFilter);
    return sortCatalogProducts(categoryProducts, state.invoices, sortOption);
  }, [categoryFilter, sortOption, state.invoices]);
  const catalogPage = useMemo(() => getCatalogPage(visibleProducts, catalogPageNumber), [visibleProducts, catalogPageNumber]);
  const lines = PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] ?? 0 }));
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const coupon = applied.find((o) => o.kind === "coupon");
  const gifts = applied.filter((o) => o.kind === "voucher");
  // Discount and conditions come from the content saved when the customer claimed the coupon
  const discount = coupon?.discount ? couponDiscountAmount(coupon.discount, subtotal, coupon.minOrder ?? 0) : 0;
  const belowCouponMin = !!coupon?.minOrder && subtotal < coupon.minOrder;
  const total = subtotal - discount;
  // Points are earned on what the customer actually pays for goods, after the coupon
  const estimate = member ? calcEarnedPoints(total, state.settings.earnRate) : null;
  const canPay = (subtotal > 0 || applied.length > 0) && (!!member || lookup === "guest") && !processing;
  const activeApp = state.customers.find((c) => c.id === state.activeCustomerId);

  const step = result ? 3 : processing ? 2 : (lines.length > 0 || applied.length > 0) && (member || lookup === "guest") ? 2 : member || lookup === "guest" ? 1 : 0;

  const invoiceId = useMemo(
    () => `A${1400 + state.invoices.length}`,
    [state.invoices],
  );

  useEffect(() => {
    if (!processing?.countdown) return;
    const t = setTimeout(() => setProcessing((p) => (p?.countdown ? { ...p, countdown: p.countdown - 1 } : p)), 1000);
    return () => clearTimeout(t);
  }, [processing]);

  function select(c: Customer, ref = "FR-09") {
    if (memberId !== c.id && !result) {
      applied.forEach((offer) => actions.unapplyOfferAtPos({ offerId: offer.id, invoiceId }));
      setApplied([]);
    }
    setMemberId(c.id);
    actions.setActiveCustomer(c.id);
    setLookup("found");
    setCandidates([]);
    setVerifyId(null);
    actions.logEvent(ref, `Nhận diện ${c.name} (${c.memberCode}) — hạng ${tierLabel(c.tier)}, ${formatPoints(c.balance)} điểm`);
  }

  function doLookup(q = query) {
    if (!q.trim()) return;
    const identifierResults = searchCustomersByIdentifier(state, q);
    if (identifierResults.length > 0) {
      setMemberId(null);
      setLookup("idle");
      setCandidates([]);
      actions.logEvent("UC-01 AF-03", `Tra cứu SĐT hoặc mã thành viên "${q}" — ${identifierResults.length} kết quả, chờ thu ngân chọn`);
      return;
    }
    const byName = searchCustomersByName(state, q);
    if (byName.length > 0) {
      setCandidates(byName);
      setLookup("candidates");
      setMemberId(null);
      actions.logEvent("UC-01 AF-02", `Tra cứu theo tên "${q}" — ${byName.length} kết quả, cần xác thực`);
      return;
    }
    setMemberId(null);
    setLookup("notfound");
    setRegPhone(/\d/.test(q) ? normalizePhone(q) : "");
    setRegName(/\d/.test(q) ? "" : q.trim());
    actions.logEvent("UC-01 AF-01", `Không tìm thấy "${q}" — mời khách đăng ký thành viên`, "warn");
  }

  function confirmVerify(c: Customer) {
    if (verifyDigits === c.phone.slice(-3)) {
      setVerifyDigits("");
      setVerifyError(false);
      select(c, "UC-01 AF-02");
    } else setVerifyError(true);
  }

  function scanQr() {
    if (!activeApp) return;
    setQuery(activeApp.memberCode);
    select(activeApp, "UC-01 B2");
  }

  function openRegister() {
    setRegError(null);
    setLookup("register");
  }

  async function submitRegister() {
    setRegBusy(true);
    await new Promise((r) => setTimeout(r, 600));
    const res = actions.register({ phone: regPhone, name: regName, ...(regBirthday ? { birthday: regBirthday } : {}), channel: "pos", consent: regConsent });
    setRegBusy(false);
    if (res.ok) {
      select(res.customer);
      setQuery(res.customer.phone);
      setRegError(null);
      setRegName("");
      setRegBirthday("");
      setRegConsent(false);
      setRegistered(res.customer);
    } else setRegError({ reason: res.reason, ...(res.existing ? { existing: res.existing } : {}) });
  }

  function clearMember() {
    if (!result) {
      applied.forEach((offer) => actions.unapplyOfferAtPos({ offerId: offer.id, invoiceId }));
      setApplied([]);
    }
    setMemberId(null);
    setLookup("idle");
    setQuery("");
    setCandidates([]);
    setVerifyId(null);
    setEditBirthday(null);
  }

  function goToCatalogPage(page: number) {
    setCatalogPageNumber(page);
    productListRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function changeCategory(category: ProductCategory | "all") {
    setCategoryFilter(category);
    goToCatalogPage(1);
  }

  function changeQty(id: string, delta: number) {
    setCart((c) => {
      // After payment the sale is already off the shelf, so the paid invoice keeps its quantities
      const q = clampCartQty((c[id] ?? 0) + delta, result ? Infinity : stock.get(id) ?? 0);
      const next = { ...c, [id]: q };
      if (q === 0) delete next[id];
      return next;
    });
  }

  function scanBarcode() {
    const code = barcode.trim();
    if (!code) return;
    const product = findProductByBarcode(PRODUCTS, code);
    setBarcode("");
    if (!product) {
      setScanNote({ ok: false, text: `Không tìm thấy sản phẩm có mã vạch ${code}.` });
      return;
    }
    const onHand = stock.get(product.id) ?? 0;
    if (onHand === 0) {
      setScanNote({ ok: false, text: `${product.name} đã hết hàng.` });
      return;
    }
    if ((cart[product.id] ?? 0) >= onHand) {
      setScanNote({ ok: false, text: `${product.name} chỉ còn ${onHand} sản phẩm trong kho.` });
      return;
    }
    changeQty(product.id, 1);
    setScanNote({ ok: true, text: `Đã thêm ${product.name} · ${formatVND(product.price)}` });
  }

  function removeAppliedOffer(offer: CustomerOffer) {
    actions.unapplyOfferAtPos({ offerId: offer.id, invoiceId });
    setApplied((current) => current.filter((item) => item.id !== offer.id));
  }

  async function pay() {
    const amount = total;
    const inv = invoiceId;
    const bill: Bill = { invoiceId: inv, subtotal, discount, amount, offers: applied };
    actions.logEvent(
      "UC-01 B3",
      `POS thanh toán thành công hoá đơn #${inv} — ${formatVND(amount)}${discount ? ` (đã giảm ${formatVND(discount)} từ coupon)` : ""}${gifts.length ? ` · trao ${gifts.length} quà voucher` : ""}`,
    );
    if (lines.length > 0)
      actions.recordSale({
        invoiceId: inv,
        ...(member ? { customerId: member.id } : {}),
        lines: lines.map((l) => ({ productId: l.id, name: l.name, price: l.price, qty: l.qty, ...(l.clearance ? { clearance: true } : {}) })),
        discount,
      });
    // Payment succeeded → the offers held for this invoice become "Đã dùng"
    if (applied.length > 0) actions.finalizeInvoiceOffers({ invoiceId: inv, offerIds: applied.map((o) => o.id) });
    if (!member || subtotal === 0) {
      setResult({ kind: "guest", ...bill, ...(member ? { memberName: member.name } : {}) });
      return;
    }
    actions.logEvent("UC-01 B4", `POS gửi giao dịch (mã ${member.memberCode}, thanh toán ${formatVND(amount)}) sang Loyalty`);
    if (state.settings.loyaltyOffline) {
      setProcessing({ label: "Đang chờ Loyalty phản hồi…", countdown: LOYALTY_TIMEOUT_MS / 1000 });
      await new Promise((r) => setTimeout(r, LOYALTY_TIMEOUT_MS));
      actions.queuePurchase({ customerId: member.id, invoiceId: inv, amount, ...(discount ? { discount } : {}) });
      setProcessing(null);
      setResult({ kind: "queued", ...bill, customerName: member.name });
      return;
    }
    setProcessing({ label: "Loyalty đang tính điểm…" });
    await new Promise((r) => setTimeout(r, 700));
    const outcome = actions.purchase({ customerId: member.id, invoiceId: inv, amount, ...(discount ? { discount } : {}) });
    setProcessing(null);
    setResult({ kind: "earned", ...bill, outcome });
  }

  function newTransaction() {
    setResult(null);
    setCart({});
    setApplied([]);
    setScanNote(null);
    clearMember();
  }

  return (
    <div className="@container flex h-full flex-col overflow-hidden rounded-3xl bg-pos text-pos-foreground shadow-elevated">
      {/* Header */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-pos-border px-4 py-3 max-sm:grid-cols-1 sm:flex sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent font-display text-sm font-extrabold text-accent-foreground">POS</div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold leading-tight">MLS POS · Chi nhánh Quận 1</p>
            <p className="text-xs text-pos-foreground/60">Thu ngân: Phạm Minh An · Quầy 02</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="pos" onClick={() => setSummaryOpen(true)}>
          <BarChart3 /> Doanh số hôm nay
        </Button>
        <Button size="sm" variant="posAccent" onClick={() => setGiftOpen(true)} disabled={!!processing}>
          <Gift /> Đổi quà bằng voucher
        </Button>
        <Button size="sm" variant="pos" onClick={() => setReturnOpen(true)} disabled={!!processing}>
          <Undo2 /> Trả hàng
        </Button>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
            state.settings.loyaltyOffline ? "bg-destructive/10 text-destructive" : "bg-secondary text-primary",
          )}
        >
          {state.settings.loyaltyOffline ? <CloudOff className="size-3.5" /> : <span className="size-2 rounded-full bg-success" />}
          Loyalty {state.settings.loyaltyOffline ? "mất kết nối" : "trực tuyến"}
        </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex gap-1 px-5 pt-3">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1">
            <div className={cn("h-1 rounded-full", i <= step ? "bg-accent" : "bg-pos-border")} />
            <p className={cn("mt-1 text-[11px]", i <= step ? "text-pos-foreground" : "text-pos-foreground/40")}>
              {i + 1}. {s}
            </p>
          </div>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-5 @3xl:grid-cols-[1fr_340px]">
        {/* Products */}
        <div ref={productListRef} className="min-h-0 overflow-y-auto scrollbar-none">
          <form
            className="mb-3 rounded-2xl border border-pos-border bg-pos-muted p-3"
            onSubmit={(e) => {
              e.preventDefault();
              scanBarcode();
            }}
          >
            <label htmlFor="pos-barcode" className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">
              <ScanBarcode className="size-3.5" /> Quét mã vạch sản phẩm
            </label>
            <div className="flex gap-2">
              <Input
                id="pos-barcode"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Quét hoặc nhập mã vạch rồi nhấn Enter"
                inputMode="numeric"
                autoComplete="off"
                disabled={!!result || !!processing}
                className={cn(posInput, "font-mono")}
              />
              <Button type="submit" variant="posAccent" disabled={!barcode.trim() || !!result || !!processing}>
                Thêm
              </Button>
            </div>
            {scanNote && (
              <p role="status" className={cn("mt-2 text-xs", scanNote.ok ? "text-success" : "font-medium text-destructive")}>
                {scanNote.text}
              </p>
            )}
          </form>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">Sản phẩm</p>
              <span className="text-[11px] tabular text-muted-foreground">
                {catalogPage.start}–{catalogPage.end}/{catalogPage.total}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sắp xếp</span>
              <Select value={sortOption} onValueChange={(value) => {
                if (isProductSortOption(value)) {
                  setSortOption(value);
                  goToCatalogPage(1);
                }
              }}>
                <SelectTrigger className="h-8 w-40 text-xs" aria-label="Sắp xếp sản phẩm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRODUCT_SORT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div role="group" aria-label="Danh mục sản phẩm" className="mb-3 flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={categoryFilter === "all" ? "posAccent" : "pos"}
              aria-pressed={categoryFilter === "all"}
              onClick={() => changeCategory("all")}
              className="h-8 whitespace-normal"
            >
              Tất cả
            </Button>
            {PRODUCT_CATEGORIES.map((category) => (
              <Button
                key={category}
                type="button"
                size="sm"
                variant={categoryFilter === category ? "posAccent" : "pos"}
                aria-pressed={categoryFilter === category}
                onClick={() => changeCategory(category)}
                className="h-auto min-h-8 whitespace-normal text-left"
              >
                {category}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @5xl:grid-cols-4">
            {catalogPage.items.map((p) => {
              const onHand = stock.get(p.id) ?? 0;
              const inCart = cart[p.id] ?? 0;
              const soldOut = onHand === 0;
              return (
                <Button
                  key={p.id}
                  variant="outline"
                  onClick={() => changeQty(p.id, 1)}
                  disabled={soldOut || inCart >= onHand || !!result || !!processing}
                  aria-label={`${p.name} — ${soldOut ? "hết hàng" : `còn ${onHand}`}`}
                  className={cn(
                    "group relative block h-auto whitespace-normal rounded-2xl p-3 text-left text-card-foreground transition hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 hover:text-foreground",
                    CATEGORY_TINT[p.category] ?? "border-border bg-pos-muted",
                    inCart > 0 && "border-primary bg-primary/10 ring-2 ring-primary",
                    soldOut ? "disabled:opacity-40 disabled:grayscale" : inCart >= onHand ? "disabled:opacity-100" : "disabled:opacity-50",
                  )}
                >
                  <span className="text-2xl">{p.emoji}</span>
                  <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
                  <p className="mt-1 min-h-8 line-clamp-2 text-xs text-muted-foreground">{p.category}</p>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-display text-sm font-bold text-primary tabular">{formatVND(p.price)}</span>
                    <span className={cn("text-xs font-semibold tabular", soldOut ? "text-destructive" : onHand <= 5 ? "text-accent" : "text-muted-foreground")}>
                      {soldOut ? "Hết hàng" : `Còn ${onHand}`}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground">{p.barcode}</p>
                  {inCart > 0 && (
                    <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {inCart}
                    </span>
                  )}
                </Button>
              );
            })}
          </div>
          {catalogPage.pageCount > 1 && (
            <nav aria-label="Phân trang sản phẩm" className="mt-4 flex flex-wrap items-center justify-center gap-1.5 border-t border-pos-border pt-3">
              <Button
                type="button"
                size="sm"
                variant="pos"
                className="size-8 px-0"
                aria-label="Trang trước"
                disabled={catalogPage.page === 1}
                onClick={() => goToCatalogPage(catalogPage.page - 1)}
              >
                <ChevronLeft />
              </Button>
              {Array.from({ length: catalogPage.pageCount }, (_, index) => index + 1).map((pageNumber) => (
                <Button
                  key={pageNumber}
                  type="button"
                  size="sm"
                  variant={catalogPage.page === pageNumber ? "posAccent" : "pos"}
                  className="size-8 px-0 text-xs"
                  aria-label={`Trang ${pageNumber}`}
                  aria-current={catalogPage.page === pageNumber ? "page" : undefined}
                  onClick={() => goToCatalogPage(pageNumber)}
                >
                  {pageNumber}
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant="pos"
                className="size-8 px-0"
                aria-label="Trang sau"
                disabled={catalogPage.page === catalogPage.pageCount}
                onClick={() => goToCatalogPage(catalogPage.page + 1)}
              >
                <ChevronRight />
              </Button>
              <span className="ml-1 text-[11px] text-muted-foreground">
                {catalogPage.page}/{catalogPage.pageCount}
              </span>
            </nav>
          )}
        </div>

        {/* Order panel */}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto scrollbar-none">
          {/* Member block */}
          <div className="rounded-2xl border border-pos-border bg-pos-muted p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">
              <UserRound className="size-3.5" /> Khách hàng Loyalty
            </p>

            {member ? (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{member.name}</p>
                    <p className="text-xs text-pos-foreground/60">
                      {member.memberCode} · {member.phone}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <TierBadge tier={member.tier} />
                      <span className={cn("text-xs tabular", member.balance < 0 ? "font-semibold text-accent" : "text-pos-foreground/80")}>
                        {formatPoints(member.balance)} điểm
                      </span>
                    </div>
                  </div>
                  <button onClick={clearMember} disabled={!!result || !!processing} className="text-pos-foreground/50 hover:text-pos-foreground" aria-label="Bỏ chọn khách">
                    <X className="size-4" />
                  </button>
                </div>
                <p className="text-[11px] text-pos-foreground/60">
                  Kỳ này: {member.cycleOrders} đơn hợp lệ · {formatVND(member.cycleSpend)}
                </p>
                {member.balance < 0 && <p className="text-[11px] text-accent">Số dư âm do trả hàng — điểm của hoá đơn này sẽ bù phần âm trước.</p>}
                {/* BR-26 — staff can set/change birthday */}
                {editBirthday === null ? (
                  <button
                    onClick={() => setEditBirthday(member.birthday ?? "")}
                    className="flex items-center gap-1.5 text-xs text-pos-foreground/70 hover:text-pos-foreground"
                  >
                    <CakeSlice className="size-3.5" />
                    {member.birthday ? `Sinh nhật ${formatDate(`${member.birthday}T12:00:00+07:00`)}` : "Chưa có ngày sinh"}
                    <Pencil className="size-3" />
                  </button>
                ) : (
                  <div className="flex gap-1.5">
                    <Input
                      type="date"
                      aria-label="Ngày sinh khách hàng"
                      value={editBirthday}
                      max={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setEditBirthday(e.target.value)}
                      className={cn(posInput, "h-8 text-xs")}
                    />
                    <Button
                      size="sm"
                      variant="posAccent"
                      disabled={!editBirthday}
                      onClick={() => {
                        actions.updateBirthday(member.id, editBirthday);
                        setEditBirthday(null);
                      }}
                    >
                      Lưu
                    </Button>
                    <Button size="sm" variant="pos" onClick={() => setEditBirthday(null)}>
                      Huỷ
                    </Button>
                  </div>
                )}
              </div>
            ) : lookup === "guest" ? (
              <div className="flex items-center justify-between text-sm">
                <span className="text-pos-foreground/70">Khách lẻ — không tích điểm</span>
                <button onClick={clearMember} className="text-xs text-accent underline">
                  Đổi
                </button>
              </div>
            ) : lookup === "register" ? (
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitRegister();
                }}
              >
                <p className="text-sm font-medium">Đăng ký thành viên tại quầy</p>
                <Input value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="Số điện thoại *" inputMode="numeric" aria-label="Số điện thoại" className={posInput} />
                <Input value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Họ và tên khách hàng *" aria-label="Họ và tên" className={posInput} />
                <label className="block text-[11px] text-pos-foreground/60">
                  Ngày sinh (tuỳ chọn — để nhận coupon sinh nhật)
                  <Input
                    type="date"
                    value={regBirthday}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setRegBirthday(e.target.value)}
                    className={cn(posInput, "mt-1")}
                  />
                </label>
                <label className="flex items-start gap-2 text-[11px] leading-snug text-pos-foreground/80">
                  <Checkbox checked={regConsent} onCheckedChange={(v) => setRegConsent(v === true)} aria-label="Khách đồng ý chính sách bảo vệ dữ liệu cá nhân" className="mt-0.5" />
                  <span>Khách đã được thông báo và đồng ý với chính sách bảo vệ dữ liệu cá nhân của MLS *</span>
                </label>
                {regError && (
                  <div role="alert" className="rounded-xl border border-accent/40 bg-accent/10 p-2 text-xs">
                    <p>{regError.reason === "duplicate" && regError.existing ? `${REG_ERR.duplicate} Tài khoản: ${regError.existing.name} (${regError.existing.memberCode}).` : REG_ERR[regError.reason]}</p>
                    {regError.existing && (
                      <button type="button" className="mt-1 font-semibold text-primary underline" onClick={() => { if (regError.existing) select(regError.existing, "UC-03 EF-01"); }}>
                        Tra cứu tài khoản hiện có
                      </button>
                    )}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button type="submit" size="sm" variant="posAccent" className="flex-1" disabled={regBusy}>
                    {regBusy ? <Loader2 className="animate-spin" /> : <UserPlus />}
                    {regError?.reason === "system_error" ? "Thử lại" : "Đăng ký"}
                  </Button>
                  <Button type="button" size="sm" variant="pos" onClick={() => setLookup("idle")}>
                    Huỷ
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    doLookup();
                  }}
                >
                  <Input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setLookup("idle");
                      setCandidates([]);
                      setVerifyId(null);
                    }}
                    placeholder="SĐT, mã thành viên hoặc tên"
                    aria-label="Tra cứu khách hàng"
                    className={posInput}
                  />
                  <Button type="submit" size="icon" variant="pos" aria-label="Tra cứu">
                    <Search />
                  </Button>
                </form>
                {identifierMatches.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-pos-border p-2" aria-label="Kết quả tìm khách hàng">
                    <p className="text-[11px] text-pos-foreground/60">Khách hàng khớp với SĐT hoặc mã thành viên</p>
                    {identifierMatches.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-pos p-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{c.name}</p>
                          <p className="truncate text-[11px] text-pos-foreground/60">{c.memberCode} · {maskPhone(c.phone)}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <TierBadge tier={c.tier} className="text-[9px]" />
                            <span className="text-[11px] tabular text-pos-foreground/70">{formatPoints(c.balance)} điểm</span>
                          </div>
                        </div>
                        <Button type="button" size="sm" variant="posAccent" onClick={() => select(c, "UC-01 AF-03")}>
                          Chọn
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button size="sm" variant="pos" className="flex-1" onClick={scanQr} disabled={!activeApp} title={activeApp ? `Quét QR của ${activeApp.name}` : "Chưa có khách đăng nhập app"}>
                    <QrCode /> Quét QR trên app
                  </Button>
                  <Button size="sm" variant="pos" onClick={() => setLookup("guest")}>
                    Khách lẻ
                  </Button>
                </div>
                <Button size="sm" variant="pos" className="w-full" onClick={openRegister}>
                  <UserPlus /> Đăng ký thành viên mới
                </Button>

                {lookup === "candidates" && (
                  <div className="space-y-1.5 rounded-xl border border-pos-border p-2">
                    <p className="text-[11px] text-pos-foreground/60">Khách quên mã — chọn đúng người và xác thực 3 số cuối SĐT</p>
                    {candidates.map((c) => (
                      <div key={c.id} className="rounded-lg bg-pos p-2">
                        <button className="flex w-full items-center justify-between text-left text-sm" onClick={() => { setVerifyId(c.id); setVerifyDigits(""); setVerifyError(false); }}>
                          <span>
                            {c.name}
                            <span className="block text-[11px] text-pos-foreground/50">{maskPhone(c.phone)}</span>
                          </span>
                          <TierBadge tier={c.tier} className="text-[9px]" />
                        </button>
                        {verifyId === c.id && (
                          <form
                            className="mt-2 flex gap-1.5"
                            onSubmit={(e) => {
                              e.preventDefault();
                              confirmVerify(c);
                            }}
                          >
                            <Input
                              autoFocus
                              value={verifyDigits}
                              onChange={(e) => setVerifyDigits(e.target.value.replace(/\D/g, "").slice(0, 3))}
                              placeholder="3 số cuối SĐT"
                              aria-label="3 số cuối số điện thoại"
                              inputMode="numeric"
                              className={cn(posInput, "h-8 text-xs")}
                            />
                            <Button type="submit" size="sm" variant="posAccent" disabled={verifyDigits.length < 3}>
                              <ShieldCheck /> Chọn
                            </Button>
                          </form>
                        )}
                        {verifyId === c.id && verifyError && <p className="mt-1 text-[11px] text-accent">Không khớp — hỏi lại khách.</p>}
                      </div>
                    ))}
                  </div>
                )}

                {lookup === "notfound" && (
                  <div className="rounded-xl border border-accent/40 bg-accent/10 p-2.5">
                    <p className="text-sm">Khách chưa là thành viên Loyalty.</p>
                    <Button size="sm" variant="posAccent" className="mt-2 w-full" onClick={openRegister}>
                      <UserPlus /> Mời đăng ký nhanh
                    </Button>
                  </div>
                )}
                <p className="text-[11px] text-pos-foreground/40">Thử: 0901234567 (Vàng) · 0912345678 (Kim cương) · 0938765432 (số dư âm) · tên “Khoa”</p>
              </div>
            )}
          </div>

          {/* Cart */}
          <div className="flex min-h-[260px] flex-1 flex-col rounded-2xl border border-pos-border bg-pos-muted p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">
              <ShoppingBag className="size-3.5" /> Hoá đơn #{invoiceId}
            </p>
            <div className="min-h-[60px] flex-1 space-y-1.5 overflow-y-auto scrollbar-none">
              {lines.length === 0 && <p className="py-4 text-center text-sm text-pos-foreground/40">Quét mã vạch hoặc chạm sản phẩm để thêm vào hoá đơn</p>}
              {lines.map((l) => (
                <div key={l.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{l.name}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => changeQty(l.id, -1)} disabled={!!result} className="grid size-6 place-items-center rounded-md bg-pos-border" aria-label="Giảm">
                      <Minus className="size-3" />
                    </button>
                    <span className="w-5 text-center tabular">{l.qty}</span>
                    <button onClick={() => changeQty(l.id, 1)} disabled={!!result || l.qty >= (stock.get(l.id) ?? 0)} className="grid size-6 place-items-center rounded-md bg-pos-border disabled:opacity-40" aria-label="Tăng" title={l.qty >= (stock.get(l.id) ?? 0) ? "Đã hết số lượng trong kho" : undefined}>
                      <Plus className="size-3" />
                    </button>
                  </div>
                  <span className="w-20 text-right tabular text-pos-foreground/80">{formatVND(l.price * l.qty)}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Xóa ${l.name} khỏi hoá đơn`}
                    title={`Xóa ${l.name} khỏi hoá đơn`}
                    onClick={() => changeQty(l.id, -l.qty)}
                    disabled={!!result || !!processing}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
            {/* UC-10 — offers applied to this invoice */}
            <div className="mt-3 space-y-1.5 border-t border-pos-border pt-3">
              {applied.map((o) => (
                <div key={o.id} className="flex items-center gap-2 rounded-lg bg-pos px-2 py-1.5 text-sm">
                  {o.kind === "voucher" ? <Gift className="size-4 shrink-0 text-accent" /> : <Ticket className="size-4 shrink-0 text-accent" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.kind === "voucher" ? `Quà tặng: ${o.giftProduct ?? o.name}` : `Coupon: ${o.name}`}</span>
                    <span className="block truncate text-[11px] text-pos-foreground/50">
                      {o.code}
                      {o.kind === "coupon" && o.discount ? ` · ${formatDiscount(o.discount)}` : " · trao quà cho khách"}
                      {" · đang giữ cho hoá đơn"}
                      {o.customerId !== member?.id ? ` · của ${state.customers.find((c) => c.id === o.customerId)?.name ?? "khách khác"}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 tabular text-pos-foreground/80">{o.kind === "coupon" ? `−${formatVND(discount)}` : "0đ"}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Gỡ ${o.kind === "voucher" ? "voucher" : "coupon"} ${o.name} khỏi hoá đơn`}
                    title={`Gỡ ${o.kind === "voucher" ? "voucher" : "coupon"} khỏi hoá đơn`}
                    onClick={() => removeAppliedOffer(o)}
                    disabled={!!result || !!processing}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              {belowCouponMin && coupon && (
                <p role="alert" className="text-[11px] text-accent">
                  Coupon chỉ áp dụng cho hoá đơn từ {formatVND(coupon.minOrder ?? 0)} — thêm sản phẩm hoặc gỡ coupon.
                </p>
              )}
              <Button size="sm" variant="pos" className="w-full" onClick={() => setScanOpen(true)} disabled={!member || !!result || !!processing}>
                <QrCode /> Quét QR voucher / coupon
              </Button>
            </div>
            <div className="mt-3 space-y-1 border-t border-pos-border pt-3">
              {discount > 0 && (
                <>
                  <div className="flex justify-between text-sm text-pos-foreground/60">
                    <span>Tạm tính</span>
                    <span className="tabular">{formatVND(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-pos-foreground/60">
                    <span>Giảm giá coupon</span>
                    <span className="tabular text-accent">−{formatVND(discount)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-sm text-pos-foreground/60">Tổng thanh toán</span>
                <span className="font-display text-xl font-bold tabular">{formatVND(total)}</span>
              </div>
              {estimate !== null && subtotal > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-pos-foreground/60">
                    Điểm dự kiến ({formatPoints(state.settings.earnRate)}đ = 1 điểm{discount > 0 ? ", tính trên tiền thanh toán" : ""})
                  </span>
                  <span className="shrink-0 font-semibold text-primary tabular">+{formatPoints(estimate)}</span>
                </div>
              )}
            </div>
            <Button variant="posAccent" size="xl" className="mt-3 w-full" disabled={!canPay} onClick={pay}>
              {processing ? (
                <>
                  <Loader2 className="animate-spin" />
                  {processing.label}
                  {processing.countdown ? ` ${processing.countdown}s` : ""}
                </>
              ) : (
                <>
                  <Receipt /> Hoàn tất thanh toán
                </>
              )}
            </Button>
            {!member && lookup !== "guest" && (subtotal > 0 || applied.length > 0) && (
              <p className="mt-2 text-center text-[11px] text-pos-foreground/50">Nhận diện khách hàng hoặc chọn “Khách lẻ” để thanh toán</p>
            )}
          </div>
        </div>
      </div>

      <RegisteredDialog customer={registered} onClose={() => setRegistered(null)} />
      <PosResultDialog result={result} onClose={newTransaction} />
      <ReturnDialog
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        onExchange={(id) => {
          const c = state.customers.find((x) => x.id === id);
          if (c && !result) select(c, "UC-07 AF-06");
        }}
      />
      <SalesSummaryDialog open={summaryOpen} onClose={() => setSummaryOpen(false)} />
      <GiftVoucherDialog open={giftOpen} onClose={() => setGiftOpen(false)} />
      <ScanOfferDialog
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        invoiceId={invoiceId}
        customerId={memberId}
        subtotal={subtotal}
        applied={applied}
        onApplied={(o) => setApplied((a) => [...a, o])}
      />
    </div>
  );
}

function RegisteredDialog({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  return (
    <Dialog open={!!customer} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        {customer && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-success" /> Đăng ký thành viên thành công
              </DialogTitle>
            </DialogHeader>
            <div className="flex items-center gap-4 rounded-2xl bg-muted p-4">
              <div className="rounded-xl bg-background p-1.5">
                <FauxQr value={customer.memberCode} className="size-24" />
              </div>
              <div className="space-y-1">
                <p className="font-semibold">{customer.name}</p>
                <p className="font-mono text-sm font-bold tracking-wider">{customer.memberCode}</p>
                <p className="text-xs text-muted-foreground">SĐT: {customer.phone}</p>
                <div className="flex items-center gap-2">
                  <TierBadge tier={customer.tier} className="text-[9px]" />
                  <span className="text-xs tabular">0 điểm</span>
                </div>
              </div>
            </div>
            {!customer.birthday && <p className="text-xs text-muted-foreground">Khách chưa khai báo ngày sinh — sẽ không thấy coupon sinh nhật cho tới khi nhân viên cập nhật.</p>}
            <Button onClick={onClose} className="w-full">
              Tiếp tục thanh toán
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PosResultDialog({ result, onClose }: { result: Result | null; onClose: () => void }) {
  return (
    <Dialog open={!!result} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        {result?.kind === "earned" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-success" /> Thanh toán & tích điểm thành công
              </DialogTitle>
            </DialogHeader>
            <div className="relative overflow-hidden rounded-2xl bg-brand p-5 text-center text-primary-foreground">
              <p className="text-sm opacity-80">{result.outcome.customer.name} nhận được</p>
              <p className="animate-pop font-display text-5xl font-extrabold tabular">+{formatPoints(result.outcome.points)}</p>
              <p className="text-sm opacity-80">điểm thưởng</p>
            </div>
            <dl className="space-y-1.5 text-sm">
              <Row label="Hoá đơn" value={`#${result.invoiceId}`} />
              <BillRows bill={result} />
              <Row label={result.discount > 0 ? "Điểm (trên tiền thanh toán, làm tròn xuống)" : "Điểm (làm tròn xuống)"} value={`${formatPoints(result.outcome.points)} điểm`} />
              <Row
                label="Tiến trình hạng kỳ này"
                value={`${result.outcome.customer.cycleOrders} đơn · ${formatVND(result.outcome.customer.cycleSpend)}`}
              />
              {!result.outcome.countedOrder && !result.outcome.lateForCycle && !result.outcome.duplicate && (
                <p className="text-xs text-muted-foreground">Hoá đơn dưới mức tối thiểu nên không tính là một đơn hợp lệ; chi tiêu và điểm vẫn được cộng.</p>
              )}
              {result.outcome.coveredNegative > 0 && <Row label="Bù vào số dư âm" value={`${formatPoints(result.outcome.coveredNegative)} điểm`} />}
              <Row label="Số dư mới" value={`${formatPoints(result.outcome.customer.balance)} điểm`} strong />
            </dl>
            {result.outcome.tierUpgradedTo && (
              <div className="rounded-xl bg-tier-gold p-3 text-sm font-medium text-tier-gold-foreground">
                🎉 Khách hàng vừa lên hạng {tierLabel(result.outcome.tierUpgradedTo)}!
              </div>
            )}
            <p className="text-xs text-muted-foreground">Thông báo tích điểm đã được gửi tới app của khách.</p>
          </>
        )}
        {result?.kind === "queued" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CloudOff className="size-5 text-warning-foreground" /> Thanh toán hoàn tất — điểm chờ đồng bộ
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Hệ thống Loyalty không phản hồi sau 3 giây. Giao dịch bán hàng <b className="text-foreground">vẫn hoàn tất</b>; hoá đơn #{result.invoiceId} (
              {formatVND(result.amount)}) của {result.customerName} đã vào hàng đợi và sẽ được cộng điểm bù khi Loyalty hoạt động lại.
            </p>
            {result.offers.length > 0 && (
              <dl className="space-y-1.5 text-sm">
                <BillRows bill={result} />
              </dl>
            )}
            <div className="rounded-xl border border-dashed border-warning bg-warning/15 p-3 text-xs text-warning-foreground">
              Dùng nút “Khôi phục & đồng bộ” ở trang Quản trị để mô phỏng Loyalty hoạt động trở lại.
            </div>
          </>
        )}
        {result?.kind === "guest" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-success" /> Thanh toán thành công
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Hoá đơn #{result.invoiceId} — {formatVND(result.amount)}.{" "}
              {result.memberName ? `Hoá đơn không có sản phẩm mua nên ${result.memberName} không phát sinh điểm thưởng.` : "Khách lẻ nên không phát sinh điểm thưởng."}
            </p>
            {result.offers.length > 0 && (
              <dl className="space-y-1.5 text-sm">
                <BillRows bill={result} />
              </dl>
            )}
          </>
        )}
        <Button onClick={onClose} className="w-full">
          Giao dịch mới
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function BillRows({ bill }: { bill: Bill }) {
  const coupon = bill.offers.find((o) => o.kind === "coupon");
  const gifts = bill.offers.filter((o) => o.kind === "voucher");
  return (
    <>
      {bill.discount > 0 && <Row label="Tạm tính" value={formatVND(bill.subtotal)} />}
      {coupon && <Row label={`Coupon ${coupon.name}`} value={`−${formatVND(bill.discount)}`} />}
      <Row label="Khách thanh toán" value={formatVND(bill.amount)} />
      {gifts.map((g) => (
        <Row key={g.id} label="Trao quà (voucher)" value={g.giftProduct ?? g.name} />
      ))}
      {bill.offers.length > 0 && <p className="text-xs text-muted-foreground">Ưu đãi đã chuyển “Đã dùng” trong app của khách.</p>}
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular", strong && "font-bold")}>{value}</dd>
    </div>
  );
}
