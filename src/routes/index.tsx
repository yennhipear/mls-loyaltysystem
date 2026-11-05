import { createFileRoute } from "@tanstack/react-router";
import { Gift, Store, UserPlus } from "lucide-react";

import { CustomerApp } from "@/components/app/CustomerApp";
import { DemoControls, SystemLog } from "@/components/demo/DemoControls";
import { PosTerminal } from "@/components/pos/PosTerminal";
import { PrototypeNav } from "@/components/demo/PrototypeNav";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MLS Loyalty — Prototype tích điểm, ưu đãi & đăng ký" },
      {
        name: "description",
        content:
          "Prototype click được cho tích điểm tại quầy (UC-01), nhận ưu đãi voucher/coupon (UC-02) và đăng ký thành viên (UC-03) của MLS Loyalty.",
      },
      { property: "og:title", content: "MLS Loyalty — Prototype tích điểm, ưu đãi & đăng ký" },
      {
        property: "og:description",
        content:
          "Mô phỏng POS tại quầy và app khách hàng của chương trình khách hàng thân thiết MLS.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FLOWS = [
  {
    icon: Store,
    title: "1 · Tích điểm khi mua hàng",
    ref: "UC-01",
    steps: ["POS: “Quét QR trên app” hoặc tra SĐT/tên", "Chạm sản phẩm để thêm vào hoá đơn", "Hoàn tất thanh toán → điểm vào app"],
  },
  {
    icon: Gift,
    title: "2 · Nhận ưu đãi",
    ref: "UC-02",
    steps: ["App: mục “Ưu đãi”, lọc theo loại", "Voucher: Đổi → Xác nhận (trừ điểm)", "Coupon: Lưu miễn phí → Ưu đãi của tôi"],
  },
  {
    icon: UserPlus,
    title: "3 · Đăng ký thành viên",
    ref: "UC-03",
    steps: ["POS: “Đăng ký thành viên mới”", "Hoặc app: chọn “Khách mới” → OTP", "Nhận mã thành viên, hạng Thành viên"],
  },
];

function Index() {
  return (
    <div className="min-h-screen bg-paper">
      <PrototypeNav />
      <header className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-4 px-6 pb-4 pt-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Prototype · BRD v2.0
          </p>
          <h1 className="font-display text-3xl font-extrabold md:text-4xl">
            MLS Loyalty <span className="text-primary-glow">— tích điểm & ưu đãi</span>
          </h1>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {FLOWS.map((f) => (
            <div
              key={f.ref}
              className="rounded-2xl border border-border bg-card/80 p-3 shadow-soft backdrop-blur"
            >
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <f.icon className="size-4 text-primary" /> {f.title}
              </p>
              <ol className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                {f.steps.map((s, i) => (
                  <li key={s}>
                    <span className="font-semibold text-foreground">{i + 1}.</span> {s}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-6 px-6 pb-10 xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="min-w-0 space-y-6">
          <section aria-label="POS tại quầy" className="xl:h-[700px]">
            <PosTerminal />
          </section>
          <div className="grid gap-6 md:grid-cols-[300px_minmax(0,1fr)]">
            <DemoControls />
            <SystemLog />
          </div>
        </div>
        <aside aria-label="App khách hàng" className="xl:sticky xl:top-6 xl:self-start">
          <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            App khách hàng
          </p>
          <CustomerApp />
        </aside>
      </main>
    </div>
  );
}
