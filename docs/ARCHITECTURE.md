# Architecture

> **Owns:** HOW the app is built: stack, structure, data model, flows, security rules approach.
> **Does not contain:** requirement wording (PRD.md), progress (ROADMAP.md), reasons for choices (DECISIONS.md). Requirements and decisions are referenced by ID only.
> **Last updated:** 2026-12-10

## 1. Overview

```
 Android app (Expo, React Native, TypeScript)
   |-- Firebase Auth       (email/password)
   |-- Cloud Firestore     (all user data, owner-only rules)
   |-- Local only          (AsyncStorage for auth session, local notifications)

 No custom server. No Cloud Functions. (D-001)
```

## 2. Stack

| Area | Choice | Source |
|---|---|---|
| Framework | Expo SDK 58 (`expo` ~58.1.2), React Native 0.88.2, React 19.3.0. | D-002 |
| Language | TypeScript, strict | D-009 |
| Navigation | Expo Router | D-011 |
| Backend services | Firebase Auth and Cloud Firestore via the modular JS SDK | D-002 |
| Auth persistence | AsyncStorage via the SDK's React Native persistence helper | D-002, D-013 |
| Connectivity | NetInfo | D-007, D-013 |
| Notifications | `expo-notifications`, local only | D-001, D-013 |
| Dates and validation | `date-fns`, `zod` | D-013 |
| Charts | `react-native-gifted-charts` 1.4.83 with its peers `react-native-svg` 15.16.0 and `expo-linear-gradient` 58.0.4, the versions Expo SDK 58 bundles and Expo Go includes (no native build, no reanimated or gesture handler needed) | D-016 |
| Runtime | Expo Go for development and testing. Only modules bundled with Expo Go are used. The Expo SDK matches the Expo Go version on the test device. Google sign-in is not in v1. | D-026 |
| Localization | English only. Formats follow the device locale. | D-019 |
| Icons | `@expo/vector-icons`, MaterialCommunityIcons family only | D-021 |
| Tests | Jest for domain logic. Firebase emulator for security rules. | NFR-008 |

Firebase project id: `fintrack-v01` (Spark plan).

Library versions installed at M0 (the rest are added in the milestone that uses them, always with `npx expo install` or the version Expo pins):

| Package | Version |
|---|---|
| `expo-router` | ~58.0.35 |
| `react-native-reanimated`, `react-native-worklets` | 4.7.1, 0.13.0 (Expo Router template defaults) |
| `react-native-gesture-handler`, `react-native-screens`, `react-native-safe-area-context` | ~3.3.0, ~4.31.0, ~5.11.1 |
| `react-dom`, `react-native-web` | 19.3.0, ~0.21.4 (peer dependencies of Expo Router; the app does not target web) |
| `typescript` | ~6.0.3 (does not auto-load `@types/*`; `tsconfig.json` lists `"types": ["jest"]`) |
| `jest`, `jest-expo`, `@types/jest` | ~30.5.2, ~58.0.16, 30.0.0 |
| `eslint`, `eslint-config-expo`, `eslint-config-prettier`, `prettier` | 9.39.5, ~58.0.4, 10.2.0, 3.10.2 |

Path alias: `@/*` maps to `src/*` in `tsconfig.json` and Jest. Routes live in the root `app/` folder.

Libraries added at M1:

| Package | Version | Notes |
|---|---|---|
| `firebase` | 13.5.0 | Modular JS SDK (D-002). Auth uses `initializeAuth` with `getReactNativePersistence(AsyncStorage)`. Its default TypeScript types omit that function, so `src/types/firebase-auth-rn.d.ts` declares it. |
| `@react-native-async-storage/async-storage` | 2.2.0 | Pinned to the version Expo Go bundles. Version 3.x has native code Expo Go does not include (D-026). |
| `@react-native-community/netinfo` | 12.0.1 | Connectivity (D-007). |
| `zod` | 4.6.7 | Input validation in `src/domain/auth-schemas.ts`. |
| `@firebase/rules-unit-testing` | 6.0.0 | Dev. Rules tests; version 6 is the one that supports `firebase` 13. |
| `@babel/preset-env`, `@babel/preset-typescript`, `@types/node` | dev | Used only by `jest.rules.config.js` and the rules test. |

