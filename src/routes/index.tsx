import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Smartphone, Store, LayoutGrid } from "lucide-react";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import loyaltyStillLife from "@/assets/loyalty-still-life.jpg";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "MLS Loyalty — App khách hàng, POS và Quản trị" },
    { name: "description", content: "Chọn App khách hàng, POS tại quầy hoặc Quản trị chương trình MLS Loyalty." },
    { property: "og:title", content: "MLS Loyalty — Chọn giao diện" },
    { property: "og:description", content: "Các giao diện riêng cho khách hàng, thu ngân và quản trị chương trình MLS Loyalty." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: HomePage,
});
const ROLES = [
  { to: "/app", icon: Smartphone, title: "App khách hàng", label: "Thành viên", items: ["Điểm thưởng & hạng thành viên", "Voucher quà tặng & coupon", "Mã QR & lịch sử điểm"] },
  { to: "/pos", icon: Store, title: "POS tại quầy", label: "Nhân viên bán hàng", items: ["Khách hàng & hoá đơn", "Tích điểm & áp dụng ưu đãi", "Trả hàng & đăng ký thành viên"] },
  { to: "/admin", icon: LayoutGrid, title: "Quản trị", label: "Quản trị viên", items: ["Điểm & hạng thành viên", "Kho voucher & coupon", "Thành viên & nhật ký hệ thống"] },
] as const;
function HomePage() {
  return <div className="min-h-screen bg-paper">
    <PrototypeNav />
    <main>
      <header className="relative isolate overflow-hidden border-b border-border">
        <img src={loyaltyStillLife} alt="Bộ sản phẩm chăm sóc da và hộp quà" width={1536} height={1024} className="absolute bottom-0 right-0 -z-10 h-[200px] w-full object-cover object-right sm:h-full sm:object-contain sm:object-right" />
        <div className="mx-auto max-w-[1400px] px-5 pb-[220px] pt-8 sm:px-8 sm:py-20">
          <div className="max-w-[330px]">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-primary">Chương trình thành viên</p>
            <h1 className="font-display text-4xl font-extrabold leading-tight sm:text-5xl">MLS Loyalty</h1>
            <p className="mt-4 max-w-[240px] text-base text-foreground">Mua tại quầy, điểm về tức thì.</p>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] px-5 py-8 sm:px-8">
      <div className="grid gap-4 md:grid-cols-3">
        {ROLES.map(role => <Link key={role.to} to={role.to} className="group flex min-w-0 flex-col rounded-lg border border-border bg-card p-5 shadow-soft transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="mb-5 flex items-center justify-between"><span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><role.icon className="size-5" /></span><ArrowUpRight className="size-5 text-muted-foreground transition group-hover:text-primary" /></div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">{role.label}</p>
          <h2 className="font-display text-2xl font-bold">{role.title}</h2>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">{role.items.map(item => <li key={item}>{item}</li>)}</ul>
        </Link>)}
      </div>
      </div>
    </main>
  </div>;
}
