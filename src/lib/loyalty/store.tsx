import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";

import * as engine from "./engine";
import { createSeedState } from "./seed";
import type { Customer, LoyaltyState, Settings, TierThresholds } from "./types";

/** Bumped whenever the data model/seed changes (v9: POS catalog categories) so old demo data is not reused. */
export const STORAGE_KEY = "mls-loyalty-prototype-v9";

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
        set(engine.appendLog(get(), ref, message, level));
      },
      register(input: { phone: string; name: string; birthday?: string; channel: "pos" | "app" }) {
        const res = engine.registerMember(get(), input);
        set(res.state);
        return res;
      },
      updateBirthday(customerId: string, birthday: string) {
        set(engine.updateBirthday(get(), customerId, birthday));
      },
      /** `amount` = invoice total before coupon; `discount` is recorded for reference only */
      purchase(input: { customerId: string; invoiceId: string; amount: number; discount?: number }) {
        const { state: next, outcome } = engine.applyPurchase(get(), input);
        set(next);
        return outcome;
      },
      queuePurchase(input: { customerId: string; invoiceId: string; amount: number; discount?: number }) {
        set(engine.queuePurchase(get(), input));
      },
      recordSale(input: Parameters<typeof engine.recordSale>[1]) {
        set(engine.recordSale(get(), input));
      },
      /** UC-07 — POS accepts the return (refund); points handled by applyReturnPoints/queueReturn */
      acceptReturn(input: { invoiceId: string; lines: engine.ReturnLineInput[] }) {
        const res = engine.acceptReturn(get(), input);
        set(res.state);
        return res;
      },
      applyReturnPoints(input: { invoiceId: string; returnId: string }) {
        const res = engine.applyReturnPoints(get(), input);
        set(res.state);
        return res.outcome;
      },
      queueReturn(input: { invoiceId: string; returnId: string }) {
        set(engine.queueReturn(get(), input));
      },
      /** UC-08 */
      saveEarnRate(input: { rate: number; baseVersion: number; actor: string }) {
        const res = engine.saveEarnRate(get(), input);
        set(res.state);
        return res;
      },
      saveTierThresholds(input: { thresholds: TierThresholds; baseVersion: number; actor: string }) {
        const res = engine.saveTierThresholds(get(), input);
        set(res.state);
        return res;
      },
      runTierReview() {
        const res = engine.runTierReview(get());
        set(res.state);
        return res.changed;
      },
      syncQueue() {
        const res = engine.syncQueue({ ...get(), settings: { ...get().settings, loyaltyOffline: false } });
        set(engine.appendLog(res.state, "NFR-02", `Loyalty hoạt động trở lại — đồng bộ bù ${res.synced} giao dịch`, "success"));
        return res.synced;
      },
      /** UC-05 / UC-09 — Admin creates or edits a coupon/voucher */
      saveOffer(draft: engine.OfferDraft) {
        const res = engine.saveOffer(get(), draft);
        if (res.ok) set(res.state);
        return res;
      },
      /** BR-16 — delete only when no customer has redeemed/saved it */
      deleteOffer(offerId: string) {
        const res = engine.deleteOffer(get(), offerId);
        if (res.ok) set(res.state);
        return res;
      },
      setOfferStatus(offerId: string, status: "active" | "stopped") {
        set(engine.setOfferStatus(get(), offerId, status));
      },
      claimOffer(customerId: string, offerId: string) {
        const res = engine.claimOffer(get(), customerId, offerId);
        set(res.state);
        return res;
      },
      /** UC-10 — POS scans an offer QR for the open invoice */
      redeemOfferAtPos(input: { code: string; invoiceId: string; appliedIds: string[] }) {
        const res = engine.redeemOfferAtPos(get(), input);
        set(res.state);
        return res;
      },
      /** Restore a scanned offer when the cashier removes it before payment. */
      unapplyOfferAtPos(input: { offerId: string; invoiceId: string }) {
        set(engine.unapplyOfferAtPos(get(), input));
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