Libraries added at M2:

| Package | Version | Notes |
|---|---|---|
| `@expo/vector-icons` | ^15.1.1 | MaterialCommunityIcons only (D-021). Bundled with Expo Go. |
| `@react-native-community/datetimepicker` | 9.2.1 | Android date dialog for the transaction date. Bundled with Expo Go. |
| `expo-notifications` | ~58.1.11 | Local budget-alert notifications (D-013, D-001). Config plugin in `app.json`. Loaded lazily and guarded, so in-app notices work without it. |
| `expo-font` | ~58.0.12 | Required peer dependency of `@expo/vector-icons` (`expo-doctor` fails without it). |

Tests: `npm test` runs the React Native Jest suite (everything except `firebase/`). `npm run test:rules` starts the Firestore emulator and runs `firebase/tests/` in Node. It needs Java. `typedRoutes` is off so `npm run typecheck` does not depend on generated files.

## 3. Project structure

```
app/                  Expo Router routes. Thin: no business logic.
  (auth)/             sign-in, sign-up, reset-password
  (onboarding)/       currency selection
  (tabs)/             The signed-in app. Its layout mounts the shared listeners (accounts, categories, loans, budgets, goals, recurring), seeds the default categories, and holds a stack whose header carries the back control (NFR-009). Each screen shows its own title in its body, so the header title is empty.
    (main)/           The bottom tab bar: index (home), transactions/index (list, period and filter sheet), budgets/index, reports/index and more (goals, loans, recurring, categories, settings, sign out). A route group, so it does not change any URL.
    accounts/, transactions/new|[id]|refund, budgets/new|[id], goals/, loans/, recurring/, categories/, settings   Pushed on top of the tab bar.
    Transitions: pushed screens slide in from the right, tabs slide sideways (`shift`), and every stack and the tab bar set their background colour, because the navigator's default theme is light grey and showed behind sliding screens. Hidden tabs are frozen (`freezeOnBlur`). The transactions list keeps its rows while a focus reload runs.
src/
  domain/             Pure TypeScript: money, budget periods, recurrence dates, budget math, default categories, types. Unit-tested.
  data/               Firebase init, Firestore converters, repository functions (D-012)
  features/           Per-feature hooks and components
  components/         Shared UI
  theme/              Light and dark tokens
  lib/                Connectivity guard, notification helpers
  dev/                Sample-data tool (100 transactions). No screen uses it any more (removed from Settings at the owner's request), so no bundle contains it.
firebase/             firestore.rules, firestore.indexes.json, tests/ (rules tests). firebase.json and .firebaserc are in the repo root, where the Firebase CLI looks for them.
docs/                 Project documentation
```

Rule: screens import from `src/features` and `src/domain`, never from `firebase/firestore` directly (D-012).

## 4. Data model

All data is under `users/{uid}`. Field names are camelCase. Amounts are integers in minor units and always positive (D-010). Budget periods are computed from dates and never stored on transactions (see Budget periods below).

