import { useRef, useState } from "react";
import { BarChart3, ChevronRight, Crown, Package, Receipt } from "lucide-react";

import { AdminDateFilter, adminDateFilterLabel } from "@/components/admin/AdminDateFilter";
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
import { TierAnalysis } from "@/components/admin/TierAnalysis";
import {
  buyerSpending,
  invoiceRefund,
  invoiceReturnState,
  invoiceUnits,
  matchesInvoiceBuyer,
  salesReport,
  type InvoiceReturnState,
  type ProductSalesRow,
} from "@/lib/admin/sales";
import {
  inAdminDateFilter,
  paginate,
  sortByDate,
  sortByNumber,
  textMatch,
  vietnamDateKey,
  type AdminDateFilter as DateFilterValue,
  type DateSort,
} from "@/lib/admin/views";
import { formatDateTime, formatVND } from "@/lib/format";
import { PRODUCT_CATEGORIES, PRODUCTS, type ProductCategory } from "@/lib/loyalty/seed";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Invoice } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const BUYER_OPTIONS = [
  ["all", "Tất cả khách"],
  ["vip", "Hạng Kim Cương"],
  ["gold", "Hạng Vàng"],
  ["silver", "Hạng Bạc"],
  ["member", "Hạng Thành Viên"],
  ["guest", "Khách lẻ"],
] as const;
const RETURN_LABELS: Record<InvoiceReturnState, [string, Tone]> = {
  none: ["Hoàn tất", "success"],
  partial: ["Trả một phần", "warning"],
  full: ["Đã trả hết", "danger"],
};
const RETURN_OPTIONS = [
  ["all", "Tất cả trạng thái"],
  ...(Object.entries(RETURN_LABELS) as [InvoiceReturnState, [string, Tone]][]).map(
    ([k, [label]]) => [k, label] as const,
  ),
] as const;
const CATEGORY_OPTIONS = [
  ["all", "Tất cả danh mục"],
  ...PRODUCT_CATEGORIES.map((c) => [c, c] as const),
] as const;
const LOW_STOCK = 5;
const STOCK_OPTIONS = [
  ["all", "Tất cả tồn kho"],
  ["in", "Còn hàng"],
  ["low", `Sắp hết (từ ${LOW_STOCK} trở xuống)`],
  ["out", "Hết hàng"],
] as const;
const PRODUCT_SORTS = {
  amount: ["Doanh thu cao nhất", (a: ProductSalesRow, b: ProductSalesRow) => b.amount - a.amount],
  qty: ["Bán chạy nhất", (a: ProductSalesRow, b: ProductSalesRow) => b.netQty - a.netQty],
  stock: ["Tồn kho ít nhất", (a: ProductSalesRow, b: ProductSalesRow) => a.onHand - b.onHand],
  returned: [
    "Bị trả nhiều nhất",
    (a: ProductSalesRow, b: ProductSalesRow) => b.returned - a.returned,
  ],
  name: [
    "Tên A → Z",
    (a: ProductSalesRow, b: ProductSalesRow) => a.product.name.localeCompare(b.product.name, "vi"),
  ],
} as const;
type ProductSort = keyof typeof PRODUCT_SORTS;
const PRODUCT_SORT_OPTIONS = (Object.keys(PRODUCT_SORTS) as ProductSort[]).map(
  (k) => [k, PRODUCT_SORTS[k][0]] as const,
);
const INVOICE_NUMBERS: Record<string, (inv: Invoice) => number> = {
  units: invoiceUnits,
  subtotal: (inv) => inv.subtotal,
  discount: (inv) => inv.discount,
  paid: (inv) => inv.paid,
  refund: invoiceRefund,
};
const PRODUCT_NUMBERS: Record<string, (r: ProductSalesRow) => number> = {
  price: (r) => r.product.price,
  sold: (r) => r.sold,
  returned: (r) => r.returned,
  amount: (r) => r.amount,
  onHand: (r) => r.onHand,
};

/** One row of the "Doanh thu theo danh mục" table. */
interface CategoryStat {
  category: ProductCategory;
  /** Units on hand across the category's products */
  stock: number;
  sold: number;
  returned: number;
  amount: number;
  /** % of the period's net revenue */
  share: number;
}

