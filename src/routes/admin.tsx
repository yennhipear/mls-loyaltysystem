import { createFileRoute } from "@tanstack/react-router";
import { Gift, Hourglass, Star, Ticket, Users, Pencil, Trash2, Settings2, ScrollText, ArrowLeftRight, CalendarClock, Search, Pause, Play, Plus, ShieldAlert } from "lucide-react";

import { OfferEditor } from "@/components/admin/OfferEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TransactionsPanel } from "@/components/admin/TransactionsPanel";
import { ExpiryPanel } from "@/components/admin/ExpiryPanel";
import { RiskPanel } from "@/components/admin/RiskPanel";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useState } from "react";
import { PointsTierConfig } from "@/components/admin/PointsTierConfig";
import { ExceptionControls, ResetDemoButton, SystemLog } from "@/components/demo/DemoControls";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { formatDate, formatPoints, formatVND } from "@/lib/format";
import { deleteBlockReason, effectiveCycleEnd, formatDiscount, tierLabel } from "@/lib/loyalty/engine";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

function DeleteOfferButton({ offer }: { offer: Offer }) {
  const { state, actions } = useLoyalty();
  const blocked = deleteBlockReason(state, offer.id);
  if (blocked) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} aria-label={blocked} className="inline-flex size-9 items-center justify-center">
            <Button size="icon" variant="ghost" className="size-9" disabled aria-label={`Xoá ${offer.name}`}><Trash2 className="size-4" /></Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>{blocked}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="icon" variant="ghost" className="size-9 text-destructive hover:text-destructive" aria-label={`Xoá ${offer.name}`} title={`Xoá ${offer.name}`}><Trash2 className="size-4" /></Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá “{offer.name}”?</AlertDialogTitle>
          <AlertDialogDescription>Chưa có khách nào {offer.kind === "voucher" ? "đổi" : "lưu"} ưu đãi này. Thao tác xoá không thể hoàn tác.</AlertDialogDescription>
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
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import type { Offer, OfferKind } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Quản trị — MLS Loyalty" },
      { name: "description", content: "Trang quản trị MLS Loyalty: tỷ lệ tích điểm, điều kiện hạng, kho ưu đãi, chốt kỳ, hết hạn điểm, rủi ro và nhật ký." },
      { property: "og:title", content: "Quản trị — MLS Loyalty" },
      { property: "og:description", content: "Theo dõi thành viên, kho voucher/coupon theo hạng áp dụng và nhật ký hệ thống Loyalty MLS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

const CHANNEL: Record<string, string> = { pos: "Tại quầy", app: "Tự đăng ký app", seed: "Có sẵn" };

function AdminPage() {
  const { state, actions } = useLoyalty();
  const [editor, setEditor] = useState<{ kind: OfferKind; offer?: Offer | undefined; key: number } | null>(null);
  const [adminTab, setAdminTab] = useState("transactions");
  const [offerKind, setOfferKind] = useState("all");
  const [offerQuery, setOfferQuery] = useState("");
  const [offerStatus, setOfferStatus] = useState("all");
  const [memberQuery, setMemberQuery] = useState("");
  const now = useNow();
  const openFlags = state.riskFlags.filter((f) => f.status === "open").length;
  const statusOf = (o: Offer) => o.status === "stopped" ? "stopped" : o.endAt && Date.parse(o.endAt) < now.getTime() ? "expired" : o.stock === 0 ? "empty" : o.startAt && Date.parse(o.startAt) > now.getTime() ? "upcoming" : "active";
  const statusLabels: Record<string, string> = { active: "Đang diễn ra", stopped: "Đã dừng", expired: "Hết hạn", empty: "Hết số lượng", upcoming: "Sắp diễn ra" };
  const visibleOffers = state.offers.filter(o => (offerKind === "all" || o.kind === offerKind) && (offerStatus === "all" || statusOf(o) === offerStatus) && o.name.toLocaleLowerCase("vi").includes(offerQuery.toLocaleLowerCase("vi")));
  const totalBalance = state.customers.reduce((s, c) => s + c.balance, 0);
  const vouchersOut = state.customerOffers.filter((o) => o.kind === "voucher").length;
  const couponsOut = state.customerOffers.filter((o) => o.kind === "coupon").length;
  const stats = [
    { icon: Users, label: "Thành viên", value: state.customers.length.toLocaleString("vi-VN") },
    { icon: Star, label: "Điểm đang lưu hành", value: formatPoints(totalBalance) },
    { icon: Gift, label: "Voucher đã đổi", value: vouchersOut.toLocaleString("vi-VN") },
    { icon: Ticket, label: "Coupon đã lưu", value: couponsOut.toLocaleString("vi-VN") },
    { icon: Hourglass, label: "Hoá đơn chờ đồng bộ", value: state.queue.length.toLocaleString("vi-VN") },
  ];

  return (
    <div className="min-h-screen bg-paper">
      <PrototypeNav />
      <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">Back-office</p>
          <h1 className="font-display text-3xl font-extrabold">Quản trị chương trình</h1>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border bg-card p-4 shadow-soft">
              <s.icon className="size-4 text-primary" />
              <p className="mt-2 font-display text-2xl font-extrabold tabular">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>

        <TooltipProvider>
        <Tabs value={adminTab} onValueChange={setAdminTab} className="min-w-0">
          <TabsList aria-label="Quản trị chương trình" className="grid h-auto w-full grid-cols-2 gap-1 p-1 md:grid-cols-4 xl:grid-cols-7">
            <TabsTrigger value="transactions" className="gap-2 py-3"><ArrowLeftRight className="size-4 shrink-0" />Giao dịch điểm</TabsTrigger>
            <TabsTrigger value="points" className="gap-2 py-3"><Settings2 className="size-4 shrink-0" />Điểm & hạng</TabsTrigger>
            <TabsTrigger value="offers" className="gap-2 py-3"><Gift className="size-4 shrink-0" />Kho ưu đãi</TabsTrigger>
            <TabsTrigger value="members" className="gap-2 py-3"><Users className="size-4 shrink-0" />Thành viên</TabsTrigger>
            <TabsTrigger value="expiry" className="gap-2 py-3"><CalendarClock className="size-4 shrink-0" />Chốt kỳ & hết hạn</TabsTrigger>
            <TabsTrigger value="risk" className="gap-2 py-3"><ShieldAlert className="size-4 shrink-0" />Rủi ro{openFlags > 0 ? ` (${openFlags})` : ""}</TabsTrigger>
            <TabsTrigger value="logs" className="gap-2 py-3"><ScrollText className="size-4 shrink-0" />Nhật ký hệ thống</TabsTrigger>
          </TabsList>
          <TabsContent value="transactions" forceMount className="mt-6 data-[state=inactive]:hidden"><TransactionsPanel /></TabsContent>
          <TabsContent value="expiry" forceMount className="mt-6 data-[state=inactive]:hidden"><ExpiryPanel /></TabsContent>
          <TabsContent value="risk" forceMount className="mt-6 data-[state=inactive]:hidden"><RiskPanel /></TabsContent>
          <TabsContent value="points" forceMount className="mt-6 data-[state=inactive]:hidden"><PointsTierConfig /></TabsContent>
          <TabsContent value="members" forceMount className="mt-6 data-[state=inactive]:hidden">

            <section className="min-w-0 py-2">
              <h2 className="mb-3 font-display text-lg font-bold">Thành viên</h2>
              <Input aria-label="Tìm thành viên" placeholder="Tên, SĐT hoặc mã thành viên…" value={memberQuery} onChange={e => setMemberQuery(e.target.value)} className="mb-4 max-w-lg" />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1080px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 font-medium">Khách hàng</th>
                      <th className="py-2 font-medium">SĐT</th>
                      <th className="py-2 font-medium">Mã thành viên</th>
                      <th className="py-2 font-medium">Hạng</th>
                      <th className="py-2 text-right font-medium">Điểm khả dụng</th>
                      <th className="py-2 font-medium">Hạng bảo lưu</th>
                      <th className="py-2 text-right font-medium">Đơn hợp lệ kỳ này</th>
                      <th className="py-2 text-right font-medium">Chi tiêu kỳ này</th>
                      <th className="py-2 text-right font-medium">Kỳ kết thúc</th>
                      <th className="py-2 text-right font-medium">Ngày sinh</th>
                      <th className="py-2 text-right font-medium">Kênh · Tham gia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.customers.filter(c => `${c.name} ${c.phone} ${c.memberCode}`.toLocaleLowerCase("vi").includes(memberQuery.toLocaleLowerCase("vi"))).map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5">
                          <p className="font-medium">{c.name}</p>
                          {c.restrictions && <p className="text-[11px] text-destructive">Đang bị hạn chế ưu đãi</p>}
                        </td>
                        <td className="py-2.5 font-mono text-xs">{c.phone}</td>
                        <td className="py-2.5 font-mono text-xs">{c.memberCode}</td>
                        <td className="py-2.5">
                          <TierBadge tier={c.tier} className="text-[9px]" />
                        </td>
                        <td className={cn("py-2.5 text-right font-semibold tabular", c.balance < 0 && "text-destructive")}>{formatPoints(c.balance)}</td>
                        <td className="py-2.5 text-xs text-muted-foreground">{tierLabel(c.retainedTier)}</td>
                        <td className="py-2.5 text-right tabular">{c.cycleOrders}</td>
                        <td className={cn("py-2.5 text-right tabular", c.cycleSpend < 0 && "text-destructive")}>{formatVND(c.cycleSpend)}</td>
                        <td className="py-2.5 text-right text-xs tabular text-muted-foreground">{formatDate(effectiveCycleEnd(c, now).toISOString())}</td>
                        <td className="py-2.5 text-right text-xs text-muted-foreground">{c.birthday ? formatDate(`${c.birthday}T12:00:00+07:00`) : "—"}</td>
                        <td className="py-2.5 text-right text-xs text-muted-foreground">
                          {CHANNEL[c.channel ?? "seed"]} · {formatDate(c.joinedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

          </TabsContent>
          <TabsContent value="offers" forceMount className="mt-6 data-[state=inactive]:hidden">
            <section className="min-w-0 py-2">
              <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <h2 className="min-w-0 font-display text-lg font-bold">Kho ưu đãi</h2>
                <div className="flex shrink-0 gap-2"><Button size="sm" variant="outline" onClick={() => setEditor({ kind: "coupon", key: Date.now() })}><Plus />Coupon</Button><Button size="sm" onClick={() => setEditor({ kind: "voucher", key: Date.now() })}><Plus />Voucher</Button></div>
              </div>
              <Tabs value={offerKind} onValueChange={setOfferKind}>
                <TabsList aria-label="Loại ưu đãi" className="mb-4 h-auto w-full justify-start gap-1 sm:w-auto">
                  <TabsTrigger value="all" className="py-2">Tất cả ({state.offers.length})</TabsTrigger>
                  <TabsTrigger value="voucher" className="gap-2 py-2"><Gift className="size-4" />Voucher ({state.offers.filter(o => o.kind === "voucher").length})</TabsTrigger>
                  <TabsTrigger value="coupon" className="gap-2 py-2"><Ticket className="size-4" />Coupon ({state.offers.filter(o => o.kind === "coupon").length})</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]"><div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Tìm ưu đãi" placeholder="Tìm theo tên ưu đãi…" value={offerQuery} onChange={e => setOfferQuery(e.target.value)} className="pl-10" /></div><Select value={offerStatus} onValueChange={setOfferStatus}><SelectTrigger aria-label="Trạng thái ưu đãi"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả trạng thái</SelectItem>{Object.entries(statusLabels).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
              <div className="admin-table-wrap">
                <table className="admin-table min-w-[1100px]">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 font-medium">Ưu đãi</th>
                      <th className="py-2 font-medium">Loại</th>
                      <th className="py-2 font-medium">Giá trị</th>
                      <th className="py-2 font-medium">Hạng áp dụng</th>
                      <th className="py-2 font-medium">Thời gian</th>
                      <th className="py-2 text-right font-medium">Số lượng</th>
                      <th className="py-2 font-medium">Trạng thái</th>
                      <th className="w-24 py-2 text-center font-medium">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleOffers.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5">
                          <span className="mr-2" aria-hidden>
                            {o.emoji}
                          </span>
                          <span className="font-medium">{o.name}</span>
                        </td>
                        <td className="py-2.5 text-xs">{o.kind === "voucher" ? "Voucher quà tặng" : o.occasion === "birthday" ? "Coupon sinh nhật" : "Coupon giảm giá"}</td>
                        <td className="py-2.5 text-xs tabular">{o.kind === "voucher" ? `${formatPoints(o.cost ?? 0)} điểm` : o.discount && formatDiscount(o.discount)}{o.minOrder ? <span className="block text-muted-foreground">Đơn từ {formatVND(o.minOrder)}</span> : null}</td>
                        <td className="py-2.5 text-xs text-muted-foreground">{o.tiers.length === 4 ? "Tất cả hạng" : o.tiers.map(tierLabel).join(", ")}</td>
                        <td className="py-2.5 text-xs text-muted-foreground">
                          {o.occasion === "birthday" ? "Tháng sinh của khách" : o.startAt && o.endAt ? `${formatDate(o.startAt)} – ${formatDate(o.endAt)}` : "—"}
                        </td>
                        <td className="py-2.5 text-right">
                          <StockChip offer={o} />
                          <p className="mt-1 whitespace-nowrap text-[10px] text-muted-foreground">Đã {o.kind === "voucher" ? "đổi" : "lưu"}: {state.customerOffers.filter(co => co.offerId === o.id).length}</p>
                        </td>
                        <td className="py-2.5 text-right">
                          <span className={cn("whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", statusOf(o) === "active" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")}>{statusLabels[statusOf(o)]}</span>
                        </td>
                        <td className="py-2.5 text-right">
                           <div className="grid grid-cols-[36px_36px_36px] items-center justify-end gap-1">
                            <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-9" aria-label={`Sửa ${o.name}`} onClick={() => setEditor({ kind: o.kind, offer: o, key: Date.now() })}><Pencil className="size-4" /></Button></TooltipTrigger><TooltipContent>Sửa {o.name}</TooltipContent></Tooltip>
                             <AlertDialog>
                               <AlertDialogTrigger asChild><Button size="icon" variant="ghost" className="size-9" aria-label={`${o.status === "active" ? "Dừng" : "Tiếp tục"} ${o.name}`} title={o.status === "active" ? "Dừng" : "Tiếp tục"}>{o.status === "active" ? <Pause className="size-4" /> : <Play className="size-4" />}</Button></AlertDialogTrigger>
                               <AlertDialogContent>
                                 <AlertDialogHeader>
                                   <AlertDialogTitle>{o.status === "active" ? "Dừng" : "Tiếp tục"} “{o.name}”?</AlertDialogTitle>
                                   <AlertDialogDescription>{o.status === "active" ? "Khách sẽ không nhận thêm được ưu đãi này. Ưu đãi khách đã nhận trước đó vẫn dùng được đến hết hạn." : "Ưu đãi sẽ hiển thị lại trên app cho các hạng áp dụng."}</AlertDialogDescription>
                                 </AlertDialogHeader>
                                 <AlertDialogFooter>
                                   <AlertDialogCancel>Huỷ</AlertDialogCancel>
                                   <AlertDialogAction onClick={() => { actions.setOfferStatus(o.id, o.status === "active" ? "stopped" : "active"); toast.success(o.status === "active" ? "Đã dừng ưu đãi" : "Đã tiếp tục ưu đãi"); }}>Xác nhận</AlertDialogAction>
                                 </AlertDialogFooter>
                               </AlertDialogContent>
                             </AlertDialog>
                            <DeleteOfferButton offer={o} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visibleOffers.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Không có ưu đãi phù hợp.</p>}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{visibleOffers.length} ưu đãi</p>
            </section>

          </TabsContent>
          <TabsContent value="logs" forceMount className="mt-6 space-y-6 data-[state=inactive]:hidden">
            <SystemLog />
            <details className="border-t border-border py-4">
              <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Công cụ kiểm thử demo</summary>
              <div className="mt-4 max-w-lg space-y-4"><ExceptionControls /><ResetDemoButton /></div>
            </details>
          </TabsContent>
        </Tabs>
        {editor && <OfferEditor key={editor.key} open onOpenChange={(v) => !v && setEditor(null)} kind={editor.kind} offer={editor.offer} />}
        </TooltipProvider>
      </main>
    </div>
  );
}

function StockChip({ offer }: { offer: Offer }) {
  const s = offer.stock;
  return (
    <span
      className={cn(
        "whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular",
        s === null ? "bg-muted text-muted-foreground" : s === 0 ? "bg-destructive/15 text-destructive" : s <= 6 ? "bg-warning/20 text-warning-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {s === null ? "Áp dụng toàn bộ" : s === 0 ? "Hết lượt" : `Còn ${s}`}
    </span>
  );
}