| Path | Fields |
|---|---|
| `users/{uid}` | displayName, currency (ISO 4217), currencyExponent, budgetStartDay (1 to 28, default 1), themePreference (system, light or dark), onboardingComplete, createdAt, defaultCategoriesSeeded (optional boolean, set once the default categories exist; it can never go back to false) |
| `users/{uid}/accounts/{id}` | name, type (cash, bank, card, ewallet), openingBalanceMinor, balanceMinor, archived, createdAt |
| `users/{uid}/categories/{id}` | name, kind (income or expense), icon (icon key, D-021), color (theme palette key, so it adapts to dark mode), archived, isDefault |
| `users/{uid}/transactions/{id}` | type (income, expense, transfer, adjustment, refund, loan or loanRepayment), amountMinor, accountId, date, note, createdAt, updatedAt. By type: income and expense have categoryId, and optionally recurringRuleId. Expense also has refundedMinor. Transfer has toAccountId. Adjustment has direction (increase or decrease). Refund has refundOfId and the original expense's categoryId. Loan and loanRepayment have loanId. |
| `users/{uid}/budgets/{id}` | categoryId (null for the overall budget), limitMinor, lastAlert (periodKey and threshold, where threshold is 80 or 100, or null). The document id is the category id, or `overall` for the overall budget, so a category can have only one budget (enforced by the rules). |
| `users/{uid}/goals/{id}` | name, targetMinor, savedMinor, targetDate (optional), completedAt (optional) |
| `users/{uid}/goals/{id}/contributions/{id}` | amountMinor (positive), direction (add or withdraw), date, note |
| `users/{uid}/recurring/{id}` | type (income or expense), amountMinor, accountId, categoryId, frequency (weekly, monthly, yearly), startDate, endDate (optional), nextDueDate, reminderDaysBefore (0 to 30 days before the due day, or null for no reminder), active |
| `users/{uid}/loans/{id}` | counterparty, kind (lent or borrowed), principalMinor, repaidMinor, accountId, date, dueDate (optional), note, status (open or settled), createdAt |

### Budget periods (D-018)

`periodFor(date, startDay)` in `src/domain/periods.ts` returns the period's `start` (local midnight, inclusive), `endExclusive` (local midnight of the next period's first day) and `periodKey` (`YYYY-MM` of the month in which the period ends). `currentPeriod`, `shiftPeriod` and `periodLabel` sit beside it.

- Start day 1: the calendar month of the date.
- Start day above 1 and the date's day is on or after the start day: the period starts in the date's month and ends in the next month, so the key is the next month.
- Start day above 1 and the date's day is before the start day: the period started in the previous month and ends in the date's month, so the key is the date's month.

Queries use a date range on `date`. No period is stored on transactions, so changing `budgetStartDay` regroups history without data changes. `lastAlert.periodKey` is the only stored period value; if the start day changes mid-period, one repeated alert is acceptable.

### Invariants

