import { Link } from "@tanstack/react-router";
import { ExternalLink, LayoutGrid, Smartphone, Store } from "lucide-react";
import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";

const PAGES = [
  { to: "/app", label: "App khách hàng", icon: Smartphone },
  { to: "/pos", label: "POS tại quầy", icon: Store },
  { to: "/admin", label: "Quản trị", icon: LayoutGrid },
] as const;

/** Prototype-only switcher between actor pages. Each page can also open in a new tab for side-by-side demos. */
export function PrototypeNav({ className }: { className?: string }) {
  return (
    <header className={cn("border-b border-border bg-card", className)}>
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-8">
        <Link to="/" aria-label="MLS Loyalty — Trang chủ" className="min-w-0 whitespace-nowrap font-display text-2xl font-extrabold">
          <span className="text-navigation">MLS</span> Loyalty
        </Link>
        <nav className="grid min-w-0 grid-cols-3 items-center gap-1 sm:flex" aria-label="Chọn giao diện">
          {PAGES.map((p) => (
            <span key={p.to} className="flex min-w-0 items-center sm:shrink-0">
              <Button asChild variant="ghost" className="h-10 w-full rounded-full px-2 text-xs text-muted-foreground sm:w-auto sm:px-3 sm:text-sm data-[status=active]:bg-navigation data-[status=active]:text-navigation-foreground">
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
