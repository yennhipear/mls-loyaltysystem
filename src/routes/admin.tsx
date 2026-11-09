import { createFileRoute } from "@tanstack/react-router";
import { Gift, Hourglass, Star, Ticket, Users } from "lucide-react";

import { OfferEditor } from "@/components/admin/OfferEditor";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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
      <span title={blocked} className="inline-flex flex-col items-end">
        <Button size="sm" variant="ghost" disabled aria-label={`Xoá ${offer.name}`}>Xoá</Button>
        <span className="max-w-[9rem] text-right text-[10px] leading-tight text-muted-foreground">{blocked}</span>
      </span>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">Xoá</Button>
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

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <PointsTierConfig />

            <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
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

            <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">Quản lý voucher & coupon</h2>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditor({ kind: "coupon", key: Date.now() })}>+ Coupon giảm giá</Button>
                  <Button size="sm" onClick={() => setEditor({ kind: "voucher", key: Date.now() })}>+ Voucher quà tặng</Button>
                </div>
              </div>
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
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.offers.map((o) => (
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
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setEditor({ kind: o.kind, offer: o, key: Date.now() })}>Sửa</Button>
                            <DeleteOfferButton offer={o} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {editor && <OfferEditor key={editor.key} open onOpenChange={(v) => !v && setEditor(null)} kind={editor.kind} offer={editor.offer} />}
            <SystemLog />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-3xl border border-border bg-card p-4 shadow-soft">
              <ExceptionControls />
            </div>
            <ResetDemoButton />
          </aside>
        </div>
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