- **I-1 Account balance.** `balanceMinor` starts at `openingBalanceMinor` and changes by the balance effect of each transaction type, as defined in the type table in PRD section 4.5. It is stored (to avoid reading all transactions) and must change in the same atomic write as the transaction. A transfer changes two balances in one write. Create, edit and delete each run in one `runTransaction` (`src/data/transactions.ts`) that first confirms every affected account exists (a delete tolerates an account that is already gone), then writes the transaction and applies `increment(delta)` to each balance. Edit and delete read the stored transaction inside the transaction and use the deltas from `src/domain/transactions.ts` (`balanceDeltas`, `editDeltas`, `deleteDeltas`), so an edit applies only the net difference, including a changed account. The type of a transaction never changes after it is created (rules).
- **I-2 Goal total.** `savedMinor` changes atomically with each contribution, the same way as I-1. Contributions never touch account balances (D-015). As built at M7: `createContribution` and `deleteContribution` (`src/data/goals.ts`) each run in one `runTransaction` that reads the goal, writes or deletes the contribution and updates `savedMinor` and `completedAt` together. A withdrawal cannot exceed `savedMinor`, and a contribution cannot be removed if that would leave `savedMinor` below zero. `completedAt` is set (server time) when `savedMinor` reaches `targetMinor`, kept while it stays reached, and cleared when it drops below; editing the target recomputes it. Saving above the target is allowed and progress is capped at 100 percent. Contributions cannot be edited (delete and add again). Deleting a goal deletes its contributions in batches of up to 400, with the goal in the first batch. Goals have no `createdAt`; the app sorts them (open first, by target date, then name).
- **I-3 Budget spent is never stored.** It is computed from transactions in the category for the budget period: expenses minus refunds.
- **I-4 Recurring idempotency.** Generated transactions use the document id `{ruleId}_{dueDate}`. Catch-up for a rule runs inside `runTransaction`, re-reads the rule, and skips any occurrence that already exists. Advancing `nextDueDate` is part of the same write. As built at M8 (`src/data/recurring.ts`): `catchUpRule` runs one `runTransaction` per occurrence. It re-reads the rule and stops if it is paused, ended or not yet due; confirms the account and category exist; skips writing the transaction if `{ruleId}_{YYYY-MM-DD}` already exists (the id uses the local due date, so devices agree); otherwise writes it with `recurringRuleId`, applies the balance change (I-1) and advances `nextDueDate`, all in the same write. Firestore retries a transaction whose rule changed under it, so two devices cannot both create an occurrence. A rule whose account or category is gone is left untouched and shown as needing attention. At most 366 occurrences per rule are created per run; the rest follow on the next run.
- **I-5 Archive, don't delete,** accounts and categories that are referenced (FR-021, FR-031).
- **I-6 Refunds.** `refundedMinor` on the expense changes atomically with each refund. Creating a refund runs in `runTransaction` and checks that `refundedMinor` plus the new amount does not exceed the expense's `amountMinor`. An expense with `refundedMinor` above zero cannot be deleted (FR-048). As built at M4: editing or deleting a refund changes `refundedMinor` in the same transaction; an expense with refunds keeps its category (refunds copy it) and its amount cannot drop below `refundedMinor`; the rules check the refund side with `getAfter` (see section 5), so the expense total cannot drift from the refunds.
- **I-7 Loans.** The loan principal is a `loan` transaction with document id `{loanId}_principal`, created in the same batch as the loan. `repaidMinor` and `status` change atomically with each repayment inside `runTransaction`, which rejects a repayment larger than the principal minus `repaidMinor`. A loan with repayments cannot be edited or deleted until its repayments are deleted (FR-113). As built at M5: the loan, its principal transaction and the balance change are written together by `createLoan` (`src/data/loans.ts`); editing a repayment or deleting one changes `repaidMinor` and `status` in the same transaction, and status is `settled` exactly when `repaidMinor` equals the principal. The kind of a loan never changes after creation. A transaction document holds only `loanId`, so the repository reads the loan inside each write and passes its kind to the pure balance function (`loanKind` on `BalanceShape`).

### Indexes

Composite indexes live in `firebase/firestore.indexes.json`, all on `transactions` with `date` descending: `accountId`, `toAccountId`, `categoryId` and `type`. The list queries one equality field plus the period's date range and orders by `date` (`createTransactionPager`). The server filters on the account if one is chosen (and a second query on `toAccountId` brings in transfers into that account), otherwise on the category, otherwise on the type; any further filter is applied on the device. A page is 50 transactions (NFR-004). The home summary uses a live listener on the period's date range, which needs no composite index.

## 5. Security rules

Location: `firebase/firestore.rules`, version-controlled and deployed with the Firebase CLI. Rules are the only server-side enforcement (D-001), so they are treated as code and tested on the emulator (NFR-008).

As built at M1, every collection in section 4 has its own validation function, and anything not matched is denied:

- Only the owner (`request.auth.uid == uid`) can read, create, update or delete.
- A write must contain exactly the fields listed in section 4 (required fields present, no extra fields), with the right types.
- Enums are enforced: account type, category kind, all seven transaction types with their per-type fields, adjustment direction, loan kind and status, goal contribution direction, recurring frequency.
- Money fields are integers. `amountMinor`, `limitMinor`, `targetMinor` and `principalMinor` must be greater than zero. Balances may be negative. An expense's `refundedMinor` and a loan's `repaidMinor` cannot exceed the amount.
- `createdAt` is set to the server time on create and cannot change afterwards. A transaction's `updatedAt` must be the server time on every write, and its `type` cannot change.
- String length limits apply to names, notes and ids. Dates (`date`, `startDate`, `nextDueDate`, `targetDate`, `dueDate`, and so on) are Firestore timestamps.
- Not enforceable in rules, so done in code: balance and total consistency (I-1 to I-7), "archive instead of delete" (I-5), and locking the currency after the first transaction (FR-012).

