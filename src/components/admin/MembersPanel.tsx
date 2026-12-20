import { useState, type ReactNode } from "react";
import { ChevronRight, Users } from "lucide-react";

import {
  EmptyRow,
  FilterSelect,
  Pager,
  PanelHeader,
  Pill,
  SearchField,
  TIER_FILTER,
  Toolbar,
  SortTh,
} from "@/components/admin/AdminParts";
import { TierBadge } from "@/components/loyalty/TierBadge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  MEMBER_STATUS_LABELS,
  matchesMemberStatus,
  memberSummary,
  paginate,
  textMatch,
  type MemberStatus,
  sortByDate,
  sortByNumber,
  type DateSort,
} from "@/lib/admin/views";
import { formatDate, formatDateTime, formatPoints, formatVND } from "@/lib/format";
import { effectiveCycleEnd, myOfferState, tierLabel } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Customer, TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const CHANNEL: Record<string, string> = { pos: "Tại quầy", app: "Tự đăng ký app", seed: "Có sẵn" };
const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  ["all", "Tất cả trạng thái"],
  ...(Object.entries(MEMBER_STATUS_LABELS) as [MemberStatus, string][]),
] as const;
const CHANNEL_OPTIONS = [
  ["all", "Tất cả kênh"],
  ["pos", "Tại quầy"],
  ["app", "Tự đăng ký app"],
  ["seed", "Có sẵn"],
] as const;
const SORTS = {
  spend: ["Chi tiêu kỳ này cao nhất", (a: Customer, b: Customer) => b.cycleSpend - a.cycleSpend],
  balance: ["Điểm khả dụng nhiều nhất", (a: Customer, b: Customer) => b.balance - a.balance],
  orders: ["Số đơn kỳ này nhiều nhất", (a: Customer, b: Customer) => b.cycleOrders - a.cycleOrders],
  newest: [
    "Tham gia mới nhất",
    (a: Customer, b: Customer) => Date.parse(b.joinedAt) - Date.parse(a.joinedAt),
  ],
  name: ["Tên A → Z", (a: Customer, b: Customer) => a.name.localeCompare(b.name, "vi")],
} as const;
type SortKey = keyof typeof SORTS;
const NUMBER_COLUMNS: Record<string, (c: Customer) => number> = {
  balance: (c) => c.balance,
  orders: (c) => c.cycleOrders,
  spend: (c) => c.cycleSpend,
};
const SORT_OPTIONS = (Object.keys(SORTS) as SortKey[]).map((k) => [k, SORTS[k][0]] as const);