const CATEGORY_NUMBERS: Record<string, (r: CategoryStat) => number> = {
  stock: (r) => r.stock,
  sold: (r) => r.sold,
  returned: (r) => r.returned,
  amount: (r) => r.amount,
  share: (r) => r.share,
};

const shareLabel = (pct: number) => `${pct.toFixed(1).replace(".", ",")}%`;

const PAGE_SIZE = 15;

const stockLevel = (onHand: number) => (onHand === 0 ? "out" : onHand <= LOW_STOCK ? "low" : "in");

/** Revenue, orders and products: everything is derived from the invoices the POS recorded. */
export function RevenuePanel() {
  const { state } = useLoyalty();
  const now = useNow();
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ mode: "period", period: "all" });
  const [view, setView] = useState<"invoices" | "products" | "tiers">("invoices");

  const [query, setQuery] = useState("");
  const [buyer, setBuyer] = useState<(typeof BUYER_OPTIONS)[number][0]>("all");
  const [returned, setReturned] = useState<"all" | InvoiceReturnState>("all");
  const [dateSort, setDateSort] = useState<DateSort | null>(null);
  const [page, setPage] = useState(1);

  const [productQuery, setProductQuery] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORY_OPTIONS)[number][0]>("all");
  const [stock, setStock] = useState<(typeof STOCK_OPTIONS)[number][0]>("all");
  const [productSort, setProductSort] = useState<ProductSort>("amount");
  const [productColSort, setProductColSort] = useState<DateSort | null>(null);
  const [categorySort, setCategorySort] = useState<DateSort | null>(null);
  const [productPage, setProductPage] = useState(1);
  const productListRef = useRef<HTMLParagraphElement>(null);

  const currentYear = Number(vietnamDateKey(now.toISOString()).slice(0, 4));
  const availableYears = [
    ...new Set([
      ...Array.from({ length: 10 }, (_, index) => currentYear - 9 + index),
      ...state.invoices.flatMap((invoice) => [
        Number(vietnamDateKey(invoice.createdAt).slice(0, 4)),
        ...invoice.returns.map((ret) => Number(vietnamDateKey(ret.createdAt).slice(0, 4))),
      ]),
    ]),
  ].sort((a, b) => b - a);
  const inRange = (iso: string) => inAdminDateFilter(iso, dateFilter, now);
  const report = salesReport(state.invoices, PRODUCTS, inRange);
  const buyerCount = buyerSpending(state.invoices, state.customers, inRange).length;
  const customerOf = (id?: string) => state.customers.find((c) => c.id === id);

  const invoiceRows = report.invoices.filter((inv) => {
    const c = customerOf(inv.customerId);
    return (
      matchesInvoiceBuyer(inv, c, buyer) &&
      (returned === "all" || invoiceReturnState(inv) === returned) &&
      textMatch(
        `${inv.id} ${c?.name ?? "Khách lẻ"} ${c?.phone ?? ""} ${c?.memberCode ?? ""}`,
        query,
      )
    );
  });
  const invoiceNumber = dateSort ? INVOICE_NUMBERS[dateSort.key] : undefined;
  const invoiceView = paginate(
    dateSort && invoiceNumber
      ? sortByNumber(invoiceRows, invoiceNumber, dateSort.dir)
      : sortByDate(invoiceRows, (inv) => inv.createdAt, dateSort?.dir ?? "desc"),
    page,
    PAGE_SIZE,
  );
  const productRows = report.products
    .filter(
      (r) =>
        (category === "all" || r.product.category === category) &&
        (stock === "all" || stockLevel(r.onHand) === stock) &&
        textMatch(`${r.product.name} ${r.product.barcode}`, productQuery),
    )
    .sort(PRODUCT_SORTS[productSort][1]);
  const productNumber = productColSort ? PRODUCT_NUMBERS[productColSort.key] : undefined;
  const productView = paginate(
    productColSort && productNumber
      ? sortByNumber(productRows, productNumber, productColSort.dir)
      : productRows,
    productPage,
    PAGE_SIZE,
  );
  const categoryRows = report.products.filter(
    (r) => category === "all" || r.product.category === category,
  );
  const categoryStats: CategoryStat[] = report.byCategory.map((c) => ({
    category: c.category,
    stock: report.products
      .filter((r) => r.product.category === c.category)
      .reduce((sum, r) => sum + r.onHand, 0),
    sold: c.sold,
    returned: c.returned,
    amount: c.amount,
    share: report.netRevenue > 0 ? (c.amount / report.netRevenue) * 100 : 0,
  }));
  const categoryNumber = categorySort ? CATEGORY_NUMBERS[categorySort.key] : undefined;
  const categoryView =
    categorySort && categoryNumber
      ? sortByNumber(categoryStats, categoryNumber, categorySort.dir)
      : categoryStats;
  const categoryTotal = categoryStats.reduce(
    (sum, c) => ({
      stock: sum.stock + c.stock,
      sold: sum.sold + c.sold,
      returned: sum.returned + c.returned,
      amount: sum.amount + c.amount,
      share: sum.share + c.share,
    }),
    { stock: 0, sold: 0, returned: 0, amount: 0, share: 0 },
  );
  const totalSold = productRows.reduce((sum, r) => sum + r.sold, 0);
  const totalReturned = productRows.reduce((sum, r) => sum + r.returned, 0);
  const outOfStock = categoryRows.filter((r) => r.onHand === 0).length;
  const lowStock = categoryRows.filter((r) => stockLevel(r.onHand) === "low").length;
  const totalStock = productRows.reduce((sum, r) => sum + r.onHand, 0);

  const perMember =
    report.memberBuyers > 0
      ? (report.memberInvoices / report.memberBuyers).toLocaleString("vi-VN", {
          maximumFractionDigits: 1,
        })
      : "0";
  const perInvoice =
    report.invoiceCount > 0
      ? (report.unitsSold / report.invoiceCount).toLocaleString("vi-VN", {
          maximumFractionDigits: 1,
        })
      : "0";
  // Row 1: money flow (gross − discount − refund = net). Row 2: orders and customers.
  const kpis: [string, string, string, string?][] = [
    ["Doanh thu gộp", formatVND(report.subtotal), "Giá trị hàng bán, trước giảm giá"],
    [
      "Tiền giảm giá",
      formatVND(report.couponDiscount),
      `${report.discountedInvoices} đơn dùng coupon`,
    ],
    [
      "Tiền hoàn trả",
      formatVND(report.refundTotal),
      `${report.returnCount} lượt trả hàng`,
      report.refundTotal > 0 ? "text-destructive" : "",
    ],
    [
      "Doanh thu thuần",
      formatVND(report.netRevenue),
      "Sau giảm giá và hoàn trả",
      "text-primary",
    ],
    [
      "Số đơn hàng",
      report.invoiceCount.toLocaleString("vi-VN"),
      `${report.memberInvoices} thành viên · ${report.guestInvoices} khách lẻ`,
    ],
    [
      "Khách mua hàng",
      report.memberBuyers.toLocaleString("vi-VN"),
      `Thành viên · TB ${perMember} đơn/khách · ${report.guestInvoices} lượt khách lẻ`,
    ],
    ["Giá trị trung bình / đơn", formatVND(report.averageInvoice), "Tiền thực thu chia số đơn"],
    [
      "Sản phẩm đã bán",
      report.unitsSold.toLocaleString("vi-VN"),
      `TB ${perInvoice} sản phẩm/đơn`,
    ],
  ];
  const reset =
    <T,>(fn: (v: T) => void, pager: (p: number) => void) =>
    (v: T) => {
      fn(v);
      pager(1);
    };

  return (
    <section className="min-w-0 space-y-4">
      <PanelHeader
        icon={BarChart3}
        title="Doanh thu & sản phẩm"
        description="Tiền bán hàng, số đơn và tình hình từng sản phẩm, tính từ các hoá đơn quầy đã thanh toán. Tiền hoàn trả được tính vào ngày nhận trả hàng."
        actions={
          <AdminDateFilter
            value={dateFilter}
            years={availableYears}
            referenceDate={now}
            onChange={(value) => {
              setDateFilter(value);
              setPage(1);
              setProductPage(1);
            }}
          />
        }
      />

      <dl
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label="Tổng quan doanh thu"
      >
        {kpis.map(([label, value, note, tone]) => (
          <div
            key={label}
            className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-soft"
          >
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className={cn("mt-1 truncate font-display text-2xl font-extrabold tabular", tone)}>
              {value}
            </dd>
            <dd className="mt-1 border-t border-border pt-2 text-[11px] text-muted-foreground">
              {note}
            </dd>
          </div>
        ))}
      </dl>

      <div
        role="group"
        aria-label="Xem theo"
        className="inline-flex gap-1 rounded-full border border-border bg-card p-1"
      >
        {(
          [
            ["invoices", "Đơn hàng", Receipt, report.invoiceCount],
            ["products", "Sản phẩm", Package, report.products.length],
            ["tiers", "Hạng & Top khách", Crown, buyerCount],
          ] as const
        ).map(([key, label, Icon, count]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              view === key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
            <span className="text-xs font-medium opacity-75 tabular">{count}</span>
          </button>
        ))}
      </div>

      <div hidden={view !== "tiers"}>
        <TierAnalysis inRange={inRange} periodLabel={adminDateFilterLabel(dateFilter)} />
      </div>

      {view === "tiers" ? null : view === "invoices" ? (
        <div className="space-y-4">
          <Toolbar
            active={!!query || buyer !== "all" || returned !== "all" || dateSort !== null}
            onReset={() => {
              setQuery("");
              setBuyer("all");
              setReturned("all");
              setDateSort(null);
              setPage(1);
            }}
          >
            <SearchField
              label="Tìm đơn hàng"
              placeholder="Mã hoá đơn, tên, SĐT hoặc mã thành viên…"
              value={query}
              onChange={reset(setQuery, setPage)}
            />
            <FilterSelect
              label="Khách hàng"
              value={buyer}
              onChange={reset(setBuyer, setPage)}
              options={BUYER_OPTIONS}
            />
            <FilterSelect
              label="Trả hàng"
              value={returned}
              onChange={reset(setReturned, setPage)}
              options={RETURN_OPTIONS}
            />
          </Toolbar>
          <div className="admin-table-wrap">
            <table className="admin-table min-w-[980px]">
              <thead>
                <tr>
                  <SortTh
                    label="Thời gian"
                    sortKey="time"
                    sort={dateSort}
                    onSort={reset(setDateSort, setPage)}
                  />
                  <th>Mã hoá đơn</th>
                  <th>Khách hàng</th>
                  <SortTh
                    numeric
                    label="Số lượng"
                    sortKey="units"
                    sort={dateSort}
                    onSort={reset(setDateSort, setPage)}
                  />
                  <SortTh
                    numeric
                    label="Tạm tính"
                    sortKey="subtotal"
                    sort={dateSort}
                    onSort={reset(setDateSort, setPage)}
                  />
                  <SortTh
                    numeric
                    label="Giảm giá"
                    sortKey="discount"
                    sort={dateSort}
                    onSort={reset(setDateSort, setPage)}
                  />
                  <SortTh
                    numeric
                    label="Thực thu"
                    sortKey="paid"
                    sort={dateSort}
                    onSort={reset(setDateSort, setPage)}
                  />
                  <SortTh
                    numeric
                    label="Hoàn trả"
                    sortKey="refund"
                    sort={dateSort}
                    onSort={reset(setDateSort, setPage)}
                  />
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {invoiceView.items.map((inv) => {
                  const c = customerOf(inv.customerId);
                  const refund = invoiceRefund(inv);
                  const [label, tone] = RETURN_LABELS[invoiceReturnState(inv)];
                  return (
                    <tr key={inv.id}>
                      <td className="whitespace-nowrap tabular text-muted-foreground">
                        {formatDateTime(inv.createdAt)}
                      </td>
                      <td className="whitespace-nowrap font-mono text-xs">{inv.id}</td>
                      <td>
                        <p
                          className={cn("font-semibold", !c && "font-normal text-muted-foreground")}
                        >
                          {c?.name ?? "Khách lẻ"}
                        </p>
                        {c && (
                          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                            {c.memberCode}
                          </p>
                        )}
                      </td>
                      <td className="text-right tabular">{invoiceUnits(inv)}</td>
                      <td className="text-right tabular text-muted-foreground">
                        {formatVND(inv.subtotal)}
                      </td>
                      <td className="text-right tabular text-muted-foreground">
                        {inv.discount > 0 ? `−${formatVND(inv.discount)}` : "—"}
                      </td>
                      <td className="text-right font-semibold tabular">{formatVND(inv.paid)}</td>
                      <td
                        className={cn(
                          "text-right tabular",
                          refund > 0 ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {refund > 0 ? `−${formatVND(refund)}` : "—"}
                      </td>
                      <td>
                        <Pill tone={tone}>{label}</Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {invoiceView.total === 0 && <EmptyRow>Không có đơn hàng phù hợp với bộ lọc.</EmptyRow>}
          </div>
          <Pager label="Phân trang đơn hàng" unit="đơn hàng" {...invoiceView} onPage={setPage} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
              <h3 className="font-display text-base font-bold">Doanh thu theo danh mục</h3>
              <p className="text-xs text-muted-foreground">
                Theo giá bán, đã trừ hàng trả · tỷ lệ % so với tổng doanh thu thuần
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Bấm vào một danh mục để xem sản phẩm của danh mục đó ở bảng bên dưới.
            </p>
            <div className="admin-table-wrap">
              <table className="admin-table min-w-[860px]" aria-label="Doanh thu theo danh mục">
                <thead>
                  <tr>
                    <th>Danh mục</th>
                    <SortTh
                      numeric
                      label="Tồn kho"
                      sortKey="stock"
                      sort={categorySort}
                      onSort={setCategorySort}
                    />
                    <SortTh
                      numeric
                      label="Đã bán"
                      sortKey="sold"
                      sort={categorySort}
                      onSort={setCategorySort}
                    />
                    <SortTh
                      numeric
                      label="Đã trả"
                      sortKey="returned"
                      sort={categorySort}
                      onSort={setCategorySort}
                    />
                    <SortTh
                      numeric
                      label="Doanh thu"
                      sortKey="amount"
                      sort={categorySort}
                      onSort={setCategorySort}
                    />
                    <SortTh
                      numeric
                      label="Tỷ trọng"
                      sortKey="share"
                      sort={categorySort}
                      onSort={setCategorySort}
                    />
                  </tr>
                </thead>
                <tbody>
                  {categoryView.map((c) => {
                    const active = category === c.category;
                    return (
                      <tr key={c.category} className={cn(active && "bg-secondary/60")}>
                        <td className="whitespace-nowrap">
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              const next = active ? "all" : c.category;
                              setCategory(next);
                              setProductPage(1);
                              if (next !== "all") {
                                productListRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                });
                              }
                            }}
                            className="flex min-w-0 items-center gap-1.5 rounded-full text-left font-medium focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <ChevronRight
                              className={cn(
                                "size-3.5 shrink-0 text-muted-foreground transition-transform",
                                active && "rotate-90 text-primary",
                              )}
                            />
                            <span className="truncate">{c.category}</span>
                          </button>
                        </td>
                        <td className="text-right tabular text-muted-foreground">
                          {c.stock.toLocaleString("vi-VN")}
                        </td>
                        <td className="text-right tabular">{c.sold.toLocaleString("vi-VN")}</td>
                        <td
                          className={cn(
                            "text-right tabular",
                            c.returned > 0 ? "text-destructive" : "text-muted-foreground",
                          )}
                        >
                          {c.returned > 0 ? c.returned.toLocaleString("vi-VN") : "—"}
                        </td>
                        <td className="text-right font-semibold tabular">{formatVND(c.amount)}</td>
                        <td className="text-right tabular text-muted-foreground">
                          {shareLabel(c.share)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-muted/50 font-semibold">
                    <td>Tất cả danh mục</td>
                    <td className="text-right tabular">
                      {categoryTotal.stock.toLocaleString("vi-VN")}
                    </td>
                    <td className="text-right tabular">
                      {categoryTotal.sold.toLocaleString("vi-VN")}
                    </td>
                    <td className="text-right tabular">
                      {categoryTotal.returned.toLocaleString("vi-VN")}
                    </td>
                    <td className="text-right tabular">{formatVND(categoryTotal.amount)}</td>
                    <td className="text-right tabular">{shareLabel(categoryTotal.share)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
          <Toolbar
            active={
              !!productQuery ||
              category !== "all" ||
              stock !== "all" ||
              productSort !== "amount" ||
              productColSort !== null
            }
            onReset={() => {
              setProductQuery("");
              setCategory("all");
              setStock("all");
              setProductSort("amount");
              setProductColSort(null);
              setProductPage(1);
            }}
          >
            <SearchField
              label="Tìm sản phẩm"
              placeholder="Tên sản phẩm hoặc mã vạch…"
              value={productQuery}
              onChange={reset(setProductQuery, setProductPage)}
            />
            <FilterSelect
              label="Danh mục"
              value={category}
              onChange={reset(setCategory, setProductPage)}
              options={CATEGORY_OPTIONS}
            />
            <FilterSelect
              label="Tồn kho"
              value={stock}
              onChange={reset(setStock, setProductPage)}
              options={STOCK_OPTIONS}
            />
            <FilterSelect
              label="Sắp xếp"
              value={productSort}
              onChange={(v) => {
                setProductSort(v);
                setProductColSort(null);
                setProductPage(1);
              }}
              options={PRODUCT_SORT_OPTIONS}
            />
          </Toolbar>
          <p ref={productListRef} className="scroll-mt-24 text-sm font-semibold text-foreground">
            Tổng cộng {totalStock.toLocaleString("vi-VN")} sản phẩm tồn kho ·{" "}
            {totalSold.toLocaleString("vi-VN")} sản phẩm đã bán
            {totalReturned > 0 && ` · ${totalReturned.toLocaleString("vi-VN")} đã trả`} ·{" "}
            <span className="text-destructive">{outOfStock} hết hàng</span> ·{" "}
            <span className="text-warning-foreground">{lowStock} sắp hết</span>
          </p>
          <div className="admin-table-wrap">
            <table className="admin-table min-w-[980px]">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Danh mục</th>
                  <SortTh
                    numeric
                    label="Giá bán"
                    sortKey="price"
                    sort={productColSort}
                    onSort={reset(setProductColSort, setProductPage)}
                  />
                  <SortTh
                    numeric
                    label="Đã bán"
                    sortKey="sold"
                    sort={productColSort}
                    onSort={reset(setProductColSort, setProductPage)}
                  />
                  <SortTh
                    numeric
                    label="Trả lại"
                    sortKey="returned"
                    sort={productColSort}
                    onSort={reset(setProductColSort, setProductPage)}
                  />
                  <SortTh
                    numeric
                    label="Doanh thu"
                    sortKey="amount"
                    sort={productColSort}
                    onSort={reset(setProductColSort, setProductPage)}
                  />
                  <SortTh
                    numeric
                    label="Tồn kho"
                    sortKey="onHand"
                    sort={productColSort}
                    onSort={reset(setProductColSort, setProductPage)}
                  />
                  <th>Tình trạng</th>
                </tr>
              </thead>
              <tbody>
                {productView.items.map((r) => {
                  const level = stockLevel(r.onHand);
                  return (
                    <tr key={r.product.id}>
                      <td className="min-w-[240px]">
                        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                          <span
                            className="grid size-9 place-items-center rounded-xl bg-secondary text-lg"
                            aria-hidden
                          >
                            {r.product.emoji}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold" title={r.product.name}>
                              {r.product.name}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {r.product.barcode}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-muted-foreground">
                        {r.product.category}
                      </td>
                      <td className="text-right tabular">{formatVND(r.product.price)}</td>
                      <td className="text-right font-semibold tabular">{r.sold}</td>
                      <td
                        className={cn(
                          "text-right tabular",
                          r.returned > 0 ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {r.returned}
                      </td>
                      <td className="text-right font-semibold tabular">{formatVND(r.amount)}</td>
                      <td className="text-right tabular">{r.onHand}</td>
                      <td>
                        <Pill
                          tone={
                            level === "out" ? "danger" : level === "low" ? "warning" : "success"
                          }
                        >
                          {level === "out" ? "Hết hàng" : level === "low" ? "Sắp hết" : "Còn hàng"}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {productView.total === 0 && <EmptyRow>Không có sản phẩm phù hợp với bộ lọc.</EmptyRow>}
          </div>
          <Pager
            label="Phân trang sản phẩm"
            unit="sản phẩm"
            {...productView}
            onPage={setProductPage}
          />
        </div>
      )}
    </section>
  );
}