Recurring (M8, I-4): `reminderDaysBefore` is an integer from 0 to 30 or null. On update the `type`, `frequency` and `startDate` cannot change and `nextDueDate` cannot move back. A transaction with a `recurringRuleId` must have an id starting with `{ruleId}_`, the rule must exist, its type, amount and account must match, and the same write must advance the rule's `nextDueDate` past the transaction's date (`getAfter`). Rules cannot stop a client writing `nextDueDate` on its own.

Goals (M7, I-2): a goal must have `completedAt` exactly while `savedMinor >= targetMinor`, and a new goal starts with `savedMinor` 0. A contribution create is allowed only if the same write moves the goal's `savedMinor` by exactly its amount (`get` against `getAfter`). A contribution delete must reverse it, unless the goal is deleted in the same write. A contribution cannot be updated. As with refunds, rules cannot stop a client writing the goal total on its own, only a contribution that disagrees with it.

Refunds (M4, I-6): a refund create is allowed only if the expense exists, has the same `categoryId`, and the same write raises the expense's `refundedMinor` by exactly the refund's amount (`getAfter`). A refund edit must keep `refundOfId` and `categoryId` and move `refundedMinor` by the net change. A refund delete must lower it by the refund's amount. An expense with `refundedMinor` above zero cannot be deleted. Rules cannot stop a client writing the expense total on its own, only a refund that disagrees with it.

Loans (M5, I-7): a loan create must come with a `loan` transaction named `{loanId}_principal` that has the same amount and account (`existsAfter`/`getAfter`), and a repaid amount of zero. A repayment create, edit or delete must move the loan's `repaidMinor` by exactly its amount. A loan's `status` must match its repaid amount. A loan edit is allowed only while nothing is repaid and only together with its principal transaction; its kind cannot change. A loan and its principal can be deleted only together and only while nothing is repaid.

Budgets (M6): the budget id must be the category id, or `overall` when `categoryId` is null; a category budget needs an existing expense category; `lastAlert.threshold` must be 80 or 100.

Each later milestone extends these rules and their tests when it changes a collection.

Firebase client config values are not secrets, but they are kept in `.env` (`EXPO_PUBLIC_*`) with a committed `.env.example`. Service-account keys never enter the repository (NFR-002).

## 6. Key flows

**App launch.** Read auth state. If signed out, go to auth. If signed in and the `users/{uid}` document does not exist yet, go to currency selection (FR-010). Otherwise go to the tabs, then run recurring catch-up and budget alert evaluation. The profile document is created when the currency is chosen, not at sign-up, with `onboardingComplete` set to true, so "no document" means onboarding is not finished. The profile listener ignores a document the server has not yet confirmed, so a rejected write never lets the user into the app. Routing uses `Stack.Protected` groups in `app/_layout.tsx`.

**Every write (D-007, FR-100).** Check connectivity first and block with a message if offline. Await the Firestore write with a timeout, because offline the promise never resolves. Show a failure message on timeout and do not assume success. Implemented by `guardedWrite` in `src/lib/write-guard.ts` (10 second default timeout), which `src/data/write.ts` applies to every Firestore write. Sign-in, sign-up and password reset check connectivity too. `OfflineBanner` shows while the device is offline. After a timeout the write may still reach the server, so the outcome is unknown and the screen must re-read.

**Default categories (FR-014).** When the profile is ready and `defaultCategoriesSeeded` is not true, `ensureDefaultCategories` (`src/data/categories.ts`) runs one Firestore transaction: it re-reads the profile, and if the flag is still unset it writes the 19 categories from `src/domain/default-categories.ts` under fixed ids (`default-...`) and sets the flag. Nothing is written if it is interrupted, and a second run sees the flag and does nothing, so it is safe to repeat and it also covers accounts created before M2. It runs at most once per launch.