export function MembersPanel() {
  const { state } = useLoyalty();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<"all" | TierId>("all");
  const [status, setStatus] = useState<"all" | MemberStatus>("all");
  const [channel, setChannel] = useState<(typeof CHANNEL_OPTIONS)[number][0]>("all");
  const [sort, setSort] = useState<SortKey>("spend");
  const [dateSort, setDateSort] = useState<DateSort | null>(null);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = state.customers
    .filter(
      (c) =>
        textMatch(`${c.name} ${c.phone} ${c.memberCode}`, query) &&
        (tier === "all" || c.tier === tier) &&
        (status === "all" || matchesMemberStatus(c, status)) &&
        (channel === "all" || (c.channel ?? "seed") === channel),
    )
    .sort(SORTS[sort][1]);
  const numberColumn = dateSort ? NUMBER_COLUMNS[dateSort.key] : undefined;
  const sorted = !dateSort
    ? rows
    : numberColumn
      ? sortByNumber(rows, numberColumn, dateSort.dir)
      : sortByDate(
        rows,
        (c) => (dateSort.key === "joined" ? c.joinedAt : effectiveCycleEnd(c, now).toISOString()),
        dateSort.dir,
      );
  const view = paginate(sorted, page, PAGE_SIZE);
  const summary = memberSummary(rows);
  const summaryParts = [
    `Tổng cộng ${formatPoints(summary.total)} thành viên`,
    `${formatPoints(summary.orders)} đơn kỳ này (TB ${summary.averageOrders.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} đơn/khách)`,
    `${formatVND(summary.spend)} chi tiêu (TB ${formatVND(Math.round(summary.averageSpend))}/khách)`,
    `${formatPoints(summary.points)} điểm khả dụng`,
  ];
  const active =
    !!query || tier !== "all" || status !== "all" || channel !== "all" ||
    sort !== "spend" ||
    dateSort !== null;
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };
  const opened = state.customers.find((c) => c.id === openId);

  return (
    <section className="min-w-0 space-y-4">
      <PanelHeader
        icon={Users}
        title="Thành viên"
        description="Tra cứu hồ sơ, hạng, điểm và tiến trình trong kỳ của từng thành viên. Bấm vào một dòng để xem chi tiết."
      />
      <Toolbar
        active={active}
        onReset={() => {
          setQuery("");
          setTier("all");
          setStatus("all");
          setChannel("all");
          setSort("spend");
          setDateSort(null);
          setPage(1);
        }}
      >
        <SearchField
          label="Tìm thành viên"
          placeholder="Tên, SĐT hoặc mã thành viên…"
          value={query}
          onChange={set(setQuery)}
        />
        <FilterSelect label="Hạng" value={tier} onChange={set(setTier)} options={TIER_FILTER} />
        <FilterSelect
          label="Trạng thái tài khoản"
          value={status}
          onChange={set(setStatus)}
          options={STATUS_OPTIONS}
        />
        <FilterSelect
          label="Kênh đăng ký"
          value={channel}
          onChange={set(setChannel)}
          options={CHANNEL_OPTIONS}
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
      <p
        aria-label="Tổng kết thành viên"
        className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm font-semibold tabular"
      >
        {summaryParts.map((part, i) => (
          <span key={part}>
            {i > 0 && <span aria-hidden className="mr-1.5 text-muted-foreground">·</span>}
            {part}
          </span>
        ))}
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table min-w-[1080px]">
          <thead>
            <tr>
              <th>Thành viên</th>
              <th>SĐT</th>
              <th>Hạng</th>
              <SortTh numeric label="Điểm khả dụng" sortKey="balance" sort={dateSort} onSort={set(setDateSort)} />
              <SortTh numeric label="Đơn kỳ này" sortKey="orders" sort={dateSort} onSort={set(setDateSort)} />
              <SortTh numeric label="Chi tiêu kỳ này" sortKey="spend" sort={dateSort} onSort={set(setDateSort)} />
              <SortTh
                label="Kỳ kết thúc"
                sortKey="cycleEnd"
                first="asc"
                sort={dateSort}
                onSort={set(setDateSort)}
              />
              <th>Kênh</th>
              <SortTh
                label="Ngày tham gia"
                sortKey="joined"
                sort={dateSort}
                onSort={set(setDateSort)}
              />
              <th className="w-10">
                <span className="sr-only">Chi tiết</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((c) => (
              <tr key={c.id} className="cursor-pointer" onClick={() => setOpenId(c.id)}>
                <td>
                  <button
                    type="button"
                    className="whitespace-nowrap text-left font-semibold hover:text-primary focus-visible:underline focus-visible:outline-hidden"
                    aria-label={`Xem chi tiết ${c.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenId(c.id);
                    }}
                  >
                    {c.name}
                  </button>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">{c.memberCode}</p>
                  {c.restrictions && (
                    <Pill tone="danger" className="mt-1.5">
                      Đang bị hạn chế ưu đãi
                    </Pill>
                  )}
                </td>
                <td className="whitespace-nowrap font-mono text-xs">{c.phone}</td>
                <td>
                  <TierBadge tier={c.tier} className="whitespace-nowrap text-[10px]" />
                  <p className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">
                    Bảo lưu: {tierLabel(c.retainedTier)}
                  </p>
                </td>
                <td
                  className={cn(
                    "text-right font-semibold tabular",
                    c.balance < 0 && "text-destructive",
                  )}
                >
                  {formatPoints(c.balance)}
                </td>
                <td className="text-right tabular">{c.cycleOrders}</td>
                <td className={cn("text-right tabular", c.cycleSpend < 0 && "text-destructive")}>
                  {formatVND(c.cycleSpend)}
                </td>
                <td className="whitespace-nowrap tabular text-muted-foreground">
                  {formatDate(effectiveCycleEnd(c, now).toISOString())}
                </td>
                <td className="whitespace-nowrap text-muted-foreground">
                  {CHANNEL[c.channel ?? "seed"]}
                </td>
                <td className="whitespace-nowrap tabular text-muted-foreground">
                  {formatDate(c.joinedAt)}
                </td>
                <td>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {view.total === 0 && <EmptyRow>Không có thành viên phù hợp với bộ lọc.</EmptyRow>}
      </div>
      <Pager label="Phân trang thành viên" unit="thành viên" {...view} onPage={setPage} />

      <Sheet open={!!opened} onOpenChange={(v) => !v && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {opened && <MemberDetail customer={opened} />}
        </SheetContent>
      </Sheet>
    </section>
  );
}

const OFFER_STATE = {
  unused: ["Chưa dùng", "success"],
  used: ["Đã dùng", "muted"],
  expired: ["Hết hạn", "muted"],
  needs_tier: ["Chưa đủ hạng", "warning"],
} as const;
const TX_LABEL = { earn: "Tích điểm", redeem: "Đổi điểm", reversal: "Trả hàng", expire: "Hết hạn" };

function MemberDetail({ customer: c }: { customer: Customer }) {
  const { state } = useLoyalty();
  const now = useNow();
  const offers = state.customerOffers
    .filter((o) => o.customerId === c.id)
    .sort((a, b) => Date.parse(b.claimedAt) - Date.parse(a.claimedAt));
  const invoices = state.invoices
    .filter((i) => i.customerId === c.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const txs = state.transactions
    .filter((t) => t.customerId === c.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const restrictions = [
    c.restrictions?.blockRedeem ? "khoá đổi quà bằng điểm" : "",
    c.restrictions?.blockPrivilegedCycleId
      ? `chặn ưu đãi đặc quyền kỳ ${c.restrictions.blockPrivilegedCycleId}`
      : "",
  ].filter(Boolean);
  const facts: [string, string][] = [
    ["Số điện thoại", c.phone],
    ["Mã thành viên", c.memberCode],
    ["Ngày sinh", c.birthday ? formatDate(`${c.birthday}T12:00:00+07:00`) : "Chưa cập nhật"],
    ["Kênh đăng ký", CHANNEL[c.channel ?? "seed"] ?? "—"],
    ["Ngày tham gia", formatDate(c.joinedAt)],
    ["Hạng bảo lưu", tierLabel(c.retainedTier)],
  ];
  const stats: [string, string, boolean][] = [
    ["Điểm khả dụng", formatPoints(c.balance), c.balance < 0],
    ["Đơn hợp lệ kỳ này", String(c.cycleOrders), false],
    ["Chi tiêu kỳ này", formatVND(c.cycleSpend), c.cycleSpend < 0],
  ];
  return (
    <div className="space-y-6">
      <SheetHeader className="space-y-2 text-left">
        <SheetTitle className="font-display text-2xl">{c.name}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-2">
            <TierBadge tier={c.tier} />
            <span className="text-xs text-muted-foreground">
              Kỳ này kết thúc {formatDate(effectiveCycleEnd(c, now).toISOString())}
            </span>
          </div>
        </SheetDescription>
      </SheetHeader>

      {restrictions.length > 0 && (
        <p className="rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive">
          Đang bị hạn chế: {restrictions.join(", ")}.
        </p>
      )}
      {c.debt > 0 && (
        <p className="rounded-xl bg-warning/20 p-3 text-xs font-medium text-warning-foreground">
          Đang nợ {formatPoints(c.debt)} điểm sau trả hàng — điểm tích mới sẽ bù trước.
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {stats.map(([label, value, bad]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-3">
            <p
              className={cn(
                "font-display text-lg font-extrabold tabular",
                bad && "text-destructive",
              )}
            >
              {value}
            </p>
            <p className="text-[11px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-muted/60 p-4 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] text-muted-foreground">{k}</dt>
            <dd className="truncate font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <DetailList
        title="Ưu đãi của khách"
        count={offers.length}
        empty="Khách chưa đổi hoặc lưu ưu đãi nào."
      >
        {offers.slice(0, 8).map((o) => {
          const [label, tone] = OFFER_STATE[myOfferState(o, c, now)];
          return (
            <li
              key={o.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  <span aria-hidden className="mr-1.5">
                    {o.emoji}
                  </span>
                  {o.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {o.kind === "voucher" ? "Voucher" : "Coupon"} · {o.code} · hạn{" "}
                  {formatDate(o.expiresAt)}
                  {o.hold ? " · đang giữ cho hoá đơn" : ""}
                </p>
              </div>
              <Pill tone={tone}>{label}</Pill>
            </li>
          );
        })}
      </DetailList>

      <DetailList title="Đơn hàng gần đây" count={invoices.length} empty="Chưa có hoá đơn nào.">
        {invoices.slice(0, 6).map((i) => (
          <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium">Hoá đơn #{i.id}</p>
              <p className="truncate text-xs text-muted-foreground">
                {formatDateTime(i.createdAt)} · {i.lines.reduce((s, l) => s + l.qty, 0)} sản phẩm
                {i.returns.length ? ` · ${i.returns.length} lần trả hàng` : ""}
              </p>
            </div>
            <span className="text-sm font-semibold tabular">{formatVND(i.paid)}</span>
          </li>
        ))}
      </DetailList>

      <DetailList title="Giao dịch điểm gần đây" count={txs.length} empty="Chưa có giao dịch điểm.">
        {txs.slice(0, 8).map((t) => (
          <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{t.title}</p>
              <p className="text-xs text-muted-foreground">
                {TX_LABEL[t.type]} · {formatDateTime(t.createdAt)}
              </p>
            </div>
            <span
              className={cn(
                "text-sm font-semibold tabular",
                t.points > 0 ? "text-success" : "text-destructive",
              )}
            >
              {t.points > 0 ? "+" : ""}
              {formatPoints(t.points)}
            </span>
          </li>
        ))}
      </DetailList>
    </div>
  );
}

function DetailList({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <h3 className="flex items-baseline justify-between border-b border-border pb-2 text-sm font-bold">
        {title}
        <span className="text-xs font-medium text-muted-foreground tabular">{count}</span>
      </h3>
      {count === 0 ? (
        <p className="py-4 text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border">{children}</ul>
      )}
    </section>
  );
}
