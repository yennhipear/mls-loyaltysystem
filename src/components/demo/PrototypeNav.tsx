import { Link } from "@tanstack/react-router";
import { ExternalLink, Settings2, Smartphone, Store } from "lucide-react";
import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";

const PAGES = [
  { to: "/app", label: "App khách hàng", icon: Smartphone },
  { to: "/pos", label: "POS tại quầy", icon: Store },
  { to: "/admin", label: "Quản trị", icon: Settings2 },
] as const;

/** Prototype-only switcher between actor pages. Each page can also open in a new tab for side-by-side demos. */
export function PrototypeNav({ className }: { className?: string }) {
  return (
    <header className={cn("border-b border-border bg-card/80 backdrop-blur", className)}>
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-8">
        <Link to="/" aria-label="MLS Loyalty — Trang chủ" className="flex min-w-0 items-center gap-2 whitespace-nowrap">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand font-display text-[10px] font-extrabold text-primary-foreground">MLS</span>
          <span className="font-display text-sm font-bold text-foreground">MLS Loyalty</span>
        </Link>
        <nav className="grid min-w-0 grid-cols-3 items-center gap-1 sm:flex" aria-label="Chọn giao diện">
          {PAGES.map((p) => (
            <span key={p.to} className="flex min-w-0 items-center rounded-full bg-muted/70 sm:shrink-0">
              <Button asChild variant="ghost" className="h-10 w-full gap-1.5 rounded-full px-2 text-xs font-medium text-muted-foreground hover:text-foreground sm:w-auto sm:px-3 data-[status=active]:bg-primary data-[status=active]:text-primary-foreground">
              <Link
                to={p.to}
                aria-label={p.label}
                activeOptions={{ exact: true }}
              >
                <p.icon className="size-3.5" />
                <span className="sm:hidden">{p.to === "/app" ? "Khách hàng" : p.to === "/pos" ? "POS quầy" : "Quản trị"}</span><span className="hidden sm:inline">{p.label}</span>
              </Link>
              </Button>
              <Button asChild variant="ghost" size="icon" className="hidden size-7 text-muted-foreground lg:inline-flex">
                <Link
                  to={p.to}
                  target="_blank"
                  rel="noopener"
                  title={`Mở ${p.label} trong tab mới`}
                  aria-label={`Mở ${p.label} trong tab mới`}
                >
                  <ExternalLink className="size-3" />
                </Link>
              </Button>
            </span>
          ))}
        </nav>
      </div>
    </header>
  );
}
