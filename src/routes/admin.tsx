import { createFileRoute } from "@tanstack/react-router";
import { Gift, Hourglass, Star, Ticket, Users, Pencil, Trash2, Settings2, ScrollText } from "lucide-react";

import { OfferEditor } from "@/components/admin/OfferEditor";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useState } from "react";
import { PointsTierConfig } from "@/components/admin/PointsTierConfig";
import { ExceptionControls, ResetDemoButton, SystemLog } from "@/components/demo/DemoControls";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { formatDate, formatPoints } from "@/lib/format";
import { deleteBlockReason, formatDiscount, tierLabel } from "@/lib/loyalty/engine";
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
import { useLoyalty } from "@/lib/loyalty/store";
import type { Offer, OfferKind } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Quản trị — MLS Loyalty" },
      { name: "description", content: "Trang quản trị MLS Loyalty: tỷ lệ tích điểm, ngưỡng hạng, voucher quà tặng, coupon giảm giá, thành viên và nhật ký." },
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
  const [adminTab, setAdminTab] = useState("points");
  const [offerKind, setOfferKind] = useState<OfferKind>("voucher");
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
          <TabsList aria-label="Quản trị chương trình" className="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:grid-cols-4">
            <TabsTrigger value="points" className="gap-2 py-3"><Settings2 className="size-4 shrink-0" />Điểm & hạng</TabsTrigger>
            <TabsTrigger value="offers" className="gap-2 py-3"><Gift className="size-4 shrink-0" />Kho ưu đãi</TabsTrigger>
            <TabsTrigger value="members" className="gap-2 py-3"><Users className="size-4 shrink-0" />Thành viên</TabsTrigger>
            <TabsTrigger value="logs" className="gap-2 py-3"><ScrollText className="size-4 shrink-0" />Nhật ký hệ thống</TabsTrigger>
          </TabsList>
          <TabsContent value="points" forceMount className="mt-6 data-[state=inactive]:hidden"><PointsTierConfig /></TabsContent>
          <TabsContent value="members" forceMount className="mt-6 data-[state=inactive]:hidden">

            <section className="min-w-0 py-2">
              <h2 className="mb-3 font-display text-lg font-bold">Thành viên</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 font-medium">Khách hàng</th>
                      <th className="py-2 font-medium">Mã thành viên</th>
                      <th className="py-2 font-medium">Hạng</th>
                      <th className="py-2 text-right font-medium">Điểm khả dụng</th>
                      <th className="py-2 text-right font-medium">Tích 12 tháng</th>
                      <th className="py-2 text-right font-medium">Ngày sinh</th>
                      <th className="py-2 text-right font-medium">Kênh · Tham gia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.customers.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5">
                          <p className="font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">{c.phone}</p>
                        </td>
                        <td className="py-2.5 font-mono text-xs">{c.memberCode}</td>
                        <td className="py-2.5">
                          <TierBadge tier={c.tier} className="text-[9px]" />
                        </td>
                        <td className={cn("py-2.5 text-right font-semibold tabular", c.balance < 0 && "text-destructive")}>{formatPoints(c.balance)}</td>
                        <td className="py-2.5 text-right tabular text-muted-foreground">{formatPoints(c.earned12m)}</td>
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
                <Button size="sm" onClick={() => setEditor({ kind: offerKind, key: Date.now() })}>+ {offerKind === "voucher" ? "Voucher quà tặng" : "Coupon giảm giá"}</Button>
              </div>
              <Tabs value={offerKind} onValueChange={(value) => { if (value === "voucher" || value === "coupon") setOfferKind(value); }}>
                <TabsList aria-label="Loại ưu đãi" className="mb-4 h-auto w-full justify-start gap-1 sm:w-auto">
                  <TabsTrigger value="voucher" className="gap-2 py-2"><Gift className="size-4" />Voucher quà tặng ({state.offers.filter(o => o.kind === "voucher").length})</TabsTrigger>
                  <TabsTrigger value="coupon" className="gap-2 py-2"><Ticket className="size-4" />Coupon giảm giá ({state.offers.filter(o => o.kind === "coupon").length})</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 font-medium">Ưu đãi</th>
                      <th className="py-2 font-medium">Loại</th>
                      <th className="py-2 font-medium">Giá trị</th>
                      <th className="py-2 font-medium">Hạng áp dụng</th>
                      <th className="py-2 font-medium">Thời gian</th>
                      <th className="py-2 text-right font-medium">Số lượng</th>
                      <th className="py-2 text-right font-medium">Đang chạy</th>
                      <th className="w-24 py-2 text-center font-medium">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.offers.filter((o) => o.kind === offerKind).map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5">
                          <span className="mr-2" aria-hidden>
                            {o.emoji}
                          </span>
                          <span className="font-medium">{o.name}</span>
                          {o.status === "stopped" && <span className="ml-2 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">Đã dừng</span>}
                        </td>
                        <td className="py-2.5 text-xs">{o.kind === "voucher" ? "Voucher quà tặng" : o.occasion === "birthday" ? "Coupon sinh nhật" : "Coupon giảm giá"}</td>
                        <td className="py-2.5 text-xs tabular">{o.kind === "voucher" ? `${formatPoints(o.cost ?? 0)} điểm` : o.discount && formatDiscount(o.discount)}</td>
                        <td className="py-2.5 text-xs text-muted-foreground">{o.tiers.length === 4 ? "Tất cả hạng" : o.tiers.map(tierLabel).join(", ")}</td>
                        <td className="py-2.5 text-xs text-muted-foreground">
                          {o.occasion === "birthday" ? "Tháng sinh của khách" : o.startAt && o.endAt ? `${formatDate(o.startAt)} – ${formatDate(o.endAt)}` : "—"}
                        </td>
                        <td className="py-2.5 text-right">
                          <StockChip offer={o} />
                        </td>
                        <td className="py-2.5 text-right">
                          <Switch aria-label={`Bật/tắt ${o.name}`} checked={o.status === "active"} onCheckedChange={(v) => actions.setOfferStatus(o.id, v ? "active" : "stopped")} />
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="grid grid-cols-[36px_36px] items-center justify-end gap-1">
                            <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-9" aria-label={`Sửa ${o.name}`} onClick={() => setEditor({ kind: o.kind, offer: o, key: Date.now() })}><Pencil className="size-4" /></Button></TooltipTrigger><TooltipContent>Sửa {o.name}</TooltipContent></Tooltip>
                            <DeleteOfferButton offer={o} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
