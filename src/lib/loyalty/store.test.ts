import { afterEach, describe, expect, it } from "vitest";

import { createSeedState } from "./seed";
import { createStore, STORAGE_KEY } from "./store";

describe("demo store shared across tabs", () => {
  afterEach(() => localStorage.clear());

  it("picks up a change written by another tab (e.g. POS adds points, app tab sees it)", () => {
    const appTab = createStore();
    const disconnect = appTab.connect();

    const other = createSeedState();
    other.customers[0]!.balance = 9999;
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, newValue: JSON.stringify(other) }));

    expect(appTab.get().customers[0]!.balance).toBe(9999);
    disconnect();
  });

  it("syncs the demo App to the member selected at POS", () => {
    const posTab = createStore();
    const appTab = createStore();
    const disconnect = appTab.connect();
    posTab.actions.setActiveCustomer("c2");
    posTab.actions.setActiveCustomer("c1");
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, newValue: localStorage.getItem(STORAGE_KEY) }));
    expect(appTab.get().activeCustomerId).toBe("c1");
    disconnect();
  });

  it("keeps Vy's invoice and points with Vy even if App switches to Khoa", () => {
    const store = createStore();
    store.actions.setActiveCustomer("c2");
    const vyBefore = store.get().customers.find((c) => c.id === "c1")!.balance;
    const khoaBefore = store.get().customers.find((c) => c.id === "c2")!.balance;
    store.actions.recordSale({ invoiceId: "POS-VY", customerId: "c1", lines: [{ productId: "p1", name: "Sữa rửa mặt dịu nhẹ", price: 165000, qty: 1 }], discount: 0 });
    store.actions.purchase({ customerId: "c1", invoiceId: "POS-VY", amount: 165000 });
    expect(store.get().invoices.find((i) => i.id === "POS-VY")?.customerId).toBe("c1");
    expect(store.get().customers.find((c) => c.id === "c1")!.balance).toBe(vyBefore + 165);
    expect(store.get().customers.find((c) => c.id === "c2")!.balance).toBe(khoaBefore);
    expect(store.get().transactions.find((t) => t.invoiceId === "POS-VY")?.customerId).toBe("c1");
  });

  it("ignores storage changes for unrelated keys", () => {
    const tab = createStore();
    const disconnect = tab.connect();
    const before = tab.get();

    window.dispatchEvent(new StorageEvent("storage", { key: "something-else", newValue: "{}" }));

    expect(tab.get()).toBe(before);
    disconnect();
  });
});
