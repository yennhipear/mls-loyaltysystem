import { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, CalendarClock, CheckCircle2, RefreshCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate, formatPoints, formatTime, formatVND } from "@/lib/format";
import { calcEarnedPoints, cycleById, describeRules, previewTierChanges, tierForProgress, tierLabel, validateEarnRate, validateTierRules, type ConfigError } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { TierRules } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const ADMINS = ["admin.01", "admin.02"];

const ERR: Record<ConfigError, string> = {
  invalid: "Giá trị phải là số nguyên lớn hơn 0.",
  not_increasing: "Cả số đơn và chi tiêu phải tăng dần: Bạc < Vàng < Kim cương (VIP). Vui lòng nhập lại.",
  conflict: "Dữ liệu đã được Admin khác thay đổi. Vui lòng tải lại trước khi lưu.",
  system_error: "Lỗi hệ thống — cấu hình cũ được giữ nguyên. Vui lòng thử lại.",
};

const KEYS = ["silver", "gold", "vip"] as const;
type Draft = Record<(typeof KEYS)[number], { orders: string; spend: string }> & { minOrder: string };
const toDraft = (r: TierRules, minOrder: number): Draft => ({
  silver: { orders: String(r.silver.orders), spend: String(r.silver.spend) },
  gold: { orders: String(r.gold.orders), spend: String(r.gold.spend) },
  vip: { orders: String(r.vip.orders), spend: String(r.vip.spend) },
  minOrder: String(minOrder),
});
const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
const fromDraft = (d: Draft): TierRules => ({
  silver: { orders: num(d.silver.orders), spend: num(d.silver.spend) },
  gold: { orders: num(d.gold.orders), spend: num(d.gold.spend) },
  vip: { orders: num(d.vip.orders), spend: num(d.vip.spend) },
});

