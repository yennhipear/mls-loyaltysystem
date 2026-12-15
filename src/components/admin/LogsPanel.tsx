import { useState } from "react";
import { RefreshCcw, ScrollText } from "lucide-react";

import {
  EmptyRow,
  FilterSelect,
  Pager,
  PanelHeader,
  Pill,
  SearchField,
  Toolbar,
  type Tone,
  SortTh,
} from "@/components/admin/AdminParts";
import { Button } from "@/components/ui/button";
import {
  PERIOD_LABELS,
  inPeriod,
  paginate,
  sortByDate,
  textMatch,
  type DateSort,
  type Period,
} from "@/lib/admin/views";
import { formatDateTime } from "@/lib/format";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { SystemLogEntry } from "@/lib/loyalty/types";

type Level = SystemLogEntry["level"];
const LEVELS: Record<Level, [string, Tone]> = {
  info: ["Thông tin", "muted"],
  success: ["Thành công", "success"],
  warn: ["Cảnh báo", "warning"],
  error: ["Lỗi", "danger"],
};
const LEVEL_OPTIONS = [
  ["all", "Tất cả mức độ"],
  ...(Object.entries(LEVELS) as [Level, [string, Tone]][]).map(
    ([k, [label]]) => [k, label] as const,
  ),
] as const;
const PERIOD_OPTIONS = Object.entries(PERIOD_LABELS) as [Period, string][];
const PAGE_SIZE = 20;

/** System log with level, actor and period filters, plus notifications that failed to send. */
export function LogsPanel() {
  const { state, actions } = useLoyalty();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<"all" | Level>("all");
  const [actor, setActor] = useState("all");
  const [period, setPeriod] = useState<Period>("all");
  const [dateSort, setDateSort] = useState<DateSort | null>(null);
  const [page, setPage] = useState(1);

  const actors = [...new Set(state.log.map((l) => l.actor).filter((a): a is string => !!a))].sort();
  const actorOptions = [
    ["all", "Tất cả người thực hiện"],
    ["system", "Hệ thống"],
    ...actors.map((a) => [a, a] as const),
  ] as const;
  const rows = state.log.filter(
    (l) =>
      (level === "all" || l.level === level) &&
      (actor === "all" || (actor === "system" ? !l.actor : l.actor === actor)) &&
      inPeriod(l.at, period, now) &&
      textMatch(`${l.ref} ${l.message} ${l.actor ?? ""} ${l.before ?? ""} ${l.after ?? ""}`, query),
  );
  const sorted = dateSort ? sortByDate(rows, (l) => l.at, dateSort.dir) : rows;
  const view = paginate(sorted, page, PAGE_SIZE);
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };
  const failed = state.notifications.filter((n) => n.delivery === "failed");

  return (
    <section className="min-w-0 space-y-4">
      <PanelHeader
        icon={ScrollText}
        title="Nhật ký hệ thống"
        description="Mọi thao tác tích điểm, đổi ưu đãi, trả hàng, thay đổi cấu hình và tác vụ định kỳ đều được ghi lại, kèm người thực hiện và giá trị trước – sau."
      />
      {failed.length > 0 && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Thông báo gửi thất bại ({failed.length})
          </p>
          <ul className="space-y-2 text-sm">
            {failed.map((n) => (
              <li key={n.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{n.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {state.customers.find((c) => c.id === n.customerId)?.name ?? "—"} ·{" "}
                    {n.channel === "push" ? "Thông báo app" : "SMS"} · đã thử {n.attempts} lần
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => actions.resendNotification(n.id)}
                >
                  <RefreshCcw /> Gửi lại
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Toolbar
        active={
          !!query || level !== "all" || actor !== "all" || period !== "all" || dateSort !== null
        }
        onReset={() => {
          setQuery("");
          setLevel("all");
          setActor("all");
          setPeriod("all");
          setDateSort(null);
          setPage(1);
        }}
      >
        <SearchField
          label="Tìm trong nhật ký"
          placeholder="Nội dung, số hoá đơn, mã ưu đãi…"
          value={query}
          onChange={set(setQuery)}
        />
        <FilterSelect
          label="Mức độ"
          value={level}
          onChange={set(setLevel)}
          options={LEVEL_OPTIONS}
        />
        <FilterSelect
          label="Người thực hiện"
          value={actor}
          onChange={set(setActor)}
          options={actorOptions}
        />
        <FilterSelect
          label="Thời gian"
          value={period}
          onChange={set(setPeriod)}
          options={PERIOD_OPTIONS}
        />
      </Toolbar>
      <div className="admin-table-wrap">
        <table className="admin-table min-w-[900px]">
          <thead>
            <tr>
              <SortTh label="Thời gian" sortKey="time" sort={dateSort} onSort={set(setDateSort)} />
              <th>Mức độ</th>
              <th>Đối tượng</th>
              <th>Người thực hiện</th>
              <th>Nội dung</th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((l) => {
              const [label, tone] = LEVELS[l.level];
              return (
                <tr key={l.id}>
                  <td className="whitespace-nowrap tabular text-muted-foreground">
                    {formatDateTime(l.at)}
                  </td>
                  <td>
                    <Pill tone={tone}>{label}</Pill>
                  </td>
                  <td className="whitespace-nowrap font-mono text-xs font-semibold">{l.ref}</td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {l.actor ?? "Hệ thống"}
                  </td>
                  <td>
                    {l.message}
                    {l.before !== undefined && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        Trước: {l.before} → Sau: {l.after}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {view.total === 0 && (
          <EmptyRow>
            {state.log.length === 0
              ? "Chưa có hoạt động nào được ghi."
              : "Không có dòng nhật ký phù hợp với bộ lọc."}
          </EmptyRow>
        )}
      </div>
      <Pager label="Phân trang nhật ký" unit="dòng nhật ký" {...view} onPage={setPage} />
    </section>
  );
}
