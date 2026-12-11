# Roadmap and Progress

> **Owns:** what is being worked on and the status of every requirement.
> **Does not contain:** requirement wording (PRD.md). Requirements appear here by ID only.
> **Last updated:** 2026-12-11

**Current milestone:** M10

**Status values:** `Todo`, `In progress`, `Done`, `Deferred`.
A requirement becomes `Done` only when it works on a device and its tests pass. A milestone has no status of its own: it is done when every requirement mapped to it is `Done`.

## Milestones

## M0 — Project setup

- [x] Owner confirms the Proposed decisions D-009 to D-013 and answers OQ-005 (done in session 1)
- [x] Create the Expo TypeScript project; pin the SDK version and record it in ARCHITECTURE.md
- [x] ESLint, Prettier, Jest, path aliases
- [x] Create the Firebase project (record its id in ARCHITECTURE.md), register the Web app, add `.env.example`
- [x] Theme tokens for light and dark
- [x] Money helpers in `src/domain/` with unit tests
- [x] The app runs in Expo Go on a device or emulator (D-026)
- [x] The docs consistency check in CLAUDE.md passes

## M1 — Auth and onboarding

- [x] Email/password sign-up, sign-in, reset, sign-out
- [x] Currency selection and user profile document (including `budgetStartDay`, default 1)
- [x] Connectivity banner and write guard
- [x] Firestore rules per collection, with emulator tests

## M2 — Accounts and categories

- [x] Default categories with icons and colors created on first sign-in (FR-014)
- [x] Accounts CRUD with balances and archive
- [x] Categories CRUD with archive, and an icon and color picker (D-021)

## M3 — Transactions

- [x] `periodFor` budget-period function with unit tests (D-018)
- [x] Budget start day setting in onboarding and settings
- [x] Add, edit, delete income and expense with atomic balance updates (I-1)
- [x] Transfers between accounts (D-014)
- [x] Paginated list with filters
- [x] Home summary for the current budget period

## M4 — Adjustments and refunds

- [x] Balance adjustment flow (FR-046)
- [x] Refund flow with the refund cap and expense deletion guard (I-6)
- [x] Home summary, budgets and reports net out refunds
- [x] Extend Firestore rules and tests for the new transaction types

## M5 — Loans and debts

- [x] Loan records for lent and borrowed money
- [x] Repayments with atomic loan totals (I-7)
- [x] Debts overview
- [x] Extend Firestore rules and tests for the loans collection

## M6 — Budgets and alerts

- [x] Category budgets and progress
- [x] Alert evaluation and local notifications
- [x] Optional overall budget

## M7 — Savings goals

- [x] Goals CRUD, contributions, progress, completion

## M8 — Recurring bills and reminders

- [x] Recurring rules CRUD, including last-day handling for monthly rules (FR-074)
- [x] Idempotent catch-up on launch and foreground (I-4)
- [x] Local reminder scheduling and permission flow

## M9 — Reports and charts

- [x] Install and configure `react-native-gifted-charts` (D-016)
- [x] Category spending chart for a budget period
- [x] Income versus expense chart for the last 6 budget periods
- [x] Budget period selector

## M9.5 — Navigation and UX polish

- [x] Bottom tab bar (home, transactions, budgets, reports, More) and a header with a back control on every other screen
- [x] Home reduced to balance, period summary and accounts; the other entries move to More
- [x] Save and cancel in one row on every form
- [x] Transactions screen: compact period and filter bar with a filter sheet, floating add button

## M10 — Settings, polish and release

- [x] Theme setting, profile editing
- [x] In-app account deletion
- [x] Accessibility pass and dark-mode pass on every screen
- [x] Verify Firebase usage fits the free plan
- [x] Android APK build for personal use (D-027)

## Requirement traceability

Every requirement in the PRD must have exactly one row here.

| Requirement | Milestone | Status |
|---|---|---|
| FR-001 | M1 | Done |
| FR-002 | M1 | Deferred |
| FR-003 | M1 | Done |
| FR-004 | M1 | Done |
| FR-005 | M10 | In progress |
| FR-010 | M1 | Done |
| FR-011 | M2 | Done |
| FR-012 | M3 | Done |
| FR-013 | M3 | Done |
| FR-014 | M2 | Done |
| FR-020 | M2 | Done |
| FR-021 | M2 | Done |
| FR-022 | M2 | Done |
| FR-030 | M2 | Done |
| FR-031 | M2 | Done |
| FR-032 | M2 | Done |
| FR-040 | M3 | Done |
| FR-041 | M3 | Done |
| FR-042 | M3 | Done |
| FR-043 | M3 | Done |
| FR-044 | M3 | Done |
| FR-045 | M4 | Done |
| FR-046 | M4 | Done |
| FR-047 | M4 | Done |
| FR-048 | M4 | Done |
| FR-050 | M6 | Done |
| FR-051 | M6 | Done |
| FR-052 | M6 | Done |
| FR-053 | M6 | Done |
| FR-054 | M6 | Done |
| FR-060 | M7 | Done |
| FR-061 | M7 | Done |
| FR-062 | M7 | Done |
| FR-070 | M8 | Done |
| FR-071 | M8 | Done |
| FR-072 | M8 | Done |
| FR-073 | M8 | Done |
| FR-074 | M8 | Done |
| FR-080 | M9 | Done |
| FR-081 | M9 | Done |
| FR-082 | M9 | Done |
| FR-090 | M10 | In progress |
| FR-091 | M10 | In progress |
| FR-092 | M8 | Done |
| FR-100 | M1 | Done |
| FR-110 | M5 | Done |
| FR-111 | M5 | Done |
| FR-112 | M5 | Done |
| FR-113 | M5 | Done |
| FR-114 | M5 | Done |
| NFR-001 | M0 | Done |
| NFR-002 | M1 | Done |
| NFR-003 | M0 | Done |
| NFR-004 | M3 | Done |
| NFR-005 | M10 | In progress |
| NFR-006 | M10 | In progress |
| NFR-007 | M10 | In progress |
| NFR-008 | M0 | Done |
| NFR-009 | M9.5 | In progress |
