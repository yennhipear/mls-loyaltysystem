import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";

import * as engine from "./engine";
import { createSeedState } from "./seed";
import type { Customer, LoyaltyState, Settings, TierRules } from "./types";

/** Bumped whenever the data model/seed changes (v11: expanded, paginated POS catalog) so old demo data is not reused. */
export const STORAGE_KEY = "mls-loyalty-prototype-v12";

export function createStore() {
  let state: LoyaltyState = createSeedState();
  /** What SSR rendered; components hydrating after localStorage was loaded must hydrate from this, then update. */
  const initial = state;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  const set = (next: LoyaltyState) => {
    state = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    notify();
  };
  const get = () => state;
  /** Demo clock — every rule runs at this time so cycle close and expiry can be shown */
  const now = () => engine.demoNow(state);

  return {
    get,
    getServerSnapshot: () => initial,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    hydrate() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          state = JSON.parse(raw) as LoyaltyState;
          notify();
        }
      } catch {
        /* ignore */
      }
    },
    /** Cross-tab sync: /app, /pos and /admin opened in separate tabs share one demo state. */
    connect() {
      const onStorage = (e: StorageEvent) => {
        if (e.key !== STORAGE_KEY) return;
        try {
          state = e.newValue ? (JSON.parse(e.newValue) as LoyaltyState) : createSeedState();
          notify();
        } catch {
          /* ignore */
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
    actions: {
      reset() {
        set(engine.appendLog(createSeedState(), "DEMO", "Khôi phục dữ liệu mẫu"));
      },
      setNotificationPrefs(customerId: string, prefs: import("./types").NotificationPrefs) {
        set(engine.setNotificationPrefs(get(), customerId, prefs));
      },
      setActiveCustomer(id: string) {
        set({ ...get(), activeCustomerId: id });
      },
      updateSettings(patch: Partial<Settings>, ref = "DEMO", message?: string) {
        let next = { ...get(), settings: { ...get().settings, ...patch } };
        if (message) next = engine.appendLog(next, ref, message, "info");
        set(next);
      },
      logEvent(ref: string, message: string, level: "info" | "success" | "warn" | "error" = "info") {
        set(engine.appendLog(get(), ref, message, level, now()));
      },
      register(input: Parameters<typeof engine.registerMember>[1]) {
        const res = engine.registerMember(get(), input, now());
        set(res.state);
        return res;
      },
      updateBirthday(customerId: string, birthday: string) {
        set(engine.updateBirthday(get(), customerId, birthday, now()));
      },
      /** `amount` = goods amount actually paid, after discounts and coupon */
      purchase(input: { customerId: string; invoiceId: string; amount: number; discount?: number }) {
        const { state: next, outcome } = engine.applyPurchase(get(), input, now());
        set(next);
        return outcome;
      },
      queuePurchase(input: { customerId: string; invoiceId: string; amount: number; discount?: number }) {
        set(engine.queuePurchase(get(), input, now()));
      },
      recordSale(input: Parameters<typeof engine.recordSale>[1]) {
        set(engine.recordSale(get(), input, now()));
      },
      acceptReturn(input: { invoiceId: string; lines: engine.ReturnLineInput[] }) {
        const res = engine.acceptReturn(get(), input, now());
        set(res.state);
        return res;
      },
      applyReturnPoints(input: { invoiceId: string; returnId: string }) {
        const res = engine.applyReturnPoints(get(), input, now());
        set(res.state);
        return res.outcome;
      },
      queueReturn(input: { invoiceId: string; returnId: string }) {
        set(engine.queueReturn(get(), input, now()));
      },
      saveEarnRate(input: { rate: number; baseVersion: number; actor: string }) {
        const res = engine.saveEarnRate(get(), input, now());
        set(res.state);
        return res;
      },
      saveTierRules(input: { rules: TierRules; minOrderValue: number; baseVersion: number; actor: string }) {
        const res = engine.saveTierRules(get(), input, now());
        set(res.state);
        return res;
      },
      syncQueue() {
        const res = engine.syncQueue({ ...get(), settings: { ...get().settings, loyaltyOffline: false } }, now());
        set(engine.appendLog(res.state, "Hàng đợi", `Loyalty hoạt động trở lại — đồng bộ bù ${res.synced} giao dịch`, "success", now()));
        return res.synced;
      },
      /** Scheduler work: release stale holds, close ended cycles, expire buckets, send reminders */
      runJobs() {
        const res = engine.runScheduledJobs(get(), now());
        set(res.state);
        return res.summary;
      },
      /** Demo: move the clock to `to` (or back to the real time with null) and run the scheduler */
      setClock(to: Date | null) {
        const offset = to ? to.getTime() - Date.now() : 0;
        state = { ...get(), settings: { ...get().settings, clockOffsetMs: offset } };
        const res = engine.runScheduledJobs(state, now());
        set(res.state);
        return res.summary;
      },
      resolveRiskFlag(input: Parameters<typeof engine.resolveRiskFlag>[1]) {
        const res = engine.resolveRiskFlag(get(), input, now());
        if (res.ok) set(res.state);
        return res;
      },
      resendNotification(id: string) {
        set(engine.resendNotification(get(), id, now()));
      },
      saveOffer(draft: engine.OfferDraft) {
        const res = engine.saveOffer(get(), draft, now());
        set(res.state);
        return res;
      },
      deleteOffer(offerId: string) {
        const res = engine.deleteOffer(get(), offerId, now());
        if (res.ok) set(res.state);
        return res;
      },
      setOfferStatus(offerId: string, status: "active" | "stopped") {
        set(engine.setOfferStatus(get(), offerId, status, now()));
      },
      claimOffer(customerId: string, offerId: string) {
        const res = engine.claimOffer(get(), customerId, offerId, now());
        set(res.state);
        return res;
      },
      /** POS scans an offer for the open invoice: it is held, not yet used */
      redeemOfferAtPos(input: Parameters<typeof engine.redeemOfferAtPos>[1]) {
        const res = engine.redeemOfferAtPos(engine.releaseExpiredHolds(get(), now()).state, input, now());
        set(res.state);
        return res;
      },
      unapplyOfferAtPos(input: { offerId: string; invoiceId: string }) {
        set(engine.unapplyOfferAtPos(get(), input, now()));
      },
      /** Payment succeeded: held offers become "Đã dùng" */
      finalizeInvoiceOffers(input: { invoiceId: string; offerIds: string[] }) {
        const res = engine.finalizeInvoiceOffers(get(), input, now());
        set(res.state);
        return res;
      },
      /** "Đổi quà bằng voucher" — no purchase, no invoice */
      redeemVoucherGift(code: string) {
        const res = engine.redeemVoucherGift(engine.releaseExpiredHolds(get(), now()).state, { code }, now());
        set(res.state);
        return res;
      },
      markNotificationsRead(customerId: string) {
        const s = get();
        if (!s.notifications.some((n) => n.customerId === customerId && !n.read)) return;
        set({ ...s, notifications: s.notifications.map((n) => (n.customerId === customerId ? { ...n, read: true } : n)) });
      },
    },
  };
}

type Store = ReturnType<typeof createStore>;
const StoreContext = createContext<Store | null>(null);

export function LoyaltyProvider({ children }: { children: ReactNode }) {
  const ref = useRef<Store | null>(null);
  if (!ref.current) ref.current = createStore();
  useEffect(() => {
    ref.current!.hydrate();
    return ref.current!.connect();
  }, []);
  return <StoreContext.Provider value={ref.current}>{children}</StoreContext.Provider>;
}

function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error("LoyaltyProvider missing");
  return s;
}

export function useLoyalty() {
  const store = useStore();
  const state = useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
  return useMemo(() => ({ state, actions: store.actions }), [state, store]);
}

/** The demo clock as a Date (real time unless moved from the admin "Tác vụ" panel). */
export function useNow(): Date {
  const { state } = useLoyalty();
  const offset = state.settings.clockOffsetMs || 0;
  return useMemo(() => new Date(Date.now() + offset), [offset, state]);
}

/** Signed-in customer on the demo app, or null when signed out (self sign-up). */
export function useSignedInCustomer(): Customer | null {
  const { state } = useLoyalty();
  return state.customers.find((c) => c.id === state.activeCustomerId) ?? null;
}

/** For screens that only render while signed in. */
export function useActiveCustomer(): Customer {
  const { state } = useLoyalty();
  return (state.customers.find((c) => c.id === state.activeCustomerId) ?? state.customers[0])!;
}
