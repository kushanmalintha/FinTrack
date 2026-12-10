# Roadmap and Progress

> **Owns:** what is being worked on and the status of every requirement.
> **Does not contain:** requirement wording (PRD.md). Requirements appear here by ID only.
> **Last updated:** 2026-12-10

**Current milestone:** M0

**Status values:** `Todo`, `In progress`, `Done`, `Deferred`.
A requirement becomes `Done` only when it works on a device and its tests pass. A milestone has no status of its own: it is done when every requirement mapped to it is `Done`.

## Milestones

## M0 — Project setup

- [x] Owner confirms the Proposed decisions D-009 to D-013 and answers OQ-005 (done in session 1)
- [ ] Create the Expo TypeScript project; pin the SDK version and record it in ARCHITECTURE.md
- [ ] ESLint, Prettier, Jest, path aliases
- [ ] Create the Firebase project (record its id in ARCHITECTURE.md), register the Android app with the package id from D-020, add `.env.example`
- [ ] Theme tokens for light and dark
- [ ] Money helpers in `src/domain/` with unit tests
- [ ] Android development build runs on a device or emulator (Expo Go is not used, D-017)
- [ ] The docs consistency check in CLAUDE.md passes

## M1 — Auth and onboarding

- [ ] Email/password sign-up, sign-in, reset, sign-out
- [ ] Google sign-in with the native module (D-017): register debug and release SHA-1 fingerprints, create the web client id
- [ ] Currency selection and user profile document (including `budgetStartDay`, default 1)
- [ ] Connectivity banner and write guard
- [ ] Firestore rules per collection, with emulator tests

## M2 — Accounts and categories

- [ ] Default categories with icons and colors created on first sign-in (FR-014)
- [ ] Accounts CRUD with balances and archive
- [ ] Categories CRUD with archive, and an icon and color picker (D-021)

## M3 — Transactions

- [ ] `periodFor` budget-period function with unit tests (D-018)
- [ ] Budget start day setting in onboarding and settings
- [ ] Add, edit, delete income and expense with atomic balance updates (I-1)
- [ ] Transfers between accounts (D-014)
- [ ] Paginated list with filters
- [ ] Home summary for the current budget period

## M4 — Adjustments and refunds

- [ ] Balance adjustment flow (FR-046)
- [ ] Refund flow with the refund cap and expense deletion guard (I-6)
- [ ] Home summary, budgets and reports net out refunds
- [ ] Extend Firestore rules and tests for the new transaction types

## M5 — Loans and debts

- [ ] Loan records for lent and borrowed money
- [ ] Repayments with atomic loan totals (I-7)
- [ ] Debts overview
- [ ] Extend Firestore rules and tests for the loans collection

## M6 — Budgets and alerts

- [ ] Category budgets and progress
- [ ] Alert evaluation and local notifications
- [ ] Optional overall budget

## M7 — Savings goals

- [ ] Goals CRUD, contributions, progress, completion

## M8 — Recurring bills and reminders

- [ ] Recurring rules CRUD, including last-day handling for monthly rules (FR-074)
- [ ] Idempotent catch-up on launch and foreground (I-4)
- [ ] Local reminder scheduling and permission flow

## M9 — Reports and charts

- [ ] Install and configure `react-native-gifted-charts` (D-016)
- [ ] Category spending chart for a budget period
- [ ] Income versus expense chart for the last 6 budget periods
- [ ] Budget period selector

## M10 — Settings, polish and release

- [ ] Theme setting, profile editing
- [ ] In-app account deletion
- [ ] Accessibility pass and dark-mode pass on every screen
- [ ] Verify Firebase usage fits the free plan
- [ ] Android release build and Play Console internal testing

## Requirement traceability

Every requirement in the PRD must have exactly one row here.

| Requirement | Milestone | Status |
|---|---|---|
| FR-001 | M1 | Todo |
| FR-002 | M1 | Todo |
| FR-003 | M1 | Todo |
| FR-004 | M1 | Todo |
| FR-005 | M10 | Todo |
| FR-010 | M1 | Todo |
| FR-011 | M2 | Todo |
| FR-012 | M3 | Todo |
| FR-013 | M3 | Todo |
| FR-014 | M2 | Todo |
| FR-020 | M2 | Todo |
| FR-021 | M2 | Todo |
| FR-022 | M2 | Todo |
| FR-030 | M2 | Todo |
| FR-031 | M2 | Todo |
| FR-032 | M2 | Todo |
| FR-040 | M3 | Todo |
| FR-041 | M3 | Todo |
| FR-042 | M3 | Todo |
| FR-043 | M3 | Todo |
| FR-044 | M3 | Todo |
| FR-045 | M4 | Todo |
| FR-046 | M4 | Todo |
| FR-047 | M4 | Todo |
| FR-048 | M4 | Todo |
| FR-050 | M6 | Todo |
| FR-051 | M6 | Todo |
| FR-052 | M6 | Todo |
| FR-053 | M6 | Todo |
| FR-054 | M6 | Todo |
| FR-060 | M7 | Todo |
| FR-061 | M7 | Todo |
| FR-062 | M7 | Todo |
| FR-070 | M8 | Todo |
| FR-071 | M8 | Todo |
| FR-072 | M8 | Todo |
| FR-073 | M8 | Todo |
| FR-074 | M8 | Todo |
| FR-080 | M9 | Todo |
| FR-081 | M9 | Todo |
| FR-082 | M9 | Todo |
| FR-090 | M10 | Todo |
| FR-091 | M10 | Todo |
| FR-092 | M8 | Todo |
| FR-100 | M1 | Todo |
| FR-110 | M5 | Todo |
| FR-111 | M5 | Todo |
| FR-112 | M5 | Todo |
| FR-113 | M5 | Todo |
| FR-114 | M5 | Todo |
| NFR-001 | M0 | Todo |
| NFR-002 | M1 | Todo |
| NFR-003 | M0 | Todo |
| NFR-004 | M3 | Todo |
| NFR-005 | M10 | Todo |
| NFR-006 | M10 | Todo |
| NFR-007 | M10 | Todo |
| NFR-008 | M0 | Todo |
