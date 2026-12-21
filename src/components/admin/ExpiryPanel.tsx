import { useState } from "react";
import { CalendarClock, FastForward, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { EmptyRow, FilterSelect, Pager, Pill, SearchField, SortTh, Toolbar, type Tone } from "@/components/admin/AdminParts";
import { BUCKET_STATUS_LABELS, bucketStatus, bucketSummary, inYearMonth, paginate, sortByDate, sortByNumber, textMatch, type BucketStatus, type DateSort } from "@/lib/admin/views";
import { formatDate, formatPoints, formatTime } from "@/lib/format";
import { bucketLabel, cycleById, daysUntilVN, nextCycle, startOfMonthVN, endOfMonthVN, type JobSummary } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { PointBucket } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS = [["all", "Tất cả trạng thái"], ...(Object.entries(BUCKET_STATUS_LABELS) as [BucketStatus, string][])] as const;
const KIND_OPTIONS = [["all", "Tất cả rổ điểm"], ["monthly", "Rổ theo tháng"], ["legacy", "Điểm kế thừa"]] as const;
const BASIS_OPTIONS = [["bucket", "Tháng tích điểm"], ["expiry", "Tháng hết hạn"]] as const;
const MONTH_OPTIONS = [["all", "Tất cả tháng"], ...Array.from({ length: 12 }, (_, i) => [String(i + 1), `Tháng ${i + 1}`] as const)] as const;
/** The moment a bucket is filed under: mid earning month, or its expiry date. Legacy points have no earning month. */
const bucketMoment = (b: PointBucket, basis: "bucket" | "expiry") =>
  basis === "expiry" ? b.expiresAt : b.month === "legacy" ? null : `${b.month}-15T12:00:00+07:00`;
const STATUS_TONE: Record<BucketStatus, Tone> = { valid: "success", soon: "warning", overdue: "danger", swept: "muted" };
const PAGE_SIZE = 15;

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
  const [statusFilter, setStatusFilter] = useState<"all" | BucketStatus>("all");
  const [kind, setKind] = useState<(typeof KIND_OPTIONS)[number][0]>("all");
  const [basis, setBasis] = useState<(typeof BASIS_OPTIONS)[number][0]>("bucket");
  const [year, setYear] = useState("all");
  const [month, setMonth] = useState("all");
  const [dateSort, setDateSort] = useState<DateSort | null>(null);
  const [page, setPage] = useState(1);
  const cycle = cycleById(state.settings.currentCycleId);
  const simulated = state.settings.clockOffsetMs !== 0;

  const run = (summary: JobSummary) => (summary.failed ? toast.error(describe(summary)) : toast.success(describe(summary)));
  const nextMonth = new Date(endOfMonthVN(now).getTime() + 60_000);
  const nextCycleStart = new Date(nextCycle(cycle).start.getTime() + 60_000);

  const status = (b: PointBucket) => {
    const st = bucketStatus(b, now);
    if (st === "swept") return `Đã xử lý ${formatDate(b.sweptAt ?? b.expiresAt)} · trừ ${formatPoints(b.expiredPoints ?? 0)}`;
    if (st === "overdue") return "Quá hạn — chờ tác vụ xử lý";
    if (st === "soon") return `Còn ${daysUntilVN(now, new Date(b.expiresAt))} ngày`;
    return "Còn hạn";
  };
  const years = [...new Set(state.buckets.map((b) => bucketMoment(b, basis)).filter((m): m is string => !!m).map((m) => new Date(Date.parse(m) + 7 * 3600_000).getUTCFullYear()))].sort((a, b) => a - b);
  const yearOptions = [["all", "Tất cả năm"], ...years.map((y) => [String(y), `Năm ${y}`] as const)] as const;
  const dated = year !== "all" || month !== "all";
  const inMonth = (b: PointBucket) => {
    if (!dated) return true;
    const moment = bucketMoment(b, basis);
    return !!moment && inYearMonth(moment, year === "all" ? null : Number(year), month === "all" ? null : Number(month));
  };
  const filtered = state.buckets
    .map((b) => ({ b, customer: state.customers.find((c) => c.id === b.customerId) }))
    .filter(({ b, customer }) =>
      textMatch(`${customer?.name ?? ""} ${customer?.phone ?? ""} ${customer?.memberCode ?? ""}`, query) &&
      (statusFilter === "all" || bucketStatus(b, now) === statusFilter) &&
      (kind === "all" || (kind === "legacy") === (b.month === "legacy")) &&
      inMonth(b));
  const rows =
    dateSort?.key === "earned" || dateSort?.key === "remaining"
      ? sortByNumber(filtered, (r) => (dateSort.key === "earned" ? r.b.earned : r.b.remaining), dateSort.dir)
      : sortByDate(filtered, (r) => r.b.expiresAt, dateSort?.dir ?? "asc");
  const summary = bucketSummary(filtered.map(({ b }) => b), now);
  const summaryParts = [
    `Tổng cộng ${formatPoints(summary.total)} rổ điểm`,
    `${formatPoints(summary.members)} thành viên`,
    `${formatPoints(summary.remaining)} điểm còn lại`,
    `${formatPoints(summary.soon)} điểm sắp hết hạn (7 ngày)`,
    `${formatPoints(summary.overdue)} điểm quá hạn chờ xử lý`,
    `${formatPoints(summary.expired)} điểm đã hết hạn`,
  ];
  const view = paginate(rows, page, PAGE_SIZE);
  const set = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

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
        <Toolbar active={!!query || statusFilter !== "all" || kind !== "all" || dated || dateSort !== null} onReset={() => { setQuery(""); setStatusFilter("all"); setKind("all"); setYear("all"); setMonth("all"); setDateSort(null); setPage(1); }}>
          <SearchField label="Tìm rổ điểm" placeholder="Tên, SĐT hoặc mã thành viên…" value={query} onChange={set(setQuery)} />
          <FilterSelect label="Trạng thái rổ điểm" value={statusFilter} onChange={set(setStatusFilter)} options={STATUS_OPTIONS} />
          <FilterSelect label="Loại rổ điểm" value={kind} onChange={set(setKind)} options={KIND_OPTIONS} />
          <FilterSelect label="Lọc theo" value={basis} onChange={(v) => { setBasis(v); setYear("all"); setPage(1); }} options={BASIS_OPTIONS} />
          <FilterSelect label="Năm" value={year} onChange={set(setYear)} options={yearOptions} />
          <FilterSelect label="Tháng" value={month} onChange={set(setMonth)} options={MONTH_OPTIONS} />
        </Toolbar>
        <p aria-label="Tổng kết rổ điểm" className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm font-semibold tabular">
          {summaryParts.map((part, i) => (
            <span key={part} className={i === 3 && summary.soon > 0 ? "text-warning-foreground" : i === 4 && summary.overdue > 0 ? "text-destructive" : undefined}>
              {i > 0 && <span aria-hidden className="mr-1.5 text-muted-foreground">·</span>}
              {part}
            </span>
          ))}
        </p>
        {dated && basis === "bucket" && <p className="text-xs text-muted-foreground">Điểm kế thừa không có tháng tích nên không nằm trong kết quả.</p>}
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[820px]">
            <thead>
              <tr>
                <th>Thành viên</th>
                <th>Rổ điểm</th>
                <SortTh numeric label="Đã tích" sortKey="earned" sort={dateSort} onSort={set(setDateSort)} />
                <SortTh numeric label="Còn lại" sortKey="remaining" sort={dateSort} onSort={set(setDateSort)} />
                <SortTh label="Ngày hết hạn" sortKey="expires" first="desc" sort={dateSort} onSort={set(setDateSort)} />
                <th>Kết quả xử lý</th>
              </tr>
            </thead>
            <tbody>
              {view.items.map(({ b, customer }) => {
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
                    <td><Pill tone={STATUS_TONE[bucketStatus(b, now)]}>{status(b)}</Pill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {view.total === 0 && <EmptyRow>Không có rổ điểm phù hợp với bộ lọc.</EmptyRow>}
        </div>
        <Pager label="Phân trang rổ điểm" unit="rổ điểm" {...view} onPage={setPage} />
        <p className="text-xs text-muted-foreground">Điểm tích trong cùng một tháng hết hạn vào cuối tháng đó của năm sau. Đổi quà và trả hàng trừ rổ cũ nhất trước; chỉ phần còn lại mới bị trừ khi hết hạn.</p>
      </div>
    </section>
  );
}
