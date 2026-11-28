# ReadyDay — front-end prototype

Phone-first weekly feed of what is still open for every wedding event: vendors, money, client changes and key dates.
Front end only, with mock data stored in the browser (`localStorage`). No backend.

Built from the *ReadyDay v2* product plan: the seven V1 features (F1–F7), the blocker rule library (§5.3),
the role model (§5.9) and the design guide (§6).

## Run

```bash
npm install
npm run dev
```

`npm run build` produces a static site in `dist/` (hash routing, so it works on any static host).

## What's inside

| Screen | Route | Plan ref |
|---|---|---|
| This week feed — blockers ranked by severity and due date, daily digest, 7-day strip, “changed since yesterday” | `/` | F2 |
| Event page — area status (no scores), Blockers / Vendors / Money / Scope / Timeline tabs; Crew & Stock shown as V2 | `/events/:id` | F2–F6 |
| New event — template, paste contract (mock AI extraction with source highlights), or clone; setup timer | `/events/new` | F1 |
| Inbox — forwarded messages/photos become proposed updates; accept / edit / dismiss / report wrong | `/inbox` | F7 |
| Money (owner only) — cash vs deposits held for later events, 90-day projection, 7/30/60-day shortfall check, margin per event | `/money` | F4 |
| Calendar — month grid with setup days and collisions | `/calendar` | §6.1 |
| Vendors — directory, backup pool, vendor card | `/vendors` | §6.1 |
| Settings — team & permission matrix, digest, messaging allowance, templates (ID/EN), retention, export, theme, reset demo | `/settings` | §5.7, §5.9 |
| **Vendor link** (no login, ID/EN) — event details, readiness card (6 fields), consent, payment status, day-of ETA | `/v/:token` | F3 |
| **Client page** (white-label, ID/EN) — milestones, change-order approvals, payment schedule; no internal flags | `/c/:token` | F6 |

Every feature shows a one-time callout the first time you open it: what the feature is and how to use it in three steps (Bahasa Indonesia or English). Dismiss with “Mengerti / Got it”; bring it back with the “Panduan / Guide” button next to the page title, or show all again from Settings → Demo.

UX helpers: every change shows a toast with **Undo**; non-critical items can be **snoozed** (critical ones can't); the feed has **Today / This week / Later / Snoozed** tabs and a **Priority ↔ By event** view; **⌘K** (or `/`) opens search for events, vendors and actions; event pages open with a **Do this next** card and sticky tabs.

Try: switch role with the avatar (Owner ↔ Project lead) to see permissions change; open a vendor link from an
event's Vendors tab, fill the card, and watch the blocker disappear in the operator view (tabs stay in sync).

## Code map

- `src/data/types.ts` — domain model (§5.4)
- `src/data/mock.ts` — fictional Jakarta decor-led WO team; all dates relative to today
- `src/data/blockers.ts` — rule engine; blockers are derived, never stored
- `src/data/selectors.ts` — money, cash position, helpers
- `src/data/actions.ts` — all mutations (+ a tiny rule-based stand-in for the AI classifier)
- `src/components/feature-intro.tsx` — first-visit feature callouts (content + dismiss state)
- `src/components/ui/*` — shadcn/ui components (Radix), restyled
- `src/index.css` — brand tokens (paper + ink, sage accent, reserved status colours, light & dark)

Stack: Vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), lucide-react, sonner.