**Transactions (FR-040, FR-041, FR-044).** One form adds, edits and deletes income, expense and transfer. The date is stored as a Firestore timestamp: the chosen day with the time of entry, so same-day items sort by entry time. Amount, account and category can change on edit; the type cannot. A transfer changes two balances in one transaction. All balance and period logic is pure code in `src/domain/` (`transactions.ts`, `periods.ts`, `transaction-form.ts`) with unit tests; the repository only reads, applies deltas and writes. The list reloads when the screen regains focus.

**Currency lock (FR-012).** The currency can be changed in Settings only while the user has no transaction (`hasAnyTransaction`, a one-document query). Rules cannot enforce this, so it is checked in code. A currency with a different number of decimals is also refused while accounts exist, because stored minor units would change value.

**Budget start day (FR-013).** Chosen during onboarding and changeable in Settings. It only changes `users/{uid}.budgetStartDay`; history regroups by computation.

**Archive or delete (I-5, FR-021, FR-031).** Before offering Delete, the app checks for a transaction that uses the account (as source or transfer target) or the category (`isAccountInUse`, `isCategoryInUse`, one-document queries). In use means archive only. A failed check counts as in use. M5 needs no change here, because a loan's principal and its repayments are transactions with an `accountId`. A category with a budget is in use too (`hasBudgetForCategory`). A recurring rule that uses an account or category keeps it from being deleted too (`isAccountInUse`, `isCategoryInUse`, one-document queries on `recurring`). Editing an account's opening balance changes `balanceMinor` by the same difference in one transaction (I-1). A category's kind cannot change after it is created (enforced by the rules).

**Recurring rules, catch-up and reminders (FR-070 to FR-074, FR-092, I-4).** Date maths is pure (`src/domain/recurrence.ts`): every occurrence is computed from the rule's `startDate`, so a monthly rule on the 31st gives Jan 31, Feb 28 or 29, Mar 31 with no drift, a yearly 29 February becomes 28 February in non-leap years, and budget periods play no part (FR-074). A rule is ended once `nextDueDate` is after `endDate`; there is no stored flag. The type, frequency and start date are locked after creation (rules enforce it); amount, account, category, end date, reminder and paused state can be edited, and an edit never touches past transactions (FR-073). Pausing sets `active` to false. Resuming moves `nextDueDate` to the first occurrence on or after today, never backwards, so what fell due while paused is skipped. Deleting a rule leaves the transactions it created. On launch and each return to the foreground (`useRecurringCatchUp`, mounted in `app/(tabs)/_layout.tsx`), `runCatchUp` queries rules with `nextDueDate` up to today (one field, no composite index), filters `active` on the device and runs `catchUpRule` for each; only one run happens at a time on a device. Budget alerts are then evaluated for the expenses it created (FR-052). Reminders (`src/features/recurring/reminders.ts`): `planReminders` picks, for each active rule with a reminder, the next two future reminder times at 09:00 local the chosen days before the due day, and `syncReminders` cancels every scheduled notification with the `recurring-` prefix and schedules the plan (identifier `recurring-{ruleId}-{YYYY-MM-DD}`, channel `recurring-reminders`). `useReminderSync` runs it whenever the rules listener fires, so a catch-up, save, pause or delete reschedules. Permission is asked when a rule is saved with its reminder on (FR-092); a refusal changes nothing else. Android may delay scheduled notifications on some devices. Screens are under `app/(tabs)/recurring/` (list, add, rule screen).

