import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Smartphone, Store, LayoutGrid } from "lucide-react";
import { PrototypeNav } from "@/components/demo/PrototypeNav";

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
    <main className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 sm:py-16">
      <header className="mb-10 max-w-3xl">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-primary">MLS · Loyalty Program</p>
        <h1 className="font-display text-4xl font-extrabold leading-tight sm:text-5xl">MLS Loyalty</h1>
        <p className="mt-4 text-lg text-muted-foreground">Mua tại quầy, điểm về tức thì.</p>
      </header>
      <div className="grid gap-5 md:grid-cols-3">
        {ROLES.map(role => <Link key={role.to} to={role.to} className="group flex min-w-0 flex-col rounded-lg border border-border bg-card p-6 shadow-soft transition hover:border-primary hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="mb-8 flex items-center justify-between"><span className="grid size-14 place-items-center rounded-full bg-secondary text-primary"><role.icon className="size-6" /></span><ArrowUpRight className="size-5 text-muted-foreground transition group-hover:text-primary" /></div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">{role.label}</p>
          <h2 className="font-display text-2xl font-bold">{role.title}</h2>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">{role.items.map(item => <li key={item}>{item}</li>)}</ul>
          <span className="mt-8 font-mono text-sm text-primary">{role.to}</span>
        </Link>)}
      </div>
    </main>
  </div>;
}
