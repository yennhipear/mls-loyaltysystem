import { useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";

import {
  EmptyRow,
  FilterSelect,
  Pill,
  SearchField,
  SortTh,
  Toolbar,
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
  buyerSpending,
  invoiceRefund,
  tierSalesReport,
  topBuyers,
  type BuyerGroup,
  type BuyerSpend,
  type TierSalesRow,
} from "@/lib/admin/sales";
import { sortByNumber, textMatch, type DateSort } from "@/lib/admin/views";
import { formatDateTime, formatVND } from "@/lib/format";
import { useLoyalty } from "@/lib/loyalty/store";
import type { TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const GROUP_LABEL: Record<BuyerGroup, string> = {
  vip: "Hạng Kim Cương",
  gold: "Hạng Vàng",
  silver: "Hạng Bạc",
  member: "Hạng Thành Viên",
  guest: "Khách lẻ",
};
const TIER_OPTIONS = [
  ["all", "Tất cả khách hàng"],
  ["vip", GROUP_LABEL.vip],
  ["gold", GROUP_LABEL.gold],
  ["silver", GROUP_LABEL.silver],
  ["member", GROUP_LABEL.member],
] as const;
const TOP_LIMIT = 20;
const RANK_STYLE = [
  "bg-tier-gold text-tier-gold-foreground",
  "bg-tier-silver text-tier-silver-foreground",
  "bg-accent/40 text-accent-foreground",
];
const TIER_NUMBERS: Record<string, (r: TierSalesRow) => number> = {
  buyers: (r) => r.buyers,
  invoiceCount: (r) => r.invoiceCount,
  revenue: (r) => r.revenue,
  share: (r) => r.revenue,
  averageInvoice: (r) => r.averageInvoice,
  unitsSold: (r) => r.unitsSold,
  refundTotal: (r) => r.refundTotal,
  netRevenue: (r) => r.netRevenue,
};
const BUYER_NUMBERS: Record<string, (r: BuyerSpend) => number> = {
  orders: (r) => r.orders,
  units: (r) => r.units,
  spend: (r) => r.spend,
  refund: (r) => r.refund,
  net: (r) => r.net,
};
const count = (n: number) => n.toLocaleString("vi-VN");
const minus = (n: number) => (n > 0 ? `−${formatVND(n)}` : "—");

/** Revenue split by member rank and the biggest spenders of the chosen period. */
export function TierAnalysis({
  inRange,
  periodLabel,
}: {
  inRange: (iso: string) => boolean;
  periodLabel: string;
}) {
  const { state } = useLoyalty();
  const [tier, setTier] = useState<"all" | TierId>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [tierSort, setTierSort] = useState<DateSort | null>(null);
  const [buyerSort, setBuyerSort] = useState<DateSort | null>(null);

  const byRank = tierSalesReport(state.invoices, state.customers, inRange);
  const tierNumber = tierSort ? TIER_NUMBERS[tierSort.key] : undefined;
  const tiers = tierSort && tierNumber ? sortByNumber(byRank, tierNumber, tierSort.dir) : byRank;
  const spending = buyerSpending(state.invoices, state.customers, inRange);
  // Rank numbers stay those of the chosen rank even while searching by name.
  const ranked = topBuyers(spending, tier, TOP_LIMIT).map((row, index) => ({ row, rank: index + 1 }));
  const matched = ranked.filter(({ row: { customer: c } }) =>
    textMatch(`${c.name} ${c.phone} ${c.memberCode}`, query),
  );
  const buyerNumber = buyerSort ? BUYER_NUMBERS[buyerSort.key] : undefined;
  const shown =
    buyerSort && buyerNumber
      ? sortByNumber(matched, ({ row }) => buyerNumber(row), buyerSort.dir)
      : matched;
  const opened = spending.find((row) => row.customer.id === openId);
  const total = tiers.reduce(
    (sum, r) => ({
      buyers: sum.buyers + r.buyers,
      invoiceCount: sum.invoiceCount + r.invoiceCount,
      revenue: sum.revenue + r.revenue,
      unitsSold: sum.unitsSold + r.unitsSold,
      refundTotal: sum.refundTotal + r.refundTotal,
      netRevenue: sum.netRevenue + r.netRevenue,
    }),
    { buyers: 0, invoiceCount: 0, revenue: 0, unitsSold: 0, refundTotal: 0, netRevenue: 0 },
  );
  const share = (revenue: number) =>
    total.revenue > 0 ? `${((revenue / total.revenue) * 100).toFixed(1).replace(".", ",")}%` : "—";

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
          <h3 className="font-display text-base font-bold">Doanh thu theo hạng thành viên</h3>
          <p className="text-xs text-muted-foreground">{periodLabel} · theo hạng hiện tại</p>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[1080px]" aria-label="Doanh thu theo hạng thành viên">
            <thead>
              <tr>
                <th>Hạng</th>
                <SortTh numeric label="Khách mua" sortKey="buyers" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="Số đơn" sortKey="invoiceCount" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="Doanh thu" sortKey="revenue" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="Tỷ trọng" sortKey="share" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="TB / đơn" sortKey="averageInvoice" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="SP đã bán" sortKey="unitsSold" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="Hoàn trả" sortKey="refundTotal" sort={tierSort} onSort={setTierSort} />
                <SortTh numeric label="Doanh thu thuần" sortKey="netRevenue" sort={tierSort} onSort={setTierSort} />
                <th>Mua nhiều nhất</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((r) => (
                <tr key={r.group} className={cn(r.group !== "guest" && tier === r.group && "bg-secondary/60")}>
                  <td className="whitespace-nowrap">
                    {r.group === "guest" ? (
                      <Pill tone="muted">Khách lẻ</Pill>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Xem Top ${TOP_LIMIT} ${GROUP_LABEL[r.group]}`}
                        title={`Xem Top ${TOP_LIMIT} ${GROUP_LABEL[r.group]}`}
                        className="rounded-full focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => {
                          setTier(r.group as TierId);
                          setQuery("");
                        }}
                      >
                        <TierBadge tier={r.group} />
                      </button>
                    )}
                  </td>
                  <td className="text-right tabular text-muted-foreground">
                    {r.group === "guest" ? "—" : count(r.buyers)}
                  </td>
                  <td className="text-right tabular">{count(r.invoiceCount)}</td>
                  <td className="text-right font-semibold tabular">{formatVND(r.revenue)}</td>
                  <td className="text-right tabular text-muted-foreground">{share(r.revenue)}</td>
                  <td className="text-right tabular">{formatVND(r.averageInvoice)}</td>
                  <td className="text-right tabular">{count(r.unitsSold)}</td>
                  <td
                    className={cn(
                      "text-right tabular",
                      r.refundTotal > 0 ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {minus(r.refundTotal)}
                  </td>
                  <td className="text-right font-semibold tabular text-primary">
                    {formatVND(r.netRevenue)}
                  </td>
                  <td className="min-w-[180px]">
                    {r.top ? (
                      <button
                        type="button"
                        className="group text-left"
                        onClick={() => setOpenId(r.top!.customer.id)}
                      >
                        <span className="block font-semibold underline-offset-2 group-hover:underline">
                          {r.top.customer.name}
                        </span>
                        <span className="block text-xs tabular text-muted-foreground">
                          {formatVND(r.top.net)} · {r.top.orders} đơn
                        </span>
                      </button>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-muted/50 font-semibold">
                <td>Tất cả khách</td>
                <td className="text-right tabular">{count(total.buyers)}</td>
                <td className="text-right tabular">{count(total.invoiceCount)}</td>
                <td className="text-right tabular">{formatVND(total.revenue)}</td>
                <td className="text-right tabular">{share(total.revenue)}</td>
                <td className="text-right tabular">
                  {formatVND(
                    total.invoiceCount > 0 ? Math.floor(total.revenue / total.invoiceCount) : 0,
                  )}
                </td>
                <td className="text-right tabular">{count(total.unitsSold)}</td>
                <td className="text-right tabular">{minus(total.refundTotal)}</td>
                <td className="text-right tabular text-primary">{formatVND(total.netRevenue)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <Trophy className="size-4 shrink-0 text-primary" />
            <span className="truncate">Top {TOP_LIMIT} khách chi tiêu nhiều nhất</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            {tier === "all" ? "Tất cả khách hàng" : GROUP_LABEL[tier]} · {periodLabel}
          </p>
        </div>
        <Toolbar
          active={!!query || tier !== "all" || buyerSort !== null}
          onReset={() => {
            setQuery("");
            setTier("all");
            setBuyerSort(null);
          }}
        >
          <SearchField
            label="Tìm trong bảng xếp hạng"
            placeholder="Tên, SĐT hoặc mã thành viên…"
            value={query}
            onChange={setQuery}
          />
          <FilterSelect label="Hạng thành viên" value={tier} onChange={setTier} options={TIER_OPTIONS} />
        </Toolbar>
        <div className="admin-table-wrap">
          <table className="admin-table min-w-[980px]" aria-label="Top khách chi tiêu nhiều nhất">
            <thead>
              <tr>
                <th className="w-14">Top</th>
                <th>Thành viên</th>
                <th>Mã thành viên</th>
                <th>Hạng</th>
                <SortTh numeric label="Số đơn" sortKey="orders" sort={buyerSort} onSort={setBuyerSort} />
                <SortTh numeric label="Sản phẩm" sortKey="units" sort={buyerSort} onSort={setBuyerSort} />
                <SortTh numeric label="Tổng tiền mua" sortKey="spend" sort={buyerSort} onSort={setBuyerSort} />
                <SortTh numeric label="Hoàn trả" sortKey="refund" sort={buyerSort} onSort={setBuyerSort} />
                <SortTh numeric label="Chi tiêu thuần" sortKey="net" sort={buyerSort} onSort={setBuyerSort} />
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {shown.map(({ row, rank }) => (
                <tr
                  key={row.customer.id}
                  tabIndex={0}
                  className="cursor-pointer hover:bg-secondary/50 focus-visible:bg-secondary/50 focus-visible:outline-hidden"
                  onClick={() => setOpenId(row.customer.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setOpenId(row.customer.id);
                    }
                  }}
                >
                  <td>
                    <span
                      className={cn(
                        "inline-grid size-7 place-items-center rounded-full text-xs font-bold tabular",
                        RANK_STYLE[rank - 1] ?? "bg-muted text-muted-foreground",
                      )}
                    >
                      {rank}
                    </span>
                  </td>
                  <td>
                    <p className="font-semibold">{row.customer.name}</p>
                    <p className="mt-0.5 text-xs tabular text-muted-foreground">{row.customer.phone}</p>
                  </td>
                  <td className="whitespace-nowrap font-mono text-xs">{row.customer.memberCode}</td>
                  <td className="whitespace-nowrap">
                    <TierBadge tier={row.customer.tier} />
                  </td>
                  <td className="text-right tabular">{count(row.orders)}</td>
                  <td className="text-right tabular">{count(row.units)}</td>
                  <td className="text-right tabular">{formatVND(row.spend)}</td>
                  <td
                    className={cn(
                      "text-right tabular",
                      row.refund > 0 ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {minus(row.refund)}
                  </td>
                  <td className="text-right font-semibold tabular text-primary">
                    {formatVND(row.net)}
                  </td>
                  <td>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <EmptyRow>
              {ranked.length === 0
                ? "Chưa có thành viên nào mua hàng trong khoảng thời gian này."
                : "Không có thành viên phù hợp với bộ lọc."}
            </EmptyRow>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Xếp theo chi tiêu thuần (tiền mua trừ tiền hoàn trả trong kỳ), từ cao xuống thấp. Bấm vào
          một dòng để xem chi tiết các đơn hàng.
        </p>
      </div>

      <Sheet open={!!opened} onOpenChange={(v) => !v && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {opened && <BuyerDetail row={opened} periodLabel={periodLabel} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function BuyerDetail({ row, periodLabel }: { row: BuyerSpend; periodLabel: string }) {
  const c = row.customer;
  const stats: [string, string, string?][] = [
    ["Số đơn", count(row.orders)],
    ["Sản phẩm", count(row.units)],
    ["Tổng tiền mua", formatVND(row.spend)],
    ["Hoàn trả", minus(row.refund), row.refund > 0 ? "text-destructive" : ""],
    ["Chi tiêu thuần", formatVND(row.net), "text-primary"],
    ["TB / đơn", formatVND(Math.floor(row.spend / row.orders))],
  ];
  return (
    <div className="space-y-6">
      <SheetHeader className="space-y-2 text-left">
        <SheetTitle className="font-display text-2xl">{c.name}</SheetTitle>
        <SheetDescription asChild>
          <div className="flex flex-wrap items-center gap-2">
            <TierBadge tier={c.tier} />
            <span className="font-mono text-xs text-muted-foreground">{c.memberCode}</span>
            <span className="text-xs tabular text-muted-foreground">· {c.phone}</span>
          </div>
        </SheetDescription>
      </SheetHeader>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Mua hàng trong kỳ · {periodLabel}
        </p>
        <dl className="mt-2 grid grid-cols-3 gap-2">
          {stats.map(([label, value, tone]) => (
            <div key={label} className="min-w-0 rounded-xl border border-border bg-card p-3">
              <dd className={cn("truncate font-display text-base font-extrabold tabular", tone)}>
                {value}
              </dd>
              <dt className="text-[11px] text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <h4 className="font-display text-sm font-bold">
          Đơn hàng trong kỳ <span className="font-normal text-muted-foreground">({row.orders})</span>
        </h4>
        <ul className="mt-2 space-y-2">
          {row.invoices.map((inv) => {
            const refund = invoiceRefund(inv);
            return (
              <li key={inv.id} className="rounded-xl border border-border bg-card p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                  <p className="truncate text-sm font-semibold">
                    Hoá đơn <span className="font-mono text-xs">{inv.id}</span>
                  </p>
                  <p className="text-sm font-semibold tabular">{formatVND(inv.paid)}</p>
                </div>
                <p className="text-xs tabular text-muted-foreground">
                  {formatDateTime(inv.createdAt)}
                  {inv.discount > 0 ? ` · giảm giá ${formatVND(inv.discount)}` : ""}
                </p>
                <ul className="mt-2 space-y-1 border-t border-border pt-2">
                  {inv.lines.map((line) => (
                    <li
                      key={line.productId}
                      className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs"
                    >
                      <span className="truncate">
                        {line.qty} × {line.name}
                        {line.returnedQty > 0 && (
                          <span className="text-destructive"> · đã trả {line.returnedQty}</span>
                        )}
                      </span>
                      <span className="tabular text-muted-foreground">
                        {formatVND(line.qty * line.price)}
                      </span>
                    </li>
                  ))}
                </ul>
                {refund > 0 && (
                  <p className="mt-2 text-xs font-medium text-destructive">
                    Đã hoàn trả {formatVND(refund)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
