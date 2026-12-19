import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  Gift,
  Hourglass,
  ReceiptText,
  Repeat,
  ScrollText,
  Settings2,
  ShieldAlert,
  Star,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { ExpiryPanel } from "@/components/admin/ExpiryPanel";
import { LogsPanel } from "@/components/admin/LogsPanel";
import { MembersPanel } from "@/components/admin/MembersPanel";
import { OffersPanel } from "@/components/admin/OffersPanel";
import { PointsTierConfig } from "@/components/admin/PointsTierConfig";
import { RevenuePanel } from "@/components/admin/RevenuePanel";
import { RiskPanel } from "@/components/admin/RiskPanel";
import { TransactionsPanel } from "@/components/admin/TransactionsPanel";
import { ExceptionControls, ResetDemoButton } from "@/components/demo/DemoControls";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { memberGrowth, salesReport } from "@/lib/admin/sales";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { cycleById, daysUntilVN } from "@/lib/loyalty/engine";
import { PRODUCTS } from "@/lib/loyalty/seed";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Quản trị — MLS Loyalty" },
      {
        name: "description",
        content:
          "Trang quản trị MLS Loyalty: doanh thu, sản phẩm, tỷ lệ tích điểm, điều kiện hạng, kho ưu đãi, chốt kỳ, hết hạn điểm, rủi ro và nhật ký.",
      },
      { property: "og:title", content: "Quản trị — MLS Loyalty" },
      {
        property: "og:description",
        content:
          "Theo dõi thành viên, kho voucher/coupon theo hạng áp dụng và nhật ký hệ thống Loyalty MLS.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

const pct = (part: number, whole: number) =>
  whole === 0 ? "0%" : `${Math.round((part / whole) * 100)}%`;

const TABS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "revenue", label: "Doanh thu", icon: BarChart3 },
  { value: "transactions", label: "Giao dịch điểm", icon: ArrowLeftRight },
  { value: "members", label: "Thành viên", icon: Users },
  { value: "offers", label: "Kho ưu đãi", icon: Gift },
  { value: "points", label: "Điểm & hạng", icon: Settings2 },
  { value: "expiry", label: "Chốt kỳ & hết hạn", icon: CalendarClock },
  { value: "risk", label: "Rủi ro", icon: ShieldAlert },
  { value: "logs", label: "Nhật ký hệ thống", icon: ScrollText },
];

