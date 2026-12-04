import { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, CalendarClock, CheckCircle2, RefreshCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatPoints, formatTime } from "@/lib/format";
import { calcEarnedPoints, previewTierChanges, tierLabel, validateEarnRate, validateThresholds, type ConfigError } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { TierThresholds } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const ADMINS = ["admin.01", "admin.02"];

const ERR: Record<ConfigError, string> = {
  invalid: "Giá trị phải là số nguyên lớn hơn 0.",
  not_increasing: "Ngưỡng phải tăng dần: Bạc < Vàng < Kim cương (VIP). Vui lòng nhập lại.",
  conflict: "Dữ liệu đã được Admin khác thay đổi. Vui lòng tải lại trước khi lưu.",
  system_error: "Lỗi hệ thống — cấu hình cũ được giữ nguyên. Vui lòng thử lại.",
};

type Draft = { silver: string; gold: string; vip: string };
const toDraft = (t: TierThresholds): Draft => ({ silver: String(t.silver), gold: String(t.gold), vip: String(t.vip) });
const fromDraft = (d: Draft): TierThresholds => ({ silver: Number(d.silver), gold: Number(d.gold), vip: Number(d.vip) });
const num = (v: string) => (v.trim() === "" ? NaN : Number(v));

/** UC-08 — Admin tab "Điểm và Hạng thành viên" */
export function PointsTierConfig() {
  const { state, actions } = useLoyalty();
  const s = state.settings;
  const [actor, setActor] = useState(ADMINS[0]!);

  // Earn rate form
  const [rate, setRate] = useState(String(s.earnRate));
  const [rateBase, setRateBase] = useState(s.configVersion);
  const [rateDirty, setRateDirty] = useState(false);
  const [rateMsg, setRateMsg] = useState<ConfigError | "ok" | null>(null);

  // Threshold form
  const [th, setTh] = useState<Draft>(toDraft(s.pendingTierThresholds ?? s.tierThresholds));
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
      setTh(toDraft(s.pendingTierThresholds ?? s.tierThresholds));
      setThBase(s.configVersion);
    }
  }, [s.configVersion, s.earnRate, s.tierThresholds, s.pendingTierThresholds, rateDirty, thDirty]);

  const rateNum = num(rate);
  const rateErr = validateEarnRate(rateNum);
  const thValues: TierThresholds = { silver: num(th.silver), gold: num(th.gold), vip: num(th.vip) };
  const thErr = validateThresholds(thValues);
  const preview = thErr ? null : previewTierChanges(state, thValues);
  const thChanged = !thErr && JSON.stringify(thValues) !== JSON.stringify(s.pendingTierThresholds ?? s.tierThresholds);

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

  function saveThresholds() {
    const prev = s.configVersion;
    const res = actions.saveTierThresholds({ thresholds: fromDraft(th), baseVersion: thBase, actor });
    if (res.ok) {
      setThDirty(false);
      setThMsg("ok");
      afterOwnSave(prev, res.state.settings.configVersion);
      toast.success("Đã lưu ngưỡng hạng mới — áp dụng từ kỳ xét hạng kế tiếp");
    } else setThMsg(res.reason);
  }

  function reload() {
    setRateDirty(false);
    setThDirty(false);
    setRateMsg(null);
    setThMsg(null);
  }

  const audit = state.log.filter((l) => l.actor).slice(0, 6);

  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">Điểm và Hạng thành viên</h2>
          <p className="text-xs text-muted-foreground">Thay đổi có hiệu lực ngay, không cần deploy lại</p>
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

      <div className="grid gap-4 md:grid-cols-2">
        {/* Main flow — earn rate */}
        <form
          className="space-y-3 rounded-2xl bg-muted/60 p-4"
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
                setRate(e.target.value.replace(/[^\d-]/g, ""));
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
              VD: hoá đơn 450.000đ → <b className="text-foreground">{calcEarnedPoints(450000, rateNum)} điểm</b> (làm tròn xuống). Chỉ áp dụng cho giao dịch sau khi lưu; giao dịch cũ giữ
              nguyên.
            </p>
          )}
          <Feedback msg={rateMsg} onReload={reload} onRetry={saveRate} okText="Đã lưu — áp dụng cho giao dịch mới." />
        </form>

        {/* AF-01 — tier thresholds */}
        <form
          className="space-y-3 rounded-2xl bg-muted/60 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveThresholds();
          }}
        >
          <p className="text-sm font-semibold">Ngưỡng hạng (điểm tích luỹ 12 tháng)</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-card px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{tierLabel("member")}</p>
              <p className="text-sm font-semibold tabular">0 · mặc định</p>
            </div>
            {(["silver", "gold", "vip"] as const).map((k) => (
              <label key={k} className="rounded-xl bg-card px-3 py-2">
                <span className="block text-[11px] text-muted-foreground">
                  {tierLabel(k)} · hiện tại {formatPoints(s.tierThresholds[k])}
                </span>
                <Input
                  inputMode="numeric"
                  aria-label={`Ngưỡng ${tierLabel(k)}`}
                  value={th[k]}
                  onChange={(e) => {
                    setTh((d) => ({ ...d, [k]: e.target.value.replace(/[^\d-]/g, "") }));
                    setThDirty(true);
                    setThMsg(null);
                  }}
                  className="mt-1 h-8 tabular"
                />
              </label>
            ))}
          </div>
          {thErr && <p className="text-xs text-destructive">{ERR[thErr]}</p>}

          {preview && thChanged && (
            <div className="space-y-1.5 rounded-xl border border-border bg-card p-3 text-xs">
              <p className="font-semibold">Xem trước tại kỳ xét hạng kế tiếp</p>
              <p className="flex flex-wrap gap-3">
                <span className="flex items-center gap-1 text-success">
                  <ArrowUp className="size-3.5" /> {preview.up.length} khách lên hạng
                </span>
                <span className="flex items-center gap-1 text-destructive">
                  <ArrowDown className="size-3.5" /> {preview.down.length} khách xuống hạng
                </span>
                <span className="text-muted-foreground">{preview.same} giữ nguyên</span>
              </p>
              {[...preview.up, ...preview.down].map(({ customer, to }) => (
                <p key={customer.id} className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate">
                    {customer.name} <span className="text-muted-foreground">({formatPoints(customer.earned12m)} điểm)</span>
                  </span>
                  <TierBadge tier={customer.tier} className="text-[9px]" /> → <TierBadge tier={to} className="text-[9px]" />
                </p>
              ))}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={!!thErr || !thDirty || !thChanged}>
            <Save /> Lưu ngưỡng mới
          </Button>
          <Feedback msg={thMsg} onReload={reload} onRetry={saveThresholds} okText="Đã lưu — áp dụng từ kỳ xét hạng kế tiếp, khách chưa bị đổi hạng ngay." />

          {s.pendingTierThresholds && (
            <div className="space-y-2 rounded-xl border border-dashed border-primary/50 bg-secondary p-3 text-xs">
              <p className="flex items-center gap-1.5 font-semibold">
                <CalendarClock className="size-4 text-primary" /> Chờ kỳ xét hạng kế tiếp
              </p>
              <p className="tabular text-muted-foreground">
                Bạc {formatPoints(s.pendingTierThresholds.silver)} · Vàng {formatPoints(s.pendingTierThresholds.gold)} · Kim cương {formatPoints(s.pendingTierThresholds.vip)}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const n = actions.runTierReview();
                  setThMsg(null);
                  toast.success(`Kỳ xét hạng hoàn tất — ${n} khách đổi hạng`);
                }}
              >
                <RefreshCcw /> Chạy kỳ xét hạng (demo)
              </Button>
            </div>
          )}
        </form>
      </div>

      {/* BR-17 — config audit trail */}
      <div className="mt-4">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Lịch sử thay đổi cấu hình</p>
        {audit.length === 0 ? (
          <p className="text-xs text-muted-foreground">Chưa có thay đổi nào.</p>
        ) : (
          <ul className="space-y-1 font-mono text-[11px]">
            {audit.map((l) => (
              <li key={l.id} className="flex gap-2">
                <span className="shrink-0 text-muted-foreground">{formatTime(l.at)}</span>
                <span className="shrink-0 font-semibold">{l.actor}</span>
                <span className={cn(l.level === "success" ? "" : l.level === "error" ? "text-destructive" : "text-warning-foreground")}>{l.message.replace(/\s*\((?:UC|BR|FR|NFR|AF|EF)-\d+[^)]*\)/g, "")}</span>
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