**Budget alerts (FR-052, FR-053).** After an expense is created or edited (`useBudgetAlerts` in the add and edit screens), `evaluateBudgetAlerts` (`src/features/budgets/alerts.ts`) runs only if the expense is dated in the current budget period. For the expense's category budget and the overall budget it computes spent for the period (expenses minus refunds, `getPeriodSpent`), then `alertToFire` returns the highest of the fixed thresholds 80 and 100 that spending has reached and that `lastAlert` does not already record for the same `periodKey`. `recordAlert` re-reads the budget in a `runTransaction` and writes `lastAlert` only if the threshold is still higher, so two quick saves cannot alert twice. One alert per save (100 beats 80). Refunds, income, transfers and loans never alert. A failed check never fails the save. Each alert is an in-app notice (`AlertNoticeProvider`, always shown) and, if permission is granted, a local notification (`src/features/budgets/notifications.ts`, lazy-loaded and guarded). Notification permission is asked when the user first saves a budget (FR-092); a refusal changes nothing else. Changing a budget's limit clears `lastAlert`. Setting a budget that is already over a threshold does not alert; the next expense save does. A start-day change can move the period key mid-period, which allows one repeated alert (accepted, tested). Progress on the budgets screen is live (`usePeriodTransactions`, `spentByCategory`, `periodTotals`).

**Balance adjustment (FR-046).** "Adjust balance" on the account screen. The user enters the real balance. `createAdjustment` reads the account inside `runTransaction`, computes the difference with `adjustmentFor` (`src/domain/adjustment.ts`) from that fresh `balanceMinor`, and writes an adjustment with the matching direction plus the balance `increment`. A zero difference creates nothing and the screen says the balance already matches. An adjustment can be edited (amount, direction, date, note; not the account) and deleted from the transaction list; it is never counted as income or spending.

**Refunds (FR-047, FR-048, I-6).** "Record refund" on an expense's edit screen opens `transactions/refund/[expenseId]`. `createRefund` reads the expense inside `runTransaction`, refuses an amount above `refundCapacity`, writes the refund with `refundOfId` and the expense's `categoryId`, raises `refundedMinor`, and raises the chosen account's balance (default: the expense's account). Spending is net of refunds in the refund's own budget period: `periodTotals` and `spentByCategory` subtract refunds, so a period can show negative spending. The expense screen lists its refunds and disables Delete while any exist.

**Loans and repayments (FR-110 to FR-114, I-7).** Screens under `app/(tabs)/loans/`: the debts overview (totals owed to you and by you, open loans by due date, settled loans behind a toggle), add loan, the loan screen (amounts, repayments, edit and delete while there are no repayments), record repayment and edit repayment. A `LoansProvider` holds one live listener so the overview and list rows share it. Loan and repayment rows in the transaction list open the loan screens, and `updateTransaction` and `deleteTransaction` refuse those two types. Debt totals count only open loans (`debtTotals`). Loans and repayments change account balances but never income, spending, budgets or reports.

**Savings goals (FR-060, FR-061, FR-062, I-2).** Screens under `app/(tabs)/goals/`: the list (progress bar, saved of target, percent, completed goals last), add goal, the goal screen (progress, contribution history where a tap offers deletion, edit and delete goal) and `contribute/[goalId]` (add or withdraw). A `GoalsProvider` holds one live listener. The history of one goal is read on focus (`getContributions`, `orderBy('date','desc')`, no composite index). Pure logic is in `src/domain/goals.ts` and `src/domain/goal-form.ts`. Goals never change account balances and never appear in income, spending, budgets or reports (D-015).

