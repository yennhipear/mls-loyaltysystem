import { createFileRoute } from "@tanstack/react-router";

import { CustomerApp } from "@/components/app/CustomerApp";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { formatPoints } from "@/lib/format";
import { useLoyalty } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "App khách hàng — MLS Loyalty" },
      { name: "description", content: "App thành viên MLS: xem điểm, lịch sử giao dịch, đổi điểm lấy voucher và nhận thông báo." },
      { property: "og:title", content: "App khách hàng — MLS Loyalty" },
      { property: "og:description", content: "Giao diện app thành viên MLS: điểm thưởng, hạng thành viên và đổi voucher." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppPage,
});

function AppPage() {
  const { state, actions } = useLoyalty();
  return (
    <div className="min-h-screen bg-paper">
      <PrototypeNav />
      <main className="mx-auto flex max-w-[1100px] flex-col items-center gap-6 px-4 py-6 lg:flex-row lg:items-start lg:justify-center">
        <aside className="w-full max-w-[410px] rounded-3xl border border-border bg-card p-4 shadow-soft lg:sticky lg:top-6 lg:max-w-[280px]">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Đăng nhập với tư cách</p>
          <p className="mb-3 mt-1 text-[11px] text-muted-foreground">Chỉ có trong bản demo — app thật sẽ đăng nhập bằng SĐT + OTP.</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none lg:flex-col lg:overflow-visible">
            {state.customers.map((c) => (
              <button
                key={c.id}
                onClick={() => actions.setActiveCustomer(c.id)}
                className={cn(
                  "flex min-w-[170px] items-center gap-2 rounded-xl border p-2 text-left transition lg:min-w-0",
                  c.id === state.activeCustomerId ? "border-primary bg-secondary" : "border-border hover:border-primary/50",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{c.name}</span>
                  <span className="block text-[11px] tabular text-muted-foreground">{formatPoints(c.balance)} điểm</span>
                </span>
                <TierBadge tier={c.tier} className="text-[9px]" />
              </button>
            ))}
          </div>
        </aside>
        <CustomerApp />
      </main>
    </div>
  );
}
