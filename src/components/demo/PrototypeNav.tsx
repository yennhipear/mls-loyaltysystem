import { Link } from "@tanstack/react-router";
import { CalendarClock, ExternalLink, Settings2, Smartphone, Store } from "lucide-react";

import { formatDate } from "@/lib/format";
import { useLoyalty, useNow } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

const PAGES = [
  { to: "/app", label: "App khách hàng", short: "Khách hàng", icon: Smartphone },
  { to: "/pos", label: "POS tại quầy", short: "POS quầy", icon: Store },
  { to: "/admin", label: "Quản trị", short: "Quản trị", icon: Settings2 },
] as const;

/** Shared top bar: brand at left, one switcher for the three role pages at right. Each page can also open in a new tab for side-by-side demos. */
export function PrototypeNav({ className }: { className?: string }) {
  const { state } = useLoyalty();
  const now = useNow();
  // Only shown once the Admin demo clock was moved, so the server-rendered header never depends on the time
  const clockMoved = (state.settings.clockOffsetMs || 0) !== 0;

  return (
    <header className={cn("border-b border-border bg-card/85 backdrop-blur", className)}>
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-3 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-8">
        <Link to="/" aria-label="MLS Loyalty — Trang chủ" className="group flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand font-display text-[11px] font-extrabold text-primary-foreground shadow-soft transition group-hover:shadow-glow">
            MLS
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-base font-bold text-foreground">MLS Loyalty</span>
            <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">Beauty &amp; Care</span>
          </span>
        </Link>

        <div className="flex min-w-0 items-center gap-3">
          {clockMoved && (
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-accent/30 px-3 py-1.5 text-xs font-medium text-accent-foreground xl:inline-flex">
              <CalendarClock className="size-3.5" /> Ngày mô phỏng {formatDate(now.toISOString())}
            </span>
          )}
          <nav
            aria-label="Chọn giao diện"
            className="grid min-w-0 flex-1 grid-cols-3 gap-1 rounded-full border border-border bg-background/80 p-1 shadow-soft sm:flex sm:flex-none"
          >
            {PAGES.map((p) => (
              <span key={p.to} className="flex min-w-0 items-center">
                <Link
                  to={p.to}
                  aria-label={p.label}
                  activeOptions={{ exact: true }}
                  className="inline-flex h-9 w-full min-w-0 items-center justify-center gap-1 rounded-full px-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring data-[status=active]:bg-primary data-[status=active]:text-primary-foreground data-[status=active]:shadow-soft sm:w-auto sm:gap-1.5 sm:px-4 sm:text-[13px]"
                >
                  <p.icon className="size-4 shrink-0" />
                  <span className="truncate sm:hidden">{p.short}</span>
                  <span className="hidden sm:inline">{p.label}</span>
                </Link>
                <Link
                  to={p.to}
                  target="_blank"
                  rel="noopener"
                  title={`Mở ${p.label} trong tab mới`}
                  aria-label={`Mở ${p.label} trong tab mới`}
                  className="ml-0.5 hidden size-7 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition hover:bg-muted hover:text-foreground lg:grid"
                >
                  <ExternalLink className="size-3" />
                </Link>
              </span>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