**Reports (FR-080, FR-081, FR-082).** One screen, `app/(tabs)/reports/index.tsx`, opened with "Reports" on the home screen. A `PeriodStepper` (`src/components/PeriodStepper.tsx`) picks the budget period, as on the transactions screen. The figures are pure functions in `src/domain/reports.ts` built on `periodTotals` and `spentByCategory`, the home and budgets functions, so the screens cannot disagree: `categorySpending` (expense categories with net spending above zero, largest first, whole percents that add to 100; a category refunded beyond its spending leaves the chart and is shown as a separate refunds line so the figures still add up to the period's expenses), `chartSlices` (the five largest plus one "Other" slice), `trendPeriods` (six periods ending at the selected one, via `shiftPeriod`) and `trendFor` (income and net expenses per period). The selected period is live (`usePeriodTransactions`). The trend is one date-range query over the six periods (`getRangeTransactions`, `useRangeTransactions`), loaded when the period changes and again on focus: one read per transaction in those periods each time, no composite index. Charts are a donut and a grouped bar chart (`src/features/reports/`); colours come only from the theme tokens, and each chart has a list or table with the same figures, so charts are hidden from screen readers and described by a summary label.

**Account deletion (FR-005).** Settings opens `app/(tabs)/delete-account.tsx`, which asks for the password and a final confirmation, then runs `deleteAccount` (`src/features/settings/actions.ts`): re-authenticate first (`reauthenticateWithPassword`, so nothing is deleted on a wrong password and Firebase will accept the user deletion), then `deleteAllUserData` (`src/data/account-deletion.ts`), then cancel the local reminders, then `deleteUser`. Firestore has no cascading delete and there are no Cloud Functions (D-001), so the app deletes document by document in the order the rules allow, planned by the pure `planDeletion` (`src/domain/account-deletion.ts`): each refund one write with its expense's `refundedMinor` lowered, each repayment one write with its loan's `repaidMinor` lowered, each loan in one write with its `{id}_principal` transaction, each goal before its contributions, then the remaining transactions, accounts, categories, budgets and recurring rules, and the `users/{uid}` document last (batches of at most 400 writes; no rules change). It reads what is left each time, so it can be run again after a failure. If the Auth user cannot be deleted after the data is gone, the app signs the user out and says so. A rules test runs the whole plan against `firestore.rules`.

## 7. Theming

Light and dark token sets in `src/theme/`. Components use tokens only, never raw colors (FR-090). The choice (system, light or dark) is `themePreference` in `users/{uid}`, edited in Settings. `ProfileProvider` applies it with `Appearance.setColorScheme` (`auto` for system), so `useTheme`, the status bar and the native pickers all follow it without any screen knowing. Contrast is tested in `src/theme/__tests__/tokens.test.ts` with `src/domain/contrast.ts` (4.5:1 for text, 3:1 for icons, in both themes; NFR-005). Titles and subtitles are announced as headings, list rows wrap instead of truncating at large font sizes, and every pressable has a role.

## 8. Testing

- Jest unit tests for everything in `src/domain/` (money, budget periods, recurrence, budgets, balance effects, refund and loan limits).
- Firebase emulator tests for `firestore.rules`.
- Manual Android checklist before each release.

## 9. Release and cost (D-027, NFR-006, NFR-007)

- **Build.** The app is for the owner's own phone, installed from an APK. `eas.json` has `preview` (internal distribution, `apk`) and `production` (`app-bundle`, unused in v1). `app.json` has `version` 1.0.0 and `android.versionCode` 1; raise `versionCode` for every new install over the old one (`appVersionSource` is `local`). The `.env` file is ignored by git and not uploaded to EAS, so the six `EXPO_PUBLIC_FIREBASE_*` values are set on EAS with `eas env:create`. The sample-data tool is no longer reachable from any screen; the exported bundle contains none of its strings.
- **Free plan estimate (Spark: 50,000 reads, 20,000 writes and 20,000 deletes a day, 1 GiB).** A launch attaches one listener per collection (accounts, categories, budgets, goals, recurring, loans), which reads each document once, plus the current period's transactions. Opening Reports reads the six periods once (`getRangeTransactions`), and the transaction list reads a page of 50 at a time. At personal scale (tens of accounts, categories and rules, a few hundred transactions a month) that is some hundreds of reads for a normal launch and about two thousand for a launch that also opens Reports. A saved transaction is two writes (the transaction and the balance). Account deletion reads every document once and deletes each once. All of this is far inside the limits; the owner confirms on the Usage tab of the Firebase console after a few days of use.
- **Privacy.** There is no analytics, advertising or crash-reporting SDK in `package.json`. The only network services are Firebase Auth and Firestore. Account deletion removes every document and the Auth user.
