import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";

import {
  EmptyRow,
  FilterSelect,
  Pager,
  PanelHeader,
  Pill,
  SearchField,
  SortTh,
  Toolbar,
  type Tone,
} from "@/components/admin/AdminParts";
import {
  PERIOD_LABELS,
  inPeriod,
  paginate,
  sortByDate,
  sortByNumber,
  textMatch,
  type DateSort,
  type Period,
} from "@/lib/admin/views";
import { formatDateTime, formatPoints } from "@/lib/format";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { PointTxType } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const LABELS: Record<PointTxType, string> = {
  earn: "Tích điểm",
  redeem: "Đổi điểm",
  reversal: "Trả hàng",
  expire: "Hết hạn",
};
const TONE: Record<PointTxType, Tone> = {
  earn: "success",
  redeem: "accent",
  reversal: "danger",
  expire: "muted",
};
const TYPE_OPTIONS = [
  ["all", "Tất cả giao dịch"],
  ...(Object.entries(LABELS) as [PointTxType, string][]),
] as const;
const PERIOD_OPTIONS = Object.entries(PERIOD_LABELS) as [Period, string][];
const SORT_OPTIONS = [
  ["newest", "Mới nhất"],
  ["oldest", "Cũ nhất"],
  ["high", "Điểm cộng nhiều nhất"],
  ["low", "Điểm trừ nhiều nhất"],
] as const;
type SortKey = (typeof SORT_OPTIONS)[number][0];
const PAGE_SIZE = 15;

export function TransactionsPanel() {
  const { state } = useLoyalty();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | PointTxType>("all");
  const [period, setPeriod] = useState<Period>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [dateSort, setDateSort] = useState<DateSort | null>(null);
  const [page, setPage] = useState(1);

  const newestFirst = [...state.transactions].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  // Reconstruct historical balances backwards from the current balance, including the seed opening balance.
  const balances = new Map(state.customers.map((c) => [c.id, c.balance]));
  const history = newestFirst
    .map((tx) => {
      const balance = balances.get(tx.customerId);
      if (balance !== undefined) balances.set(tx.customerId, balance - tx.points);
      return { tx, balance, customer: state.customers.find((c) => c.id === tx.customerId) };
    })
    .filter(
      ({ tx, customer }) =>
        (type === "all" || tx.type === type) &&
        inPeriod(tx.createdAt, period, now) &&
        textMatch(
          `${customer?.name ?? ""} ${customer?.phone ?? ""} ${customer?.memberCode ?? ""} ${tx.title} ${tx.invoiceId ?? ""}`,
          query,
        ),
    );
  if (sort === "oldest") history.reverse();
  if (sort === "high") history.sort((a, b) => b.tx.points - a.tx.points);
  if (sort === "low") history.sort((a, b) => a.tx.points - b.tx.points);

  const added = history.reduce((s, { tx }) => s + Math.max(0, tx.points), 0);
  const removed = history.reduce((s, { tx }) => s + Math.min(0, tx.points), 0);
  const sorted = !dateSort
    ? history
    : dateSort.key === "points" || dateSort.key === "balance"
      ? sortByNumber(history, (r) => (dateSort.key === "points" ? r.tx.points : r.balance), dateSort.dir)
      : sortByDate(history, (r) => r.tx.createdAt, dateSort.dir);
  const view = paginate(sorted, page, PAGE_SIZE);
  const active =
    !!query || type !== "all" || period !== "all" || sort !== "newest" || dateSort !== null;
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <section className="min-w-0 space-y-4">
      <PanelHeader
        icon={ArrowLeftRight}
        title="Giao dịch điểm"
        description="Mọi lần cộng, trừ điểm của thành viên: tích điểm khi mua hàng, đổi quà, thu hồi khi trả hàng và hết hạn."
      />
      <Toolbar
        active={active}
        onReset={() => {
          setQuery("");
          setType("all");
          setPeriod("all");
          setSort("newest");
          setDateSort(null);
          setPage(1);
        }}
      >
        <SearchField
          label="Tìm giao dịch điểm"
          placeholder="Tên, SĐT, mã thành viên hoặc hoá đơn…"
          value={query}
          onChange={set(setQuery)}
        />
        <FilterSelect
          label="Loại giao dịch"
          value={type}
          onChange={set(setType)}
          options={TYPE_OPTIONS}
        />
        <FilterSelect
          label="Thời gian"
          value={period}
          onChange={set(setPeriod)}
          options={PERIOD_OPTIONS}
        />
        <FilterSelect
          label="Sắp xếp"
          value={sort}
          onChange={(v) => {
            setSort(v);
            setDateSort(null);
            setPage(1);
          }}
          options={SORT_OPTIONS}
        />
      </Toolbar>
      <dl className="grid grid-cols-3 gap-3 text-sm" aria-label="Tổng theo bộ lọc">
        {(
          [
            ["Số giao dịch", history.length.toLocaleString("vi-VN"), ""],
            ["Tổng điểm cộng", `+${formatPoints(added)}`, "text-success"],
            ["Tổng điểm trừ", formatPoints(removed), "text-destructive"],
          ] as const
        ).map(([k, v, tone]) => (
          <div key={k} className="rounded-xl border border-border bg-card px-4 py-3">
            <dt className="text-[11px] text-muted-foreground">{k}</dt>
            <dd className={cn("font-display text-lg font-extrabold tabular", tone)}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="admin-table-wrap">
        <table className="admin-table min-w-[900px]">
          <thead>
            <tr>
              <SortTh label="Thời gian" sortKey="time" sort={dateSort} onSort={set(setDateSort)} />
              <th>Thành viên</th>
              <th>Loại</th>
              <th>Nội dung</th>
              <SortTh numeric label="Điểm" sortKey="points" sort={dateSort} onSort={set(setDateSort)} />
              <SortTh numeric label="Số dư sau" sortKey="balance" sort={dateSort} onSort={set(setDateSort)} />
            </tr>
          </thead>
          <tbody>
            {view.items.map(({ tx, customer, balance }) => (
              <tr key={tx.id}>
                <td className="whitespace-nowrap tabular text-muted-foreground">
                  {formatDateTime(tx.createdAt)}
                </td>
                <td>
                  <p className="font-semibold">{customer?.name ?? "—"}</p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                    {customer?.memberCode}
                  </p>
                </td>
                <td>
                  <Pill tone={TONE[tx.type]}>{LABELS[tx.type]}</Pill>
                </td>
                <td className="text-muted-foreground">
                  {tx.title}
                  {tx.delayed && (
                    <Pill tone="warning" className="ml-2">
                      Đồng bộ bù
                    </Pill>
                  )}
                </td>
                <td
                  className={cn(
                    "text-right font-semibold tabular",
                    tx.points > 0 ? "text-success" : "text-destructive",
                  )}
                >
                  {tx.points > 0 ? "+" : ""}
                  {formatPoints(tx.points)}
                </td>
                <td className="text-right tabular">
                  {balance === undefined ? "—" : formatPoints(balance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {view.total === 0 && <EmptyRow>Không có giao dịch phù hợp với bộ lọc.</EmptyRow>}
      </div>
      <Pager label="Phân trang giao dịch" unit="giao dịch" {...view} onPage={setPage} />
    </section>
  );
}
