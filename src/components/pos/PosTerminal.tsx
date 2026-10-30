import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CloudOff,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatPoints, formatVND } from "@/lib/format";
import { calcEarnedPoints, findCustomer, LOYALTY_TIMEOUT_MS, tierName, type EarnOutcome } from "@/lib/loyalty/engine";
import { PRODUCTS } from "@/lib/loyalty/seed";
import { useLoyalty } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

type LookupState = "idle" | "found" | "notfound" | "guest" | "register";
type Result =
  | { kind: "earned"; invoiceId: string; amount: number; outcome: EarnOutcome }
  | { kind: "queued"; invoiceId: string; amount: number; customerName: string }
  | { kind: "guest"; invoiceId: string; amount: number };

const STEPS = ["Nhận diện KH", "Giỏ hàng", "Thanh toán", "Cộng điểm"];

export function PosTerminal() {
  const { state, actions } = useLoyalty();
  const [query, setQuery] = useState("");
  const [lookup, setLookup] = useState<LookupState>("idle");
  const [memberId, setMemberId] = useState<string | null>(null);
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regError, setRegError] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [processing, setProcessing] = useState<null | { label: string; countdown?: number }>(null);
  const [result, setResult] = useState<Result | null>(null);

  const member = memberId ? state.customers.find((c) => c.id === memberId) ?? null : null;
  const lines = PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, qty: cart[p.id] }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const estimate = member
    ? calcEarnedPoints(total, state.settings.earnRate, member.tier === "vip", state.settings.vipPromoActive)
    : null;

  const step = result ? 3 : processing ? 2 : lines.length > 0 && (member || lookup === "guest") ? 2 : member || lookup === "guest" ? 1 : 0;

  const invoiceId = useMemo(
    () => `A${1400 + state.transactions.filter((t) => t.invoiceId).length + state.queue.length}`,
    [state.transactions, state.queue],
  );

  useEffect(() => {
    if (!processing?.countdown) return;
    const t = setTimeout(() => setProcessing((p) => (p?.countdown ? { ...p, countdown: p.countdown - 1 } : p)), 1000);
    return () => clearTimeout(t);
  }, [processing]);

  function doLookup(q = query) {
    const found = findCustomer(state, q);
    if (found) {
      setMemberId(found.id);
      setLookup("found");
      actions.logEvent("FR-09", `Tra cứu "${q}" → ${found.name} (${found.memberCode}), hạng ${tierName(found.tier)}, ${formatPoints(found.balance)} điểm`);
    } else {
      setMemberId(null);
      setLookup("notfound");
      setRegPhone(q.replace(/\D/g, ""));
      actions.logEvent("UC-01 AF-01", `Không tìm thấy "${q}" — mời khách đăng ký thành viên`, "warn");
    }
  }

  function scanQr() {
    const active = state.customers.find((c) => c.id === state.activeCustomerId);
    if (!active) return;
    setQuery(active.memberCode);
    doLookup(active.memberCode);
  }

  function submitRegister() {
    const res = actions.register(regPhone, regName);
    if (res.ok) {
      setMemberId(res.customer.id);
      setLookup("found");
      setQuery(res.customer.phone);
      setRegError(null);
      setRegName("");
    } else {
      setRegError(
        res.reason === "duplicate"
          ? `Số điện thoại đã được đăng ký bởi ${res.existing?.name}. Hãy tra cứu tài khoản hiện có.`
          : res.reason === "invalid_phone"
            ? "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0."
            : "Vui lòng nhập họ tên khách hàng.",
      );
    }
  }

  function clearMember() {
    setMemberId(null);
    setLookup("idle");
    setQuery("");
  }

  function changeQty(id: string, delta: number) {
    setCart((c) => {
      const q = Math.max(0, (c[id] ?? 0) + delta);
      const next = { ...c, [id]: q };
      if (q === 0) delete next[id];
      return next;
    });
  }

  async function pay() {
    const amount = total;
    const inv = invoiceId;
    actions.logEvent("UC-01 B3", `POS thanh toán thành công hoá đơn #${inv} — ${formatVND(amount)}`);
    if (!member) {
      setResult({ kind: "guest", invoiceId: inv, amount });
      return;
    }
    actions.logEvent("UC-01 B4", `POS gửi giao dịch (mã ${member.memberCode}, ${formatVND(amount)}) sang Loyalty`);
    if (state.settings.loyaltyOffline) {
      setProcessing({ label: "Đang chờ Hệ thống Loyalty phản hồi…", countdown: LOYALTY_TIMEOUT_MS / 1000 });
      await new Promise((r) => setTimeout(r, LOYALTY_TIMEOUT_MS));
      actions.queuePurchase({ customerId: member.id, invoiceId: inv, amount });
      setProcessing(null);
      setResult({ kind: "queued", invoiceId: inv, amount, customerName: member.name });
      return;
    }
    setProcessing({ label: "Loyalty đang tính điểm…" });
    await new Promise((r) => setTimeout(r, 700));
    const outcome = actions.purchase({ customerId: member.id, invoiceId: inv, amount });
    actions.setActiveCustomer(member.id);
    setProcessing(null);
    setResult({ kind: "earned", invoiceId: inv, amount, outcome });
  }

  function newTransaction() {
    setResult(null);
    setCart({});
    clearMember();
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl bg-pos text-pos-foreground shadow-elevated">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-pos-border px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-xl bg-accent font-display text-sm font-extrabold text-accent-foreground">
            POS
          </div>
          <div>
            <p className="font-display text-base font-bold leading-tight">MLS POS · Chi nhánh Quận 1</p>
            <p className="text-xs text-pos-foreground/60">Thu ngân: Phạm Minh An · Quầy 02</p>
          </div>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
            state.settings.loyaltyOffline ? "bg-destructive/20 text-destructive-foreground" : "bg-success/20 text-success-foreground",
          )}
        >
          {state.settings.loyaltyOffline ? <CloudOff className="size-3.5" /> : <span className="size-2 rounded-full bg-success" />}
          Loyalty {state.settings.loyaltyOffline ? "mất kết nối" : "trực tuyến"}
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

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-5 lg:grid-cols-[1fr_320px]">
        {/* Products */}
        <div className="min-h-0 overflow-y-auto scrollbar-none">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">Sản phẩm</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {PRODUCTS.map((p) => (
              <button
                key={p.id}
                onClick={() => changeQty(p.id, 1)}
                disabled={!!result || !!processing}
                className="group relative rounded-2xl border border-pos-border bg-pos-muted p-3 text-left transition hover:-translate-y-0.5 hover:border-accent disabled:opacity-50"
              >
                <span className="text-2xl">{p.emoji}</span>
                <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
                <p className="mt-1 text-xs text-pos-foreground/60">{p.category}</p>
                <p className="mt-1 font-display text-sm font-bold text-accent tabular">{formatVND(p.price)}</p>
                {cart[p.id] && (
                  <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                    {cart[p.id]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Order panel */}
        <div className="flex min-h-0 flex-col gap-3">
          {/* Member block */}
          <div className="rounded-2xl border border-pos-border bg-pos-muted p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">
              <UserRound className="size-3.5" /> Khách hàng Loyalty
            </p>

            {member ? (
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{member.name}</p>
                  <p className="text-xs text-pos-foreground/60">
                    {member.memberCode} · {member.phone}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <TierBadge tier={member.tier} />
                    <span className="text-xs tabular text-pos-foreground/80">{formatPoints(member.balance)} điểm</span>
                  </div>
                </div>
                <button onClick={clearMember} disabled={!!result} className="text-pos-foreground/50 hover:text-pos-foreground" aria-label="Bỏ chọn khách">
                  <X className="size-4" />
                </button>
              </div>
            ) : lookup === "guest" ? (
              <div className="flex items-center justify-between text-sm">
                <span className="text-pos-foreground/70">Khách lẻ — không tích điểm</span>
                <button onClick={clearMember} className="text-xs text-accent underline">Đổi</button>
              </div>
            ) : lookup === "register" ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">Đăng ký nhanh (UC-03)</p>
                <Input
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Số điện thoại"
                  inputMode="numeric"
                  className="border-pos-border bg-pos text-pos-foreground placeholder:text-pos-foreground/40"
                />
                <Input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Họ và tên khách hàng"
                  className="border-pos-border bg-pos text-pos-foreground placeholder:text-pos-foreground/40"
                />
                {regError && <p className="text-xs text-accent">{regError}</p>}
                <div className="flex gap-2">
                  <Button size="sm" variant="posAccent" className="flex-1" onClick={submitRegister}>
                    Xác nhận đăng ký
                  </Button>
                  <Button size="sm" variant="pos" onClick={() => setLookup("notfound")}>
                    Huỷ
                  </Button>
                </div>
              </div>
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
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="SĐT hoặc mã thành viên"
                    className="border-pos-border bg-pos text-pos-foreground placeholder:text-pos-foreground/40"
                  />
                  <Button type="submit" size="icon" variant="pos" aria-label="Tra cứu">
                    <Search />
                  </Button>
                </form>
                <div className="flex gap-2">
                  <Button size="sm" variant="pos" className="flex-1" onClick={scanQr}>
                    <QrCode /> Quét QR trên app
                  </Button>
                  <Button size="sm" variant="pos" onClick={() => setLookup("guest")}>
                    Khách lẻ
                  </Button>
                </div>
                {lookup === "notfound" && (
                  <div className="rounded-xl border border-accent/40 bg-accent/10 p-2.5">
                    <p className="text-sm">Khách chưa là thành viên Loyalty.</p>
                    <Button size="sm" variant="posAccent" className="mt-2 w-full" onClick={() => setLookup("register")}>
                      <UserPlus /> Mời đăng ký nhanh
                    </Button>
                  </div>
                )}
                <p className="text-[11px] text-pos-foreground/40">Thử: 0901234567 · 0912345678 (VIP) · 0987654321</p>
              </div>
            )}
          </div>

          {/* Cart */}
          <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-pos-border bg-pos-muted p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pos-foreground/50">
              <ShoppingBag className="size-3.5" /> Hoá đơn #{invoiceId}
            </p>
            <div className="min-h-[80px] flex-1 space-y-1.5 overflow-y-auto scrollbar-none">
              {lines.length === 0 && <p className="py-4 text-center text-sm text-pos-foreground/40">Chạm sản phẩm để thêm vào giỏ</p>}
              {lines.map((l) => (
                <div key={l.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{l.name}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => changeQty(l.id, -1)} disabled={!!result} className="grid size-6 place-items-center rounded-md bg-pos-border" aria-label="Giảm">
                      <Minus className="size-3" />
                    </button>
                    <span className="w-5 text-center tabular">{l.qty}</span>
                    <button onClick={() => changeQty(l.id, 1)} disabled={!!result} className="grid size-6 place-items-center rounded-md bg-pos-border" aria-label="Tăng">
                      <Plus className="size-3" />
                    </button>
                  </div>
                  <span className="w-20 text-right tabular text-pos-foreground/80">{formatVND(l.price * l.qty)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 border-t border-pos-border pt-3">
              <div className="flex justify-between">
                <span className="text-sm text-pos-foreground/60">Tổng thanh toán</span>
                <span className="font-display text-xl font-bold tabular">{formatVND(total)}</span>
              </div>
              {estimate && total > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-pos-foreground/60">Điểm dự kiến</span>
                  <span className="flex items-center gap-1 font-semibold text-accent tabular">
                    {estimate.multiplier > 1 && <Sparkles className="size-3.5" />}+{estimate.total}
                    {estimate.multiplier > 1 && <span className="text-xs font-normal">(x2 VIP)</span>}
                  </span>
                </div>
              )}
            </div>
            <Button
              variant="posAccent"
              size="xl"
              className="mt-3 w-full"
              disabled={total === 0 || (!member && lookup !== "guest") || !!processing}
              onClick={pay}
            >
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
            {!member && lookup !== "guest" && total > 0 && (
              <p className="mt-2 text-center text-[11px] text-pos-foreground/50">Nhận diện khách hàng hoặc chọn “Khách lẻ” để thanh toán</p>
            )}
          </div>
        </div>
      </div>

      <PosResultDialog result={result} onClose={newTransaction} />
    </div>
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
              <p className="animate-pop font-display text-5xl font-extrabold tabular">+{result.outcome.points}</p>
              <p className="text-sm opacity-80">điểm thưởng</p>
            </div>
            <dl className="space-y-1.5 text-sm">
              <Row label="Hoá đơn" value={`#${result.invoiceId}`} />
              <Row label="Giá trị" value={formatVND(result.amount)} />
              <Row label="Điểm chuẩn (làm tròn xuống)" value={`${result.outcome.base} điểm`} />
              {result.outcome.multiplier > 1 && <Row label="Ưu đãi VIP" value="x2 điểm" />}
              <Row label="Số dư mới" value={`${formatPoints(result.outcome.customer.balance)} điểm`} strong />
            </dl>
            {result.outcome.tierUpgradedTo && (
              <div className="rounded-xl bg-tier-gold p-3 text-sm font-medium text-tier-gold-foreground">
                🎉 Khách hàng vừa lên hạng {tierName(result.outcome.tierUpgradedTo)}!
              </div>
            )}
            <p className="text-xs text-muted-foreground">Thông báo tích điểm đã được gửi tới app của khách (FR-08).</p>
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
              Hệ thống Loyalty không phản hồi sau 3 giây. Giao dịch bán hàng <b className="text-foreground">vẫn hoàn tất</b>; hoá đơn #
              {result.invoiceId} ({formatVND(result.amount)}) của {result.customerName} đã vào hàng đợi và sẽ được cộng điểm bù khi
              Loyalty hoạt động lại.
            </p>
            <div className="rounded-xl border border-dashed border-warning bg-warning/15 p-3 text-xs text-warning-foreground">
              Dùng nút “Khôi phục & đồng bộ” trong bảng điều khiển để mô phỏng Loyalty hoạt động trở lại.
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
              Hoá đơn #{result.invoiceId} — {formatVND(result.amount)}. Khách lẻ nên không phát sinh điểm thưởng.
            </p>
          </>
        )}
        <Button onClick={onClose} className="w-full">
          Giao dịch mới
        </Button>
      </DialogContent>
    </Dialog>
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
