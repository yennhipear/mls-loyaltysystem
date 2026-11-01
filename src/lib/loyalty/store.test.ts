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

  it("ignores storage changes for unrelated keys", () => {
    const tab = createStore();
    const disconnect = tab.connect();
    const before = tab.get();

    window.dispatchEvent(new StorageEvent("storage", { key: "something-else", newValue: "{}" }));

    expect(tab.get()).toBe(before);
    disconnect();
  });
});
