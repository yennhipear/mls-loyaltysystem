import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, ExternalLink, Gift, LayoutGrid, ScanLine, Smartphone, Sparkles, Store, type LucideIcon } from "lucide-react";

import loyaltyStillLife from "@/assets/loyalty-still-life.jpg";
import { PrototypeNav } from "@/components/demo/PrototypeNav";
import { TierBadge, tierCardClass } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/format";
import { useLoyalty } from "@/lib/loyalty/store";
import type { TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MLS Loyalty — App khách hàng, POS và Quản trị" },
      { name: "description", content: "Chọn App khách hàng, POS tại quầy hoặc Quản trị chương trình MLS Loyalty." },
      { property: "og:title", content: "MLS Loyalty — Chọn giao diện" },
      { property: "og:description", content: "Các giao diện riêng cho khách hàng, thu ngân và quản trị chương trình MLS Loyalty." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const ROLES: { to: "/app" | "/pos" | "/admin"; icon: LucideIcon; tone: string; label: string; title: string; summary: string; items: string[] }[] = [
  {
    to: "/app",
    icon: Smartphone,
    tone: "bg-brand text-primary-foreground",
    label: "Thành viên",
    title: "App khách hàng",
    summary: "Khách theo dõi thứ hạng, điểm thưởng và ưu đãi của mình.",
    items: ["Thẻ hạng và tiến trình duy trì hạng", "Đổi voucher quà tặng, lưu coupon", "Mã thành viên, lịch sử điểm và đơn hàng"],
  },
  {
    to: "/pos",
    icon: Store,
    tone: "card-gold",
    label: "Nhân viên bán hàng",
    title: "POS tại quầy",
    summary: "Thu ngân lập hoá đơn và tích điểm cho khách ngay tại quầy.",
    items: ["Nhận diện khách bằng SĐT, mã hoặc QR", "Quét mã vạch, áp dụng ưu đãi, thanh toán", "Đổi quà bằng voucher và trả hàng"],
  },
  {
    to: "/admin",
    icon: LayoutGrid,
    tone: "card-vip",
    label: "Quản trị viên",
    title: "Quản trị",
    summary: "Cấu hình chương trình và theo dõi toàn bộ hoạt động.",
    items: ["Tỷ lệ tích điểm và điều kiện hạng", "Kho voucher, coupon theo hạng", "Thành viên, chốt kỳ, rủi ro và nhật ký"],
  },
];

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: ScanLine, title: "Nhận diện khách tại quầy", body: "Thu ngân tìm khách bằng số điện thoại, mã thành viên hoặc quét mã trên App." },
  { icon: Sparkles, title: "Thanh toán, điểm về ngay", body: "Điểm tính trên số tiền sau giảm giá và hiện trên App ngay khi hoá đơn hoàn tất." },
  { icon: Gift, title: "Đổi điểm lấy ưu đãi", body: "Khách đổi voucher quà tặng hoặc lưu coupon trên App rồi đưa mã cho thu ngân." },
];

const TIER_IDS: TierId[] = ["member", "silver", "gold", "vip"];

