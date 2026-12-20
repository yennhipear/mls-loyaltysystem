import { useState } from "react";
import { Gift, Pause, Pencil, Play, Plus, Ticket, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  EmptyRow,
  FilterSelect,
  Pager,
  PanelHeader,
  Pill,
  SearchField,
  TIER_FILTER,
  Toolbar,
  type Tone,
  SortTh,
} from "@/components/admin/AdminParts";
import { OfferEditor } from "@/components/admin/OfferEditor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  OFFER_STATUS_LABELS,
  offerStatus,
  offerSummary,
  paginate,
  textMatch,
  type OfferStatus,
  sortByDate,
  sortByNumber,
  type DateSort,
} from "@/lib/admin/views";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { TIERS, deleteBlockReason, formatDiscount, tierName } from "@/lib/loyalty/engine";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Offer, OfferKind, TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const STATUS_TONE: Record<OfferStatus, Tone> = {
  active: "success",
  upcoming: "info",
  stopped: "warning",
  expired: "muted",
  empty: "danger",
};
const STATUS_OPTIONS = [
  ["all", "Tất cả trạng thái"],
  ...(Object.entries(OFFER_STATUS_LABELS) as [OfferStatus, string][]),
] as const;
const OCCASION_OPTIONS = [
  ["all", "Tất cả dịp"],
  ["regular", "Thường ngày"],
  ["birthday", "Sinh nhật"],
] as const;
const SORT_OPTIONS = [
  ["default", "Mặc định"],
  ["ending", "Sắp kết thúc"],
  ["stock", "Còn lại ít nhất"],
  ["issued", "Đã phát nhiều nhất"],
  ["name", "Tên A → Z"],
] as const;
type SortKey = (typeof SORT_OPTIONS)[number][0];
const tierChip: Record<TierId, string> = {
  member: "bg-tier-member text-tier-member-foreground",
  silver: "bg-tier-silver text-tier-silver-foreground",
  gold: "bg-tier-gold text-tier-gold-foreground",
  vip: "bg-tier-vip text-tier-vip-foreground",
};
const kindOf = (o: Offer) =>
  o.kind === "voucher"
    ? (["Voucher", "accent"] as const)
    : o.occasion === "birthday"
      ? (["Sinh nhật", "warning"] as const)
      : (["Coupon", "info"] as const);

