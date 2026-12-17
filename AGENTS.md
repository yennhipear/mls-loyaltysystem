<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Loyalty business logic lives as pure functions in `src/lib/loyalty/engine.ts` (tested in `engine.test.ts`); UI only calls store actions — keeps rules testable and portable to a real backend.
- Prototype state is a client-side store (`src/lib/loyalty/store.tsx`) persisted to localStorage, seeded from `seed.ts`; types in `types.ts` mirror future DB tables — swap the store for a backend without touching screens.
- `useLoyalty` hydrates from the store's initial seed snapshot (`getServerSnapshot`) — lazy route chunks hydrate after localStorage loads, so reading live state during hydration causes mismatches.
- Each actor has its own page (`/app` customer, `/pos` cashier, `/admin` back-office) and `/` selects a role; `LoyaltyProvider` wraps the root `<Outlet />` and the store syncs across tabs via the `storage` event — so pages opened side by side show cross-actor flows live.
- Admin uses persistent mounted tab panels and a nested offer-kind selector — switching views must not discard unsaved configuration drafts.
- Program config (earn rate, rank rules, minimum order value) lives in `settings` with a `configVersion` that every save bumps; saves pass the version they started from and are rejected on mismatch; offers carry their own `version` for the same check — this is how concurrent Admin edits are detected across tabs.
- Rank rules and minimum order value are saved as `pending*` and only swapped in by the cycle-close job; the earn rate applies at once — the BRD separates the two timings.
- Bump `STORAGE_KEY` in `store.tsx` whenever the seed or data model changes, so browsers don't load incompatible demo data.
- Wallet points live in `buckets` (one per customer per earning month, plus `legacy`); every credit/debit goes through the engine's `credit`/`debit` helpers so `customer.balance` always equals bucket remainders minus `debt` — never edit `balance` directly.
- `customer.tier` is derived (`currentTier` = max of `retainedTier` and this cycle's progress) and is re-derived after every purchase, return and cycle close; `retainedTier` changes only in the cycle-close job.
- Scheduler work (hold release, cycle close, bucket expiry, reminders) is the pure `runScheduledJobs`, each step idempotent via per-record markers; the prototype triggers it from the Admin demo clock (`settings.clockOffsetMs`). Store actions pass `demoNow(state)` and screens use `useNow()` — never `new Date()` for rule checks.
- A scanned offer is only held (`hold`) for an invoice and becomes `used` in `finalizeInvoiceOffers` at payment; the no-purchase voucher pickup is the separate `redeemVoucherGift` and never creates an invoice.
- Seed data is produced by replaying sales, claims and returns through the engine, so demo numbers always satisfy the rules; change the replay, not the resulting totals.
- POS catalog categories live on seeded products; category and sort controls are presentation-only, with best-selling order derived from net invoice quantities so catalog browsing never changes cart or loyalty calculations.
- POS stock, barcode lookup and the daily sales summary are pure functions in `src/lib/pos/catalog.ts` derived from seeded products (`barcode`, opening `stock`) and `state.invoices`; stock on hand is never stored — a sale or return changes it without a second source of truth.

- POS offer dialogs and validation use the invoice member ID, never the App active ID; selecting a member syncs the demo App and changing members removes unpaid applied offers — prevents cross-customer redemption.
- Admin tab tables share `src/components/admin/AdminParts.tsx` (toolbar, filter select, pill, pager) and the pure display helpers in `src/lib/admin/views.ts` (offer/bucket/member status, period filter, paging; tested in `views.test.ts`) — every Admin list filters, labels and pages the same way, and no loyalty rule lives in a panel.
- Each Admin tab is its own panel component under `src/components/admin/`, holding its own filter state; `src/routes/admin.tsx` is only the shell (KPIs + persistent tabs).
- Admin revenue, order and per-product figures come from the pure `salesReport` in `src/lib/admin/sales.ts` (tested), derived from `state.invoices` and seeded products — sales counted on the invoice date, refunds on the return date, same as the POS daily summary; nothing is stored.
- Date and number columns in Admin tables use `SortTh` (`numeric` for numbers) + `toggleDateSort` with `sortByDate`/`sortByNumber` from `views.ts`; a header date sort overrides the panel's "Sắp xếp" dropdown and choosing the dropdown clears it — one sort is active at a time.
