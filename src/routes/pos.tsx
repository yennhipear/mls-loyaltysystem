import { createFileRoute } from "@tanstack/react-router";

import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { PosTerminal } from "@/components/pos/PosTerminal";

export const Route = createFileRoute("/pos")({
  head: () => ({
    meta: [
      { title: "POS tại quầy — MLS Loyalty" },
      { name: "description", content: "Màn hình thu ngân MLS: nhận diện thành viên, lập hoá đơn, thanh toán và cộng điểm cho khách." },
      { property: "og:title", content: "POS tại quầy — MLS Loyalty" },
      { property: "og:description", content: "Giao diện nhân viên quầy: tra cứu SĐT/QR, thanh toán và tích điểm thành viên MLS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PosPage,
});

function PosPage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <PrototypeNav />
      <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 lg:h-[calc(100vh-57px)] lg:min-h-[680px]">
        <PosTerminal />
      </main>
    </div>
  );
}
