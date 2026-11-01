import { createFileRoute } from "@tanstack/react-router";
import { Gift, Hourglass, Star, Users } from "lucide-react";

import { ExceptionControls, ProgramSettings, ResetDemoButton, SystemLog } from "@/components/demo/DemoControls";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { formatDate, formatPoints } from "@/lib/format";
import { useLoyalty } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Quản trị — MLS Loyalty" },
      { name: "description", content: "Trang quản trị MLS Loyalty: cấu hình tỷ lệ tích điểm, chương trình VIP, kho voucher, danh sách thành viên và nhật ký." },
      { property: "og:title", content: "Quản trị — MLS Loyalty" },
      { property: "og:description", content: "Cấu hình chương trình, theo dõi thành viên, kho voucher và nhật ký hệ thống Loyalty MLS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { state } = useLoyalty();
  const totalBalance = state.customers.reduce((s, c) => s + c.balance, 0);
  const stats = [
    { icon: Users, label: "Thành viên", value: state.customers.length.toLocaleString("vi-VN") },
    { icon: Star, label: "Điểm đang lưu hành", value: formatPoints(totalBalance) },
    { icon: Gift, label: "Voucher đã đổi", value: state.customerVouchers.length.toLocaleString("vi-VN") },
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

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
              <h2 className="mb-3 font-display text-lg font-bold">Thành viên</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 font-medium">Khách hàng</th>
                      <th className="py-2 font-medium">Mã thành viên</th>
                      <th className="py-2 font-medium">Hạng</th>
                      <th className="py-2 text-right font-medium">Điểm khả dụng</th>
                      <th className="py-2 text-right font-medium">Tích 12 tháng</th>
                      <th className="py-2 text-right font-medium">Tham gia</th>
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
                        <td className="py-2.5 text-right font-semibold tabular">{formatPoints(c.balance)}</td>
                        <td className="py-2.5 text-right tabular text-muted-foreground">{formatPoints(c.earned12m)}</td>
                        <td className="py-2.5 text-right text-xs text-muted-foreground">{formatDate(c.joinedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
              <h2 className="mb-3 font-display text-lg font-bold">Kho voucher & quà tặng</h2>
              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {state.vouchers.map((v) => (
                  <li key={v.id} className="flex items-center gap-3 rounded-2xl border border-border p-3">
                    <span className="text-2xl" aria-hidden>
                      {v.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{v.name}</p>
                      <p className="text-xs tabular text-muted-foreground">
                        {formatPoints(v.cost)} điểm{v.vipOnly ? " · Chỉ VIP" : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular",
                        v.stock === 0 ? "bg-destructive/15 text-destructive" : v.stock <= 6 ? "bg-warning/20 text-warning-foreground" : "bg-secondary text-secondary-foreground",
                      )}
                    >
                      {v.stock === 0 ? "Hết" : `Còn ${v.stock}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <SystemLog />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-3xl border border-border bg-card p-4 shadow-soft">
              <ProgramSettings />
            </div>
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