/** Admin tab "Điểm & hạng": earn rate (applies at once) and rank rules (apply from the next cycle). */
export function PointsTierConfig() {
  const { state, actions } = useLoyalty();
  const s = state.settings;
  const [actor, setActor] = useState(ADMINS[0]!);
  const savedRules = s.pendingTierRules ?? s.tierRules;
  const savedMin = s.pendingMinOrderValue ?? s.minOrderValue;

  const [rate, setRate] = useState(String(s.earnRate));
  const [rateBase, setRateBase] = useState(s.configVersion);
  const [rateDirty, setRateDirty] = useState(false);
  const [rateMsg, setRateMsg] = useState<ConfigError | "ok" | null>(null);

  const [th, setTh] = useState<Draft>(toDraft(savedRules, savedMin));
  const [thBase, setThBase] = useState(s.configVersion);
  const [thDirty, setThDirty] = useState(false);
  const [thMsg, setThMsg] = useState<ConfigError | "ok" | null>(null);

  // While not editing, follow the latest saved config (also covers hydration and other tabs)
  useEffect(() => {
    if (!rateDirty) {
      setRate(String(s.earnRate));
      setRateBase(s.configVersion);
    }
    if (!thDirty) {
      setTh(toDraft(s.pendingTierRules ?? s.tierRules, s.pendingMinOrderValue ?? s.minOrderValue));
      setThBase(s.configVersion);
    }
  }, [s.configVersion, s.earnRate, s.tierRules, s.pendingTierRules, s.minOrderValue, s.pendingMinOrderValue, rateDirty, thDirty]);

  const rateNum = num(rate);
  const rateErr = validateEarnRate(rateNum);
  const rules = fromDraft(th);
  const minOrder = num(th.minOrder);
  const thErr = validateTierRules(rules, minOrder);
  const preview = thErr ? null : previewTierChanges(state, rules);
  const thChanged = !thErr && (JSON.stringify(rules) !== JSON.stringify(savedRules) || minOrder !== savedMin);
  const cycle = cycleById(s.currentCycleId);

  function afterOwnSave(prevVersion: number, newVersion: number) {
    if (rateBase === prevVersion) setRateBase(newVersion);
    if (thBase === prevVersion) setThBase(newVersion);
  }

  function saveRate() {
    const prev = s.configVersion;
    const res = actions.saveEarnRate({ rate: rateNum, baseVersion: rateBase, actor });
    if (res.ok) {
      setRateDirty(false);
      setRateMsg("ok");
      afterOwnSave(prev, res.state.settings.configVersion);
      toast.success(`Đã lưu tỷ lệ ${formatPoints(rateNum)}đ = 1 điểm`);
    } else setRateMsg(res.reason);
  }

  function saveRules() {
    const prev = s.configVersion;
    const res = actions.saveTierRules({ rules, minOrderValue: minOrder, baseVersion: thBase, actor });
    if (res.ok) {
      setThDirty(false);
      setThMsg("ok");
      afterOwnSave(prev, res.state.settings.configVersion);
      toast.success("Đã lưu điều kiện hạng mới — áp dụng từ kỳ kế tiếp");
    } else setThMsg(res.reason);
  }

  function reload() {
    setRateDirty(false);
    setThDirty(false);
    setRateMsg(null);
    setThMsg(null);
  }

  const edit = (patch: (d: Draft) => Draft) => {
    setTh(patch);
    setThDirty(true);
    setThMsg(null);
  };
  const digits = (v: string) => v.replace(/[^\d-]/g, "");
  const audit = state.log.filter((l) => l.ref === "Cấu hình" && l.actor).slice(0, 6);

  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">Điểm và Hạng thành viên</h2>
          <p className="text-xs text-muted-foreground">
            Kỳ xếp hạng hiện tại: {formatDate(cycle.start.toISOString())} – {formatDate(cycle.end.toISOString())}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Đăng nhập với
          <Select value={actor} onValueChange={setActor}>
            <SelectTrigger className="h-8 w-32 text-xs" aria-label="Tài khoản quản trị">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ADMINS.map((a) => (
                <SelectItem key={a} value={a}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <form
          className="space-y-3 self-start rounded-2xl bg-muted/60 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveRate();
          }}
        >
          <p className="text-sm font-semibold">Tỷ lệ quy đổi điểm</p>
          <p className="text-xs text-muted-foreground">
            Hiện tại: <b className="text-foreground tabular">{formatPoints(s.earnRate)}đ = 1 điểm</b>
          </p>
          <label className="block text-xs text-muted-foreground" htmlFor="earn-rate">
            Số tiền (đ) tương ứng 1 điểm
          </label>
          <div className="flex gap-2">
            <Input
              id="earn-rate"
              inputMode="numeric"
              value={rate}
              onChange={(e) => {
                setRate(digits(e.target.value));
                setRateDirty(true);
                setRateMsg(null);
              }}
              aria-invalid={!!rateErr}
              className="tabular"
            />
            <Button type="submit" disabled={!!rateErr || !rateDirty || rateNum === s.earnRate}>
              <Save /> Lưu
            </Button>
          </div>
          {rateErr ? (
            <p className="text-xs text-destructive">{ERR.invalid}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              VD: khách thanh toán 45.000đ (sau giảm giá, coupon) → <b className="text-foreground">{formatPoints(calcEarnedPoints(45000, rateNum))} điểm</b>, làm tròn xuống. Áp dụng cho giao dịch
              POS ghi nhận sau khi lưu; giao dịch cũ và giao dịch đang chờ đồng bộ giữ tỷ lệ cũ.
            </p>
          )}
          <Feedback msg={rateMsg} onReload={reload} onRetry={saveRate} okText="Đã lưu — áp dụng cho giao dịch mới." />
        </form>

        <form
          className="space-y-3 rounded-2xl bg-muted/60 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveRules();
          }}
        >
          <div>
            <p className="text-sm font-semibold">Điều kiện hạng trong một kỳ 6 tháng</p>
            <p className="text-xs text-muted-foreground">Khách phải đạt cả số đơn hợp lệ và tổng chi tiêu. Thay đổi áp dụng từ kỳ kế tiếp.</p>
          </div>
          <div className="space-y-2">
            {KEYS.map((k) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_88px_minmax(0,140px)] items-end gap-2 rounded-xl bg-card px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{tierLabel(k)}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Đang áp dụng: {s.tierRules[k].orders} đơn & {formatVND(s.tierRules[k].spend)}
                  </p>
                </div>
                <label className="text-[11px] text-muted-foreground">
                  Số đơn
                  <Input inputMode="numeric" aria-label={`Số đơn hạng ${tierLabel(k)}`} value={th[k].orders} onChange={(e) => edit((d) => ({ ...d, [k]: { ...d[k], orders: digits(e.target.value) } }))} className="mt-1 h-8 tabular" />
                </label>
                <label className="text-[11px] text-muted-foreground">
                  Chi tiêu (đ)
                  <Input inputMode="numeric" aria-label={`Chi tiêu hạng ${tierLabel(k)}`} value={th[k].spend} onChange={(e) => edit((d) => ({ ...d, [k]: { ...d[k], spend: digits(e.target.value) } }))} className="mt-1 h-8 tabular" />
                </label>
              </div>
            ))}
            <label className="grid grid-cols-[minmax(0,1fr)_minmax(0,140px)] items-end gap-2 rounded-xl bg-card px-3 py-2">
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Giá trị tối thiểu của một đơn hợp lệ</span>
                <span className="block text-[11px] text-muted-foreground">Đang áp dụng: {formatVND(s.minOrderValue)}. Hoá đơn thấp hơn vẫn cộng chi tiêu và điểm.</span>
              </span>
              <Input inputMode="numeric" aria-label="Giá trị tối thiểu của một đơn hợp lệ" value={th.minOrder} onChange={(e) => edit((d) => ({ ...d, minOrder: digits(e.target.value) }))} className="h-8 tabular" />
            </label>
          </div>
          {thErr && <p className="text-xs text-destructive">{ERR[thErr]}</p>}

          {preview && thChanged && (
            <div className="space-y-1.5 rounded-xl border border-border bg-card p-3 text-xs">
              <p className="font-semibold">Xem trước với tiến trình hiện tại của khách</p>
              <p className="flex flex-wrap gap-3">
                <span className="flex items-center gap-1 text-success">
                  <ArrowUp className="size-3.5" /> {preview.up.length} khách đạt hạng cao hơn
                </span>
                <span className="flex items-center gap-1 text-destructive">
                  <ArrowDown className="size-3.5" /> {preview.down.length} khách đạt hạng thấp hơn
                </span>
                <span className="text-muted-foreground">{preview.same} không đổi</span>
              </p>
              {[...preview.up, ...preview.down].map(({ customer, to }) => (
                <p key={customer.id} className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate">
                    {customer.name}{" "}
                    <span className="text-muted-foreground">
                      ({customer.cycleOrders} đơn · {formatVND(customer.cycleSpend)})
                    </span>
                  </span>
                  <TierBadge tier={tierForProgress(customer.cycleOrders, customer.cycleSpend, s.tierRules)} className="text-[9px]" /> → <TierBadge tier={to} className="text-[9px]" />
                </p>
              ))}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={!!thErr || !thDirty || !thChanged}>
            <Save /> Lưu điều kiện hạng
          </Button>
          <Feedback msg={thMsg} onReload={reload} onRetry={saveRules} okText="Đã lưu — áp dụng từ kỳ kế tiếp, hạng hiện tại của khách không đổi." />

          {s.pendingTierRules && (
            <div className="space-y-1 rounded-xl border border-dashed border-primary/50 bg-secondary p-3 text-xs">
              <p className="flex items-center gap-1.5 font-semibold">
                <CalendarClock className="size-4 text-primary" /> Chờ áp dụng từ ngày {formatDate(new Date(cycle.end.getTime() + 1).toISOString())}
              </p>
              <p className="tabular text-muted-foreground">{describeRules(s.pendingTierRules, s.pendingMinOrderValue ?? s.minOrderValue)}</p>
            </div>
          )}
        </form>
      </div>

      <div className="mt-4">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Lịch sử thay đổi cấu hình</p>
        {audit.length === 0 ? (
          <p className="text-xs text-muted-foreground">Chưa có thay đổi nào.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {audit.map((l) => (
              <li key={l.id}>
                <p className="flex flex-wrap gap-x-2">
                  <span className="text-muted-foreground">{formatTime(l.at)}</span>
                  <span className="font-semibold">{l.actor}</span>
                  <span className={cn(l.level === "success" ? "" : l.level === "error" ? "text-destructive" : "text-warning-foreground")}>{l.message}</span>
                </p>
                {l.before && (
                  <p className="text-muted-foreground">
                    Trước: {l.before} → Sau: {l.after}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Feedback({ msg, onReload, onRetry, okText }: { msg: ConfigError | "ok" | null; onReload: () => void; onRetry: () => void; okText: string }) {
  if (!msg) return null;
  if (msg === "ok")
    return (
      <p className="flex items-center gap-1.5 text-xs text-success">
        <CheckCircle2 className="size-3.5" /> {okText}
      </p>
    );
  return (
    <div role="alert" className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs">
      <p className="flex items-start gap-1.5">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" /> {ERR[msg]}
      </p>
      {msg === "conflict" && (
        <Button type="button" size="sm" variant="outline" onClick={onReload}>
          <RefreshCcw /> Tải lại
        </Button>
      )}
      {msg === "system_error" && (
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}
