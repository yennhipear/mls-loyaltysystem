import { useState } from "react";
import { CalendarClock, FastForward, Play, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatPoints, formatTime } from "@/lib/format";
import { bucketLabel, cycleById, daysUntilVN, nextCycle, startOfMonthVN, endOfMonthVN, type JobSummary } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { PointBucket } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

function describe(s: JobSummary) {
  if (s.failed) return "Tác vụ dừng giữa chừng — bấm “Chạy tác vụ ngay” để tiếp tục, phần đã xử lý không bị làm lại.";
  const parts = [
    s.cyclesClosed ? `chốt ${s.cyclesClosed} kỳ` : "",
    s.expiredBuckets ? `${s.expiredBuckets} rổ hết hạn (−${formatPoints(s.expiredPoints)} điểm)` : "",
    s.reminders ? `${s.reminders} nhắc nhở` : "",
    s.released ? `giải phóng ${s.released} mã đang giữ` : "",
  ].filter(Boolean);
  return parts.length ? `Đã chạy: ${parts.join(", ")}.` : "Đã chạy — không có gì đến hạn xử lý.";
}

/** Cycle close and point expiry: the scheduler's work, shown with a demo clock, plus the monthly buckets. */
export function ExpiryPanel() {
  const { state, actions } = useLoyalty();
  const now = useNow();
  const [query, setQuery] = useState("");
  const cycle = cycleById(state.settings.currentCycleId);
  const simulated = state.settings.clockOffsetMs !== 0;

  const run = (summary: JobSummary) => (summary.failed ? toast.error(describe(summary)) : toast.success(describe(summary)));
  const nextMonth = new Date(endOfMonthVN(now).getTime() + 60_000);
  const nextCycleStart = new Date(nextCycle(cycle).start.getTime() + 60_000);

  const status = (b: PointBucket) => {
    if (b.sweptAt) return { label: `Đã xử lý ${formatDate(b.sweptAt)} · trừ ${formatPoints(b.expiredPoints ?? 0)}`, tone: "text-muted-foreground" };
    const days = daysUntilVN(now, new Date(b.expiresAt));
    if (days < 0) return { label: "Quá hạn — chờ tác vụ xử lý", tone: "text-destructive" };
    if (days <= 7) return { label: `Còn ${days} ngày`, tone: "text-warning-foreground" };
    return { label: "Còn hạn", tone: "text-success" };
  };
  const rows = state.buckets
    .map((b) => ({ b, customer: state.customers.find((c) => c.id === b.customerId) }))
    .filter(({ customer }) => `${customer?.name ?? ""} ${customer?.phone ?? ""} ${customer?.memberCode ?? ""}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")))
    .sort((x, y) => x.b.expiresAt.localeCompare(y.b.expiresAt));

  return (
    <section className="space-y-6">
      <div className="rounded-3xl border border-border bg-card p-4 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <CalendarClock className="size-5 text-primary" /> Chốt kỳ & hết hạn điểm
            </h2>
            <p className="text-xs text-muted-foreground">
              Trong bản demo, các tác vụ định kỳ chạy khi bạn tua thời gian. Chốt kỳ lúc 00:00 ngày 01/01 và 01/07; quét hết hạn lúc 00:00 ngày đầu tháng; nhắc nhở hằng ngày.
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Thời gian hệ thống</dt>
            <dd className={cn("text-right font-semibold tabular", simulated && "text-accent-foreground")}>
              {formatTime(now.toISOString()).slice(0, 5)} · {formatDate(now.toISOString())}
              {simulated ? " (mô phỏng)" : ""}
            </dd>
            <dt className="text-muted-foreground">Kỳ đang mở</dt>
            <dd className="text-right font-semibold tabular">
              {formatDate(cycle.start.toISOString())} – {formatDate(cycle.end.toISOString())}
            </dd>
          </dl>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => run(actions.runJobs())}>
            <Play /> Chạy tác vụ ngay
          </Button>
          <Button size="sm" variant="outline" onClick={() => run(actions.setClock(new Date(now.getTime() + 86_400_000)))}>
            <FastForward /> Tua thêm 1 ngày
          </Button>
          <Button size="sm" variant="outline" onClick={() => run(actions.setClock(nextMonth))}>
            <FastForward /> Tới đầu tháng sau ({formatDate(startOfMonthVN(nextMonth).toISOString())})
          </Button>
          <Button size="sm" variant="outline" onClick={() => run(actions.setClock(nextCycleStart))}>
            <FastForward /> Tới ngày chốt kỳ ({formatDate(nextCycleStart.toISOString())})
          </Button>
          {simulated && (
            <Button size="sm" variant="ghost" onClick={() => actions.setClock(null)}>
              <RotateCcw /> Về thời gian thực
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Chốt kỳ đặt lại tiến trình hạng về 0 và xác định hạng bảo lưu; ví điểm không thay đổi. Khách đăng ký dưới 60 ngày trước khi kỳ kết thúc được bỏ qua kỳ chốt đầu tiên.
          {state.settings.initializedAt ? ` Khách hiện có và điểm cũ đã được khởi tạo ngày ${formatDate(state.settings.initializedAt)}.` : ""}
        </p>
      </div>

      <div className="space-y-4">
        <div className="relative max-w-lg">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input aria-label="Tìm rổ điểm" placeholder="Tìm theo tên, SĐT hoặc mã thành viên…" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[820px]">
            <thead>
              <tr>
                <th>Thành viên</th>
                <th>Rổ điểm</th>
                <th className="text-right">Đã tích</th>
                <th className="text-right">Còn lại</th>
                <th>Ngày hết hạn</th>
                <th>Kết quả xử lý</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ b, customer }) => {
                const st = status(b);
                return (
                  <tr key={b.id}>
                    <td>
                      <p className="font-semibold">{customer?.name ?? "—"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{customer?.memberCode}</p>
                    </td>
                    <td>{bucketLabel(b)}</td>
                    <td className="text-right tabular text-muted-foreground">{formatPoints(b.earned)}</td>
                    <td className="text-right font-semibold tabular">{formatPoints(b.remaining)}</td>
                    <td className="whitespace-nowrap">{formatDate(b.expiresAt)}</td>
                    <td className={cn("whitespace-nowrap text-xs font-medium", st.tone)}>{st.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Chưa có rổ điểm phù hợp.</p>}
        </div>
        <p className="text-xs text-muted-foreground">Điểm tích trong cùng một tháng hết hạn vào cuối tháng đó của năm sau. Đổi quà và trả hàng trừ rổ cũ nhất trước; chỉ phần còn lại mới bị trừ khi hết hạn.</p>
      </div>
    </section>
  );
}
