import { createFileRoute } from "@tanstack/react-router";

import { CustomerApp } from "@/components/app/CustomerApp";
import { CustomerPicker } from "@/components/demo/DemoControls";
import { PrototypeNav } from "@/components/demo/PrototypeNav";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "App khách hàng — MLS Loyalty" },
      { name: "description", content: "App thành viên MLS: tự đăng ký bằng OTP, xem điểm, đổi voucher quà tặng, lưu coupon giảm giá và nhận thông báo." },
      { property: "og:title", content: "App khách hàng — MLS Loyalty" },
      { property: "og:description", content: "Giao diện app thành viên MLS: đăng ký, điểm thưởng, hạng thành viên và Ưu đãi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppPage,
});

function AppPage() {
  return (
    <div className="min-h-screen bg-paper">
      <PrototypeNav />
      <main className="mx-auto flex max-w-[1100px] flex-col items-center gap-6 px-4 py-6 lg:flex-row lg:items-start lg:justify-center">
        <aside className="w-full max-w-[410px] rounded-3xl border border-border bg-card p-4 shadow-soft lg:sticky lg:top-6 lg:max-w-[280px]">
          <CustomerPicker label="Đăng nhập với tư cách" />
          <p className="mt-3 text-[11px] text-muted-foreground">Chỉ có trong bản demo — app thật đăng nhập bằng SĐT + OTP.</p>
        </aside>
        <CustomerApp />
      </main>
    </div>
  );
}