function AdminPage() {
  const { state } = useLoyalty();
  const now = useNow();
  const [adminTab, setAdminTab] = useState("revenue");
  const openFlags = state.riskFlags.filter((f) => f.status === "open").length;
  const cycle = cycleById(state.settings.currentCycleId);
  const inCycle = (iso: string) => {
    const t = Date.parse(iso);
    return t >= cycle.start.getTime() && t <= cycle.end.getTime();
  };
  const sales = salesReport(state.invoices, PRODUCTS, inCycle);
  const growth = memberGrowth(state.invoices, state.customers, inCycle);
  const totalBalance = state.customers.reduce((s, c) => s + c.balance, 0);
  const expiringSoon = state.buckets
    .filter(
      (b) =>
        !b.sweptAt &&
        daysUntilVN(now, new Date(b.expiresAt)) >= 0 &&
        daysUntilVN(now, new Date(b.expiresAt)) <= 30,
    )
    .reduce((s, b) => s + b.remaining, 0);
  const usedOffers = state.customerOffers.filter((o) => o.status === "used").length;
  const needsAttention = openFlags > 0 || state.queue.length > 0;
  const stats: { icon: LucideIcon; label: string; value: string; note: string }[] = [
    {
      icon: Wallet,
      label: "Doanh thu thuần",
      value: formatVND(sales.netRevenue),
      note: `Sau giảm giá và ${formatVND(sales.refundTotal)} hoàn trả`,
    },
    {
      icon: ReceiptText,
      label: "Đơn hàng",
      value: sales.invoiceCount.toLocaleString("vi-VN"),
      note: `${sales.memberInvoices} thành viên · ${sales.guestInvoices} khách lẻ`,
    },
    {
      icon: Users,
      label: "Tổng thành viên",
      value: growth.members.toLocaleString("vi-VN"),
      note: `${growth.buyers} có đơn trong kỳ · ${pct(growth.buyers, growth.members)}`,
    },
    {
      icon: UserPlus,
      label: "Thành viên mới",
      value: growth.newMembers.toLocaleString("vi-VN"),
      note: `Gia nhập trong kỳ · ${pct(growth.newMembers, growth.members)} tổng thành viên`,
    },
    {
      icon: Repeat,
      label: "Tỷ lệ khách tái mua",
      value: pct(growth.repeatBuyers, growth.buyers),
      note: `${growth.repeatBuyers}/${growth.buyers} khách mua từ 2 đơn trở lên`,
    },
    {
      icon: Star,
      label: "Điểm đang lưu hành",
      value: formatPoints(totalBalance),
      note: `${formatPoints(expiringSoon)} điểm hết hạn trong 30 ngày`,
    },
  ];
  const panel = "mt-6 data-[state=inactive]:hidden";

  return (
    <div className="min-h-screen bg-paper">
      <PrototypeNav />
      <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-8">
        <div className="grid grid-cols-1 items-end gap-3 xl:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              Back-office
            </p>
            <h1 className="font-display text-3xl font-extrabold">Quản trị chương trình</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <p className="rounded-full border border-border bg-card px-4 py-2 text-xs text-muted-foreground">
              Kỳ xét hạng đang mở:{" "}
              <span className="font-semibold text-foreground tabular">
                {formatDate(cycle.start.toISOString())} – {formatDate(cycle.end.toISOString())}
              </span>
            </p>
            <p className="rounded-full border border-border bg-card px-4 py-2">
              Ưu đãi đã phát:{" "}
              <span className="font-semibold text-foreground tabular">
                {state.customerOffers.length}
              </span>{" "}
              · {usedOffers} đã dùng
            </p>
            <p
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-4 py-2",
                needsAttention
                  ? "border-warning bg-warning/25 font-semibold text-warning-foreground"
                  : "border-border bg-card",
              )}
            >
              <Hourglass className="size-3.5 shrink-0" />
              {state.queue.length} hoá đơn chờ đồng bộ · {openFlags} cờ rủi ro
            </p>
          </div>
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Tổng quan kỳ xét hạng đang mở
        </p>
        <div className="-mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border bg-card p-4 shadow-soft">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                  <s.icon className="size-4" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold tabular">{s.value}</p>
              <p className="mt-1 border-t border-border pt-2 text-[11px] text-muted-foreground">
                {s.note}
              </p>
            </div>
          ))}
        </div>

        <TooltipProvider>
          <Tabs value={adminTab} onValueChange={setAdminTab} className="min-w-0">
            <TabsList
              aria-label="Quản trị chương trình"
              className="grid h-auto w-full grid-cols-2 gap-1 p-1 md:grid-cols-4 xl:grid-cols-8"
            >
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value} className="gap-1.5 px-2 py-3">
                  <t.icon className="size-4 shrink-0" />
                  {t.label}
                  {t.value === "risk" && openFlags > 0 ? ` (${openFlags})` : ""}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="revenue" forceMount className={panel}>
              <RevenuePanel />
            </TabsContent>
            <TabsContent value="transactions" forceMount className={panel}>
              <TransactionsPanel />
            </TabsContent>
            <TabsContent value="members" forceMount className={panel}>
              <MembersPanel />
            </TabsContent>
            <TabsContent value="offers" forceMount className={panel}>
              <OffersPanel />
            </TabsContent>
            <TabsContent value="points" forceMount className={panel}>
              <PointsTierConfig />
            </TabsContent>
            <TabsContent value="expiry" forceMount className={panel}>
              <ExpiryPanel />
            </TabsContent>
            <TabsContent value="risk" forceMount className={panel}>
              <RiskPanel />
            </TabsContent>
            <TabsContent value="logs" forceMount className={cn(panel, "space-y-6")}>
              <LogsPanel />
              <details className="border-t border-border py-4">
                <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                  Công cụ kiểm thử demo
                </summary>
                <div className="mt-4 max-w-lg space-y-4">
                  <ExceptionControls />
                  <ResetDemoButton />
                </div>
              </details>
            </TabsContent>
          </Tabs>
        </TooltipProvider>
      </main>
    </div>
  );
}