export function OffersPanel() {
  const { state, actions } = useLoyalty();
  const now = useNow();
  const [editor, setEditor] = useState<{
    kind: OfferKind;
    offer?: Offer | undefined;
    key: number;
  } | null>(null);
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | OfferStatus>("all");
  const [tier, setTier] = useState<"all" | TierId>("all");
  const [occasion, setOccasion] = useState<(typeof OCCASION_OPTIONS)[number][0]>("all");
  const [sort, setSort] = useState<SortKey>("default");
  const [dateSort, setDateSort] = useState<DateSort | null>(null);
  const [page, setPage] = useState(1);

  const issued = new Map<string, { total: number; used: number }>();
  for (const co of state.customerOffers) {
    const x = issued.get(co.offerId) ?? { total: 0, used: 0 };
    x.total += 1;
    if (co.status === "used") x.used += 1;
    issued.set(co.offerId, x);
  }
  const issuedOf = (o: Offer) => issued.get(o.id) ?? { total: 0, used: 0 };

  const rows = state.offers.filter(
    (o) =>
      (kind === "all" || o.kind === kind) &&
      (status === "all" || offerStatus(o, now) === status) &&
      (tier === "all" || o.tiers.includes(tier)) &&
      (occasion === "all" || (occasion === "birthday") === (o.occasion === "birthday")) &&
      textMatch(`${o.name} ${o.description} ${o.giftProduct ?? ""}`, query),
  );
  if (sort === "ending")
    rows.sort(
      (a, b) =>
        (a.endAt ? Date.parse(a.endAt) : Infinity) - (b.endAt ? Date.parse(b.endAt) : Infinity),
    );
  if (sort === "stock") rows.sort((a, b) => (a.stock ?? Infinity) - (b.stock ?? Infinity));
  if (sort === "issued") rows.sort((a, b) => issuedOf(b).total - issuedOf(a).total);
  if (sort === "name") rows.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const sorted = !dateSort
    ? rows
    : dateSort.key === "issued" || dateSort.key === "stock"
      ? sortByNumber(rows, (o) => (dateSort.key === "issued" ? issuedOf(o).total : o.stock), dateSort.dir)
      : sortByDate(rows, (o) => (dateSort.key === "start" ? o.startAt : o.endAt), dateSort.dir);
  const view = paginate(sorted, page, PAGE_SIZE);
  const summary = offerSummary(rows, state.customerOffers, now);
  const summaryParts = kind === "voucher"
    ? [
        `Tổng cộng ${formatPoints(summary.total)} voucher`,
        `${formatPoints(summary.remaining)} suất quà còn lại`,
        `${formatPoints(summary.issued)} lượt khách đã đổi`,
        `${formatPoints(summary.used)} đã nhận quà tại quầy`,
      ]
    : kind === "coupon"
      ? [
          `Tổng cộng ${formatPoints(summary.total)} coupon`,
          `${formatPoints(summary.remaining)} suất còn lại`,
          `${formatPoints(summary.issued)} lượt khách đã lưu ví`,
          `${formatPoints(summary.used)} đã áp dụng hoá đơn`,
        ]
      : [
          `Tổng cộng ${formatPoints(summary.total)} ưu đãi`,
          `${formatPoints(summary.active)} đang diễn ra`,
          `${formatPoints(summary.remaining)} suất còn lại`,
          `${formatPoints(summary.issued)} lượt đã phát`,
          `${formatPoints(summary.used)} đã dùng`,
        ];
  if (summary.unlimited > 0)
    summaryParts.splice(2, 0, `${formatPoints(summary.unlimited)} ưu đãi không giới hạn suất`);
  const active =
    !!query || status !== "all" || tier !== "all" || occasion !== "all" ||
    sort !== "default" ||
    dateSort !== null;
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };
  const count = (k: OfferKind) => state.offers.filter((o) => o.kind === k).length;

  return (
    <section className="min-w-0 space-y-4">
      <PanelHeader
        icon={Gift}
        title="Kho ưu đãi"
        description="Voucher quà tặng đổi bằng điểm và coupon giảm giá khách lưu miễn phí. Ưu đãi đã có khách nhận chỉ có thể dừng, không xoá được."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditor({ kind: "coupon", key: Date.now() })}
            >
              <Plus />
              Tạo coupon
            </Button>
            <Button size="sm" onClick={() => setEditor({ kind: "voucher", key: Date.now() })}>
              <Plus />
              Tạo voucher
            </Button>
          </>
        }
      />
      <Tabs value={kind} onValueChange={set(setKind)}>
        <TabsList aria-label="Loại ưu đãi" className="h-auto w-full justify-start gap-1 sm:w-auto">
          <TabsTrigger value="all" className="py-2">
            Tất cả ({state.offers.length})
          </TabsTrigger>
          <TabsTrigger value="voucher" className="gap-2 py-2">
            <Gift className="size-4" />
            Voucher ({count("voucher")})
          </TabsTrigger>
          <TabsTrigger value="coupon" className="gap-2 py-2">
            <Ticket className="size-4" />
            Coupon ({count("coupon")})
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <Toolbar
        active={active}
        onReset={() => {
          setQuery("");
          setStatus("all");
          setTier("all");
          setOccasion("all");
          setSort("default");
          setDateSort(null);
          setPage(1);
        }}
      >
        <SearchField
          label="Tìm ưu đãi"
          placeholder="Tên ưu đãi, mô tả hoặc quà tặng…"
          value={query}
          onChange={set(setQuery)}
        />
        <FilterSelect
          label="Trạng thái ưu đãi"
          value={status}
          onChange={set(setStatus)}
          options={STATUS_OPTIONS}
        />
        <FilterSelect
          label="Hạng áp dụng"
          value={tier}
          onChange={set(setTier)}
          options={TIER_FILTER}
        />
        <FilterSelect
          label="Dịp áp dụng"
          value={occasion}
          onChange={set(setOccasion)}
          options={OCCASION_OPTIONS}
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
        aria-label="Tổng kết ưu đãi"
        className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-sm font-semibold tabular"
      >
        {summaryParts.map((part, i) => (
          <span key={part}>
            {i > 0 && <span aria-hidden className="mr-1.5 text-muted-foreground">·</span>}
            {part}
          </span>
        ))}
        {summary.empty > 0 && (
          <span className="text-destructive">
            <span aria-hidden className="mr-1.5 text-muted-foreground">·</span>
            {formatPoints(summary.empty)} {kind === "voucher" ? "hết quà" : kind === "coupon" ? "hết suất" : "hết số lượng"}
          </span>
        )}
      </p>
      <div className="admin-table-wrap">
        <table className="admin-table min-w-[1150px] [&_td]:px-2.5 [&_th]:px-2.5">
          <thead>
            <tr>
              <th>Ưu đãi</th>
              <th>Loại</th>
              <th>Giá trị & điều kiện</th>
              <th>Hạng áp dụng</th>
              <SortTh label="Bắt đầu" sortKey="start" sort={dateSort} onSort={set(setDateSort)} />
              <SortTh
                label="Kết thúc"
                sortKey="end"
                first="asc"
                sort={dateSort}
                onSort={set(setDateSort)}
              />
              <SortTh numeric label="Đã phát" sortKey="issued" sort={dateSort} onSort={set(setDateSort)} />
              <SortTh numeric label="Còn lại" sortKey="stock" sort={dateSort} onSort={set(setDateSort)} />
              <th>Trạng thái</th>
              <th className="sticky right-0 text-center shadow-[-1px_0_0_var(--border)]">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((o) => {
              const st = offerStatus(o, now);
              const [kindLabel, kindTone] = kindOf(o);
              const { total, used } = issuedOf(o);
              const birthday = o.occasion === "birthday";
              const running = o.status === "active";
              return (
                <tr
                  key={o.id}
                  className={cn(st !== "active" && st !== "upcoming" && "bg-muted/25")}
                >
                  <td className="min-w-[200px] max-w-[240px]">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                      <span
                        className="grid size-10 place-items-center rounded-xl bg-secondary text-xl"
                        aria-hidden
                      >
                        {o.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold" title={o.name}>
                          {o.name}
                        </p>
                        {o.description && (
                          <p
                            className="truncate text-xs text-muted-foreground"
                            title={o.description}
                          >
                            {o.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <Pill tone={kindTone}>{kindLabel}</Pill>
                  </td>
                  <td>
                    <p className="whitespace-nowrap font-medium tabular">
                      {o.kind === "voucher"
                        ? `${formatPoints(o.cost ?? 0)} điểm`
                        : o.discount
                          ? formatDiscount(o.discount)
                          : "—"}
                    </p>
                    <p className="max-w-[170px] truncate text-xs text-muted-foreground">
                      {o.kind === "voucher"
                        ? `Quà: ${o.giftProduct ?? "—"}`
                        : o.minOrder
                          ? `Hoá đơn từ ${formatVND(o.minOrder)}`
                          : "Không yêu cầu hoá đơn tối thiểu"}
                    </p>
                  </td>
                  <td>
                    {o.tiers.length === TIERS.length ? (
                      <Pill tone="muted">Tất cả hạng</Pill>
                    ) : (
                      <div className="flex max-w-[112px] flex-wrap gap-1">
                        {o.tiers.map((t) => (
                          <span
                            key={t}
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                              tierChip[t],
                            )}
                          >
                            {tierName(t)}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap tabular">
                    {birthday ? (
                      <span className="block w-[68px] whitespace-normal text-xs leading-tight text-muted-foreground">
                        Đầu tháng sinh
                      </span>
                    ) : o.startAt ? (
                      formatDate(o.startAt)
                    ) : (
                      "—"
                    )}
                  </td>
                  <td
                    className={cn(
                      "whitespace-nowrap tabular",
                      st === "expired" && "text-destructive",
                    )}
                  >
                    {birthday ? (
                      <span className="block w-[68px] whitespace-normal text-xs leading-tight text-muted-foreground">
                        Cuối tháng sinh
                      </span>
                    ) : o.endAt ? (
                      formatDate(o.endAt)
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="text-right">
                    <p className="font-semibold tabular">{total}</p>
                    <p className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {used} đã dùng
                    </p>
                  </td>
                  <td
                    className={cn(
                      "whitespace-nowrap text-right font-semibold tabular",
                      o.stock === 0
                        ? "text-destructive"
                        : o.stock !== null && o.stock <= 6
                          ? "text-warning-foreground"
                          : "",
                    )}
                  >
                    {o.stock === null ? (
                      <span className="font-normal text-muted-foreground">Vô hạn</span>
                    ) : (
                      o.stock
                    )}
                  </td>
                  <td>
                    <Pill tone={STATUS_TONE[st]}>{OFFER_STATUS_LABELS[st]}</Pill>
                  </td>
                  <td className="sticky right-0 bg-card shadow-[-1px_0_0_var(--border)]">
                    <div className="grid grid-cols-[32px_32px_32px] items-center justify-center gap-0.5">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-9"
                            aria-label={`Sửa ${o.name}`}
                            onClick={() => setEditor({ kind: o.kind, offer: o, key: Date.now() })}
                          >
                            <Pencil className="size-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Sửa</TooltipContent>
                      </Tooltip>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-9"
                            aria-label={`${running ? "Dừng" : "Tiếp tục"} ${o.name}`}
                            title={running ? "Dừng" : "Tiếp tục"}
                          >
                            {running ? <Pause className="size-4" /> : <Play className="size-4" />}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              {running ? "Dừng" : "Tiếp tục"} “{o.name}”?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              {running
                                ? "Khách sẽ không nhận thêm được ưu đãi này. Ưu đãi khách đã nhận trước đó vẫn dùng được đến hết hạn."
                                : "Ưu đãi sẽ hiển thị lại trên app cho các hạng áp dụng."}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Huỷ</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => {
                                actions.setOfferStatus(o.id, running ? "stopped" : "active");
                                toast.success(running ? "Đã dừng ưu đãi" : "Đã tiếp tục ưu đãi");
                              }}
                            >
                              Xác nhận
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      <DeleteOfferButton offer={o} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {view.total === 0 && <EmptyRow>Không có ưu đãi phù hợp với bộ lọc.</EmptyRow>}
      </div>
      <Pager label="Phân trang ưu đãi" unit="ưu đãi" {...view} onPage={setPage} />
      {editor && (
        <OfferEditor
          key={editor.key}
          open
          onOpenChange={(v) => !v && setEditor(null)}
          kind={editor.kind}
          offer={editor.offer}
        />
      )}
    </section>
  );
}

function DeleteOfferButton({ offer }: { offer: Offer }) {
  const { state, actions } = useLoyalty();
  const blocked = deleteBlockReason(state, offer.id);
  if (blocked) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            aria-label={blocked}
            className="inline-flex size-9 items-center justify-center"
          >
            <Button
              size="icon"
              variant="ghost"
              className="size-9"
              disabled
              aria-label={`Xoá ${offer.name}`}
            >
              <Trash2 className="size-4" />
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>{blocked}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="size-9 text-destructive hover:text-destructive"
          aria-label={`Xoá ${offer.name}`}
          title={`Xoá ${offer.name}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá “{offer.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Chưa có khách nào {offer.kind === "voucher" ? "đổi" : "lưu"} ưu đãi này. Thao tác xoá
            không thể hoàn tác.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              const r = actions.deleteOffer(offer.id);
              if (r.ok) toast.success(`Đã xoá “${offer.name}”`);
              else toast.error(r.error);
            }}
          >
            Xoá
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
