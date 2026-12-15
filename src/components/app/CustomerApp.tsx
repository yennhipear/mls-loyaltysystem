import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bell, Gift, Home, Star, Ticket, UserRound } from "lucide-react";

import { AccountScreen } from "@/components/app/AccountScreen";
import { HomeScreen } from "@/components/app/HomeScreen";
import { MyOffersScreen } from "@/components/app/MyOffersScreen";
import { OffersScreen } from "@/components/app/OffersScreen";
import { PhoneSheet } from "@/components/app/PhoneSheet";
import { RewardsScreen } from "@/components/app/RewardsScreen";
import { SignupScreen } from "@/components/app/SignupScreen";
import { formatDateTime } from "@/lib/format";
import { useLoyalty, useSignedInCustomer } from "@/lib/loyalty/store";
import type { AppNotification } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

type Tab = "home" | "offers" | "mine" | "points" | "account";
const TITLES: Record<Tab, string> = {
  home: "MLS Beauty & Care",
  offers: "Ưu đãi",
  mine: "Ưu đãi của tôi",
  points: "Điểm thưởng của tôi",
  account: "Tài khoản",
};
const NAV: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Trang chủ", icon: Home },
  { id: "offers", label: "Ưu đãi", icon: Gift },
  { id: "mine", label: "Của tôi", icon: Ticket },
  { id: "points", label: "Điểm", icon: Star },
  { id: "account", label: "Tài khoản", icon: UserRound },
];

export function CustomerApp() {
  const { state, actions } = useLoyalty();
  const customer = useSignedInCustomer();
  const [tab, setTabRaw] = useState<Tab>("home");
  const [pointsView, setPointsView] = useState<"points" | "orders">("points");
  const setTab = (t: Tab) => {
    setPointsView("points");
    setTabRaw(t);
  };
  const openOrderHistory = () => {
    setPointsView("orders");
    setTabRaw("points");
  };
  const [showInbox, setShowInbox] = useState(false);
  const [banner, setBanner] = useState<AppNotification | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const seen = useRef<Set<string> | null>(null);
  // Only notifications created after this app was opened pop up as a banner (avoids replaying history after hydrate/sync)
  const openedAt = useRef(new Date().toISOString());
  const customerId = customer?.id ?? "";

  // A notification that failed to send never reached the phone
  const mine = state.notifications.filter((n) => n.customerId === customerId && n.delivery !== "failed");
  const unread = mine.filter((n) => !n.read).length;

  // Push-style banner for new notifications
  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(state.notifications.map((n) => n.id));
      return;
    }
    const fresh = state.notifications.filter((n) => !seen.current!.has(n.id));
    fresh.forEach((n) => seen.current!.add(n.id));
    const forMe = fresh.find((n) => n.customerId === customerId && n.delivery !== "failed" && n.createdAt >= openedAt.current);
    if (forMe) setBanner(forMe);
  }, [state.notifications, customerId]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 4500);
    return () => clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tab, customerId]);

  // Fresh session lands on the home tab
  useEffect(() => {
    setTab("home");
    setShowInbox(false);
  }, [customerId]);

  return (
    <div className="relative mx-auto h-[812px] w-[390px] shrink-0 rounded-[3.2rem] border-[10px] border-foreground bg-foreground shadow-elevated">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[2.6rem] bg-background bg-paper">
        {/* Status bar */}
        <div className="flex items-center justify-between px-7 pt-3 text-xs font-semibold">
          <span>9:41</span>
          <span className="absolute left-1/2 top-2 h-6 w-28 -translate-x-1/2 rounded-full bg-foreground" />
          <span>100%</span>
        </div>

        {customer ? (
          <>
            {/* App bar */}
            <div className="flex items-center gap-2 px-4 pb-2 pt-3">
              {tab !== "home" ? (
                <button onClick={() => setTab("home")} className="grid size-9 place-items-center rounded-full hover:bg-muted" aria-label="Quay lại">
                  <ArrowLeft className="size-5" />
                </button>
              ) : (
                <div className="grid size-9 place-items-center rounded-full bg-brand font-display text-xs font-extrabold text-primary-foreground">MLS</div>
              )}
              <h1 className="flex-1 text-center font-display text-base font-bold">{TITLES[tab]}</h1>
              <button
                onClick={() => {
                  setShowInbox(true);
                  actions.markNotificationsRead(customerId);
                }}
                className="relative grid size-9 place-items-center rounded-full hover:bg-muted"
                aria-label="Thông báo"
              >
                <Bell className="size-5" />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {unread}
                  </span>
                )}
              </button>
            </div>

            {/* Push banner */}
            {banner && (
              <button
                onClick={() => {
                  setBanner(null);
                  setShowInbox(true);
                  actions.markNotificationsRead(customerId);
                }}
                className="absolute inset-x-3 top-12 z-50 flex animate-slide-down items-start gap-3 rounded-2xl border border-border bg-card/95 p-3 text-left shadow-elevated backdrop-blur"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand font-display text-[10px] font-extrabold text-primary-foreground">MLS</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{banner.title}</span>
                  <span className="block text-xs text-muted-foreground">{banner.body}</span>
                </span>
              </button>
            )}

            {/* Content */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-none">
              {tab === "home" && <HomeScreen go={setTab} onOrderHistory={openOrderHistory} />}
              {tab === "offers" && <OffersScreen onViewMine={() => setTab("mine")} />}
              {tab === "mine" && <MyOffersScreen onBrowse={() => setTab("offers")} />}
              {tab === "points" && <RewardsScreen initialView={pointsView} onRedeem={() => setTab("offers")} />}
              {tab === "account" && <AccountScreen />}
            </div>

            {/* Bottom nav */}
            <nav className="grid grid-cols-5 border-t border-border bg-card px-1 pb-5 pt-2">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setTab(n.id)}
                  className={cn("flex flex-col items-center gap-0.5 py-1 text-[11px]", tab === n.id ? "font-semibold text-primary" : "text-muted-foreground")}
                >
                  <n.icon className={cn("size-5", tab === n.id && "fill-primary/15")} />
                  {n.label}
                </button>
              ))}
            </nav>

            <PhoneSheet open={showInbox} onClose={() => setShowInbox(false)}>
              <h3 className="mb-3 font-display text-lg font-bold">Thông báo</h3>
              {mine.length === 0 && <p className="text-sm text-muted-foreground">Chưa có thông báo</p>}
              <ul className="space-y-2">
                {mine.slice(0, 15).map((n) => (
                  <li key={n.id} className="rounded-xl border border-border p-3">
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            </PhoneSheet>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto scrollbar-none">
            <SignupScreen />
          </div>
        )}
      </div>
    </div>
  );
}
