import { Link } from "@tanstack/react-router";
import { ExternalLink, LayoutGrid, Settings2, Smartphone, Store } from "lucide-react";

import { cn } from "@/lib/utils";

const PAGES = [
  { to: "/", label: "Tổng quan demo", icon: LayoutGrid },
  { to: "/app", label: "App khách hàng", icon: Smartphone },
  { to: "/pos", label: "POS quầy", icon: Store },
  { to: "/admin", label: "Quản trị", icon: Settings2 },
] as const;

/** Prototype-only switcher between actor pages. Each page can also open in a new tab for side-by-side demos. */
export function PrototypeNav({ className }: { className?: string }) {
  return (
    <header className={cn("border-b border-border bg-card/80 backdrop-blur", className)}>
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-xl bg-brand font-display text-[10px] font-extrabold text-primary-foreground">
            MLS
          </span>
          <span className="hidden font-display text-sm font-bold sm:inline">Loyalty · Prototype</span>
        </Link>
        <nav className="flex flex-1 flex-wrap items-center gap-1" aria-label="Chọn giao diện">
          {PAGES.map((p) => (
            <span key={p.to} className="flex items-center rounded-full bg-muted/70">
              <Link
                to={p.to}
                activeOptions={{ exact: true }}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground"
              >
                <p.icon className="size-3.5" />
                {p.label}
              </Link>
              {p.to !== "/" && (
                <Link
                  to={p.to}
                  target="_blank"
                  rel="noopener"
                  title={`Mở ${p.label} trong tab mới`}
                  aria-label={`Mở ${p.label} trong tab mới`}
                  className="grid size-7 place-items-center rounded-full text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="size-3" />
                </Link>
              )}
            </span>
          ))}
        </nav>
        <p className="hidden text-[11px] text-muted-foreground lg:block">Mở nhiều tab — dữ liệu demo tự đồng bộ</p>
      </div>
    </header>
  );
}