function HomePage() {
  const { state } = useLoyalty();
  const { earnRate, tierRules } = state.settings;

  return (
    <div className="min-h-screen bg-paper">
      <PrototypeNav className="sticky top-0 z-40" />
      <main>
        {/* Hero */}
        <header className="border-b border-border">
          <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary shadow-soft">
                <span className="size-1.5 rounded-full bg-accent" /> Chương trình thành viên
              </p>
              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] sm:text-6xl">
                Mua tại quầy,
                <br />
                <span className="text-primary">điểm về tức thì.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Một chương trình, ba màn hình: khách xem hạng và ưu đãi trên App, thu ngân tích điểm tại quầy, quản trị viên cấu hình toàn bộ chương trình.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 rounded-full px-6 shadow-glow">
                  <Link to="/app">
                    Mở App khách hàng <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-full bg-card px-6">
                  <Link to="/pos">Xem POS tại quầy</Link>
                </Button>
              </div>
              <dl className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-border border-t border-border pt-6">
                {[
                  { value: formatVND(earnRate), label: "= 1 điểm thưởng" },
                  { value: "4 hạng", label: "Thành viên đến Kim cương" },
                  { value: "6 tháng", label: "mỗi kỳ xét hạng" },
                ].map((f, i) => (
                  <div key={f.label} className={cn("min-w-0", i > 0 && "pl-4 sm:pl-6", i < 2 && "pr-3")}>
                    <dt className="font-display text-xl font-extrabold tabular sm:text-2xl">{f.value}</dt>
                    <dd className="mt-1 text-xs text-muted-foreground">{f.label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative min-w-0">
              <div className="overflow-hidden rounded-[2rem] border border-border bg-card p-2 shadow-elevated">
                <img
                  src={loyaltyStillLife}
                  alt="Bộ sản phẩm chăm sóc da và hộp quà"
                  width={1536}
                  height={1024}
                  fetchPriority="high"
                  className="aspect-[4/3] w-full rounded-[1.5rem] object-cover object-[70%_center]"
                />
              </div>
              <div className="absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-elevated sm:-left-6">
                <span className="grid size-10 place-items-center rounded-xl bg-brand text-primary-foreground">
                  <Sparkles className="size-5" />
                </span>
                <span className="leading-tight">
                  <span className="block font-display text-sm font-bold">Điểm cộng ngay khi thanh toán</span>
                  <span className="block text-xs text-muted-foreground">Hiện trên App trong cùng lúc</span>
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Role pages */}
        <section aria-labelledby="roles-heading" className="mx-auto max-w-[1400px] px-5 py-14 sm:px-8">
          <div className="mb-8 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">Ba giao diện</p>
              <h2 id="roles-heading" className="mt-1 font-display text-3xl font-extrabold">Chọn vai trò của bạn</h2>
            </div>
            <p className="max-w-sm text-sm text-muted-foreground">Mỗi vai trò có một trang riêng. Mở hai tab cạnh nhau để thấy dữ liệu đồng bộ ngay giữa các bên.</p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {ROLES.map((role, i) => (
              <article
                key={role.to}
                className="group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-elevated focus-within:ring-2 focus-within:ring-ring"
              >
                <div className={cn("relative flex h-28 items-end justify-between overflow-hidden p-5", role.tone)}>
                  <span className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-background/15 blur-xl" />
                  <span className="grid size-12 place-items-center rounded-2xl bg-background/20 ring-1 ring-background/30 backdrop-blur">
                    <role.icon className="size-6" />
                  </span>
                  <span className="font-display text-5xl font-extrabold leading-none opacity-25">0{i + 1}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{role.label}</p>
                  <h3 className="mt-1 font-display text-2xl font-bold">
                    <Link to={role.to} className="outline-hidden after:absolute after:inset-0">
                      {role.title}
                    </Link>
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">{role.summary}</p>
                  <ul className="mt-4 space-y-2 text-sm">
                    {role.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span className="min-w-0">{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                      Mở {role.title} <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                    </span>
                    <Link
                      to={role.to}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Mở ${role.title} trong tab mới`}
                      className="relative z-10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      Tab mới <ExternalLink className="size-3" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How it works + ranks */}
        <section aria-labelledby="flow-heading" className="border-t border-border bg-card/60">
          <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">Cách hoạt động</p>
              <h2 id="flow-heading" className="mt-1 font-display text-3xl font-extrabold">Một vòng tích điểm – đổi ưu đãi</h2>
              <ol className="mt-7 space-y-6">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="relative flex gap-4">
                    {i < STEPS.length - 1 && <span className="absolute left-5 top-11 h-[calc(100%-1.25rem)] w-px bg-border" />}
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary ring-1 ring-border">
                      <s.icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold">{s.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted-foreground">Hạng thành viên</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold">Bốn hạng, xét mỗi 6 tháng</h2>
              <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                {TIER_IDS.map((id) => {
                  const rule = id === "member" ? null : tierRules[id];
                  return (
                    <li key={id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-soft">
                      <span className={cn("size-11 shrink-0 rounded-xl ring-1 ring-foreground/10", tierCardClass[id])} />
                      <div className="min-w-0">
                        <TierBadge tier={id} />
                        <p className="mt-1 text-xs tabular text-muted-foreground">
                          {rule ? `${rule.orders} đơn và ${formatVND(rule.spend)} trong kỳ` : "Có ngay khi đăng ký"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">Đạt đủ cả số đơn và chi tiêu trong kỳ là lên hạng ngay; điểm thưởng tính riêng với thứ hạng.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-muted-foreground sm:px-8">
          <span>MLS Beauty &amp; Care · MLS Loyalty</span>
          <span>Bản demo — dữ liệu mẫu được lưu trên trình duyệt này.</span>
        </div>
      </footer>
    </div>
  );
}
