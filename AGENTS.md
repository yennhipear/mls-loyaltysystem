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
- Program config (earn rate, tier thresholds) lives in `settings` with a `configVersion` that every save bumps; saves pass the version they started from and are rejected on mismatch — this is how concurrent Admin edits (UC-08 EF-03) are detected across tabs.
- Bump `STORAGE_KEY` in `store.tsx` whenever the seed or data model changes, so browsers don't load incompatible demo data.
- Admin read-only transaction and expiry views live in separate panels; the expiry schedule is not a remaining-point ledger or an expiry processor, so never present original earnings as unspent expiring points.
- POS catalog categories live on seeded products; category and sort controls are presentation-only, with best-selling order derived from net invoice quantities so catalog browsing never changes cart or loyalty calculations.

- POS offer dialogs and validation use the invoice member ID, never the App active ID; selecting a member syncs the demo App and changing members removes unpaid applied offers — prevents cross-customer redemption.
