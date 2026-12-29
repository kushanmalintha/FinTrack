# Session Log

> **Owns:** history and hand-off between sessions. Newest entry first.
> **Is not a source of truth.** If this file disagrees with PRD, ARCHITECTURE, DECISIONS or ROADMAP, those files win. Never put requirements or decisions only here.

## Entry template

```
## Session N — YYYY-MM-DD — short title
**Goal:**
**Done:** (reference requirement and decision IDs)
**Docs changed:** (file and what changed)
**Decisions made:** (IDs, or "none")
**Mismatches found:** (docs versus code or docs versus docs, and how they were resolved, or "none")
**Next:** (the first concrete step for the next session)
**Blockers / open questions:** (IDs)
```

---

## Session 22 — 2026-12-29 — M10 closed, v1.0.0

**Goal:** Close the open requirements and tag the first release.
**Done:** The owner uses the installed APK on an Android phone, reported no issues and asked to close every open item. FR-005, FR-090, FR-091, NFR-005, NFR-006, NFR-007 and NFR-009 are `Done`. NFR-009 is confirmed (`P` to `C`). FR-002 stays `Deferred` (D-026). The basis is the owner's report of normal use; the M9.5 and M10 lists in PLAYBOOK.md were not reported item by item. No code changed since the test run recorded in session 21. The commit is tagged `v1.0.0`.
**Docs changed:** ROADMAP.md (seven rows `Done`, current milestone). PRD.md (NFR-009 confirmed).
**Decisions made:** none.
**Mismatches found:** none.
**Next:** The owner publishes the GitHub release without the APK, because the repo is public and the APK is for personal use (D-027). New work starts with Prompt 4 in PLAYBOOK.md.
**Blockers / open questions:** none.

---

## Session 21 — 2026-12-29 — README restructured for GitHub visitors

**Goal:** Restructure `README.md` for people who find the project on GitHub.
**Done:** `README.md` now leads with the features and a short "How it is built" section that links to DECISIONS.md and ARCHITECTURE.md. Setup is a numbered list. It tells other people to use their own Firebase project and to deploy with `--project`, because `.env.example` and `.firebaserc` name the owner's project, and to link their own EAS project, because `app.json` names the owner's. The Claude Code section became one line under Documentation. No code changed.
**Docs changed:** README.md (rewritten). CLAUDE.md (README row in "Where each fact lives" now includes a short overview).
**Decisions made:** none.
**Mismatches found:** 84 tracked files were missing from the working tree (all of `src/features`, most tests, and the Budgets, Reports and Transactions tab screens). The owner had not deleted them on purpose, so they were restored from commit `cdf0362`. The cause is unknown. `node_modules` had also lost files, so `npm test`, typecheck and lint cannot run there until `npm ci` is run. In a separate copy of the project with a clean install, `npm test` (404), typecheck and lint pass. `npm run test:rules` was not run.
**Follow-up (same day):** `npm ci` was run in the project folder and `node_modules` is complete again. `npm test` (404), `npm run test:rules` (166), typecheck and lint pass there. The app was not opened on a device.
**Next:** The owner checks the M10 list in PLAYBOOK.md on a phone, then marks the M10 requirements `Done`.
**Blockers / open questions:** none. NFR-009 is still `P`.

---

## Session 20 — 2026-12-11 — README and user manual

**Goal:** Write `README.md` (for developers) and `USER_MANUAL.md` (for the person using the app).
**Done:** `README.md`: what the app is, features (by area, pointing to the PRD), stack, getting started with Expo Go and the six Firebase values, rules deploy, scripts, structure, APK build with EAS, documentation map. `USER_MANUAL.md`: sign-up and setup, navigation, accounts, categories, transactions and refunds, budgets and alerts, goals, loans, recurring bills, reports, settings and account deletion, good to know, troubleshooting. Button and option names were checked against the code. CLAUDE.md's "where each fact lives" table gained both files. No code changed.
**Docs changed:** CLAUDE.md (two table rows). New: README.md, USER_MANUAL.md.
**Decisions made:** none.
**Mismatches found:** none.
**Next:** The owner checks the M10 list in PLAYBOOK.md on a phone, then marks the M10 requirements `Done`.
**Blockers / open questions:** none.

---

## Session 19 — 2026-12-11 — smoother screen transitions

**Goal:** The owner found the slide animations abrupt and janky.
**Done:** Explicit transitions (slide for pushed screens, and for tabs after the owner asked for it) and background colours on all stacks; frozen hidden tabs; the transactions list no longer blanks and jumps to the top when it reloads on focus. `npm test` (404), typecheck and lint pass. Not measured on a device.
**Docs changed:** ARCHITECTURE.md (transitions note in the route layout).
**Decisions made:** none.
**Mismatches found:** a placeholder shown while heavy tabs mounted was tried and removed the same day, because the owner saw it as an extra transition between tabs.
**Follow-up:** the owner still saw a grey area on every tab switch: the tab navigator's default theme background (`rgb(242, 242, 242)`). The tab scenes now use the theme background.
**Next:** The owner checks the transitions on the phone and says which screen still stutters, then M10 verification continues.
**Blockers / open questions:** none.

---

## Session 18 — 2026-12-11 — M10 settings, deletion, accessibility, APK config

**Goal:** Build M10: theme and profile settings, in-app account deletion, an accessibility and dark-mode pass, a free-plan check and the build configuration, for a personal-use APK.
**Done:** The owner said the app is only for personal use, so D-027 records an APK built with EAS (no Play Store, privacy-policy link or store pages). Theme setting (FR-090): `updateThemePreference`, Settings chips, and `ProfileProvider` applies it with `Appearance.setColorScheme`, so no screen changed. Profile (FR-091): `validateDisplayName` with tests, `updateDisplayName`, a name field in Settings. Account deletion (FR-005): `planDeletion` (pure, tested), `deleteAllUserData`, `reauthenticateWithPassword`, `deleteSignedInUser`, the `deleteAccount` action and `app/(tabs)/delete-account.tsx`. A rules test runs the whole plan against `firestore.rules` and shows the wrong order is refused; no rules change. Accessibility (NFR-005): contrast tests for both themes (all pairs pass, text 4.5:1, icons 3:1), titles announced as headings, list rows wrap at large font sizes instead of truncating, a missing role on the filter-sheet backdrop, a fixed label width made a minimum. No raw colours outside `src/theme` except the button shadow and sheet backdrop. `eas.json` (`preview` APK, `production` bundle) and `versionCode`; the exported bundle contains no sample-data tool strings. Free-plan estimate and privacy notes in ARCHITECTURE.md (NFR-006, NFR-007). `npm test` (401), `npm run test:rules` (166), typecheck, lint, prettier and an Android export pass.
**Follow-up (same day):** at the owner's request the sample-data tools were removed from Settings; `src/dev/` stays unused.
**Bug fixed (same day):** saving a setting sent the user back to the home screen, because `subscribeProfile` reported "missing" for any snapshot with an unconfirmed write, which removed the app routes. Now only the first profile waits for server confirmation; edits show at once. Test in `src/data/__tests__/users.test.ts`.
**Docs changed:** DECISIONS.md (D-027). PRD.md (FR-005 wording). ROADMAP.md (M10 tasks ticked and reworded, six rows In progress, current milestone). PLAYBOOK.md (M10 section rewritten for the APK). ARCHITECTURE.md (account deletion as built, theming, section 9 release and cost).
**Decisions made:** D-027.
**Mismatches found:** FR-005 and the M10 task named Google Play; both reworded after the owner's answer. NFR-009 is still `P` and In progress from M9.5. Not run on a device: theme switching, the deletion flow end to end, and the APK.
**Next:** The owner follows the M10 checklist in PLAYBOOK.md (theme, delete a test account, large font, EAS env values and `eas build --profile preview`, install the APK), then marks FR-005, FR-090, FR-091 and NFR-005 to NFR-007 `Done`, confirms NFR-009 as `C`, and tags `v1.0.0`.
**Blockers / open questions:** none.

---

## Session 17 — 2026-12-11 — M9.5 navigation and UX polish

**Goal:** Before M10, fix the owner's usability notes: too many buttons on home, no back buttons, save and cancel stacked, and transaction history pushed down by three filter rows.
**Done:** Added NFR-009 as `P` (owner approved the plan and chose the bar: Home, Transactions, Budgets, Reports, More). Bottom tab bar in `app/(tabs)/(main)/`, a stack header with a back arrow on every pushed screen, a More screen, and a home with only the balance, period summary and accounts plus an add-transaction button (`Fab`). `FormActions` puts cancel and save in one row on the 12 forms. The transactions screen has a period stepper, a Filters button with a bottom sheet (`FilterSheet`) and removable chips for active filters (`activeFilters`, tested). `Screen` now starts at the top; sign-in and onboarding keep centring with `center`. `npm test` (338), typecheck, lint and an Android export pass.
**Follow-up (same day):** the old bottom "Back" text buttons were removed from the Budgets and Reports tabs, and from the pushed list and detail screens that now have the header arrow (not-found messages keep theirs).
**Docs changed:** PRD.md (NFR-009, proposed). ROADMAP.md (M9.5 and its tasks, NFR-009 In progress). PLAYBOOK.md (M9.5 section). ARCHITECTURE.md (route layout).
**Decisions made:** none (D-011 still holds).
**Mismatches found:** the old ARCHITECTURE.md said the tab bar would arrive later, and the (tabs) folder was a plain stack; both now match the code. Not verified on a device: the stack header uses `headerTopInsetEnabled: false` (missing from the published types) so the status bar is not padded twice.
**Next:** The owner checks the M9.5 list in PLAYBOOK.md on a phone, in both themes. If the top spacing is doubled, remove the root padding for stack screens. Then mark NFR-009 `Done` and plan M10.
**Blockers / open questions:** NFR-009 is still `P`; the owner should confirm it as `C` once verified.

---

## Session 16 — 2026-12-11 — M9 reports and charts

**Goal:** Build M9: spending by category for a selected budget period, income against expenses over six periods, and a period selector.
**Done:** `react-native-gifted-charts` 1.4.83 installed with `react-native-svg` 15.16.0 and `expo-linear-gradient` 58.0.4 (peers checked against `npm view` and the SDK 58 bundled versions; D-016). `src/domain/reports.ts` built on `periodTotals` and `spentByCategory` (`categorySpending`, `chartSlices`, `trendPeriods`, `trendFor`, largest-remainder percentages) with tests, including the 24th/25th boundary for start day 25, refund netting, over-refunded categories, year rollover, and that report totals equal the home and budgets functions (FR-080, FR-081, FR-082). `getRangeTransactions` and `useRangeTransactions` for the six-period read, with a test pinning the query shape. `PeriodStepper`, the donut, the list, the grouped bar chart with a table of the same figures, the Reports screen and a home entry. The trend ends at the selected period, as the owner chose. `npm test` (335), `npm run test:rules` (164), typecheck, lint, prettier, `expo-doctor` (20 of 20) and an Android export pass. The owner verified the flows on a phone; FR-080 to FR-082 are `Done`.
**Docs changed:** ARCHITECTURE.md (chart library versions and peers, reports section). ROADMAP.md (M9 tasks ticked, three rows In progress, current milestone). PLAYBOOK.md (M9 notes).
**Decisions made:** none.
**Mismatches found:** D-016 said peer dependencies would be confirmed at M9; they are now recorded in ARCHITECTURE.md. The transactions screen still has its own inline period controls; only the reports screen uses the new `PeriodStepper`.
**Next:** Plan M10 (settings, polish and release), whose owner steps (Play account, privacy policy, icons) need confirming first.
**Blockers / open questions:** none.

---

## Session 15 — 2026-12-11 — M8 recurring bills and reminders

**Goal:** Build M8: recurring income and expense rules, the idempotent catch-up on launch and foreground, and local reminders.
**Done:** `src/domain/recurrence.ts` (weekly, monthly and yearly occurrences computed from the start date, last-day clamping with no drift, end date, resume, reminder time), `recurring.ts` and `recurring-form.ts` (FR-070, FR-072, FR-073, FR-074, I-4). `src/data/recurring.ts`: rule create, edit, pause and resume, delete, and `catchUpRule` and `runCatchUp`, one `runTransaction` per occurrence under the id `{ruleId}_{YYYY-MM-DD}` that also moves the balance and advances `nextDueDate` (FR-071). Reminders: `planReminders` and `syncReminders` on the guarded notifications wrapper, rescheduled whenever the rules change; permission asked when a rule is saved with a reminder (FR-072, FR-092). `useRecurringCatchUp` evaluates budget alerts for the expenses it creates. Screens under `app/(tabs)/recurring/` and a home entry. Account and category in-use checks include recurring rules (I-5). Rules: reminder 0 to 30 or null, type, frequency and start date locked, `nextDueDate` never moves back, and a generated transaction must match its rule and come with the rule's advance. Tests include running the catch-up twice and two devices at once on an in-memory Firestore with transaction retries. `npm test` (314), `npm run test:rules` (164), typecheck, lint, prettier and an Android export pass. The owner deployed the rules and verified the flows on a phone; FR-070 to FR-074 and FR-092 are `Done`.
**Docs changed:** ARCHITECTURE.md (data model row, I-4 as built, recurring rules, catch-up and reminders paragraph, in-use note, recurring rules). ROADMAP.md (M8 tasks ticked, six rows In progress, current milestone). PLAYBOOK.md (M8 deploy, where things are, reminder testing note).
**Decisions made:** none. Owner choices recorded here and in ARCHITECTURE.md: resuming skips missed occurrences, the reminder can be switched off (null), type, frequency and start date are locked.
**Mismatches found:** `reminderDaysBefore` was required to be an integer; it may now be null (ARCHITECTURE.md and rules updated together). The old rules tests created a generated transaction on its own; they were replaced with batch-shaped tests because the rules now require the rule advance. The M7 plan for the old transaction rule had no check on `recurringRuleId` beyond its format.
**Next:** Plan M9 (reports and charts).
**Blockers / open questions:** none.

---

## Session 14 — 2026-12-11 — M7 savings goals

**Goal:** Build M7: goals CRUD, add and withdraw contributions with history, progress and completion.
**Done:** `src/domain/goals.ts` (contribution arithmetic, withdraw and removal guards, integer progress capped at 100, `completedAtFor`, sorting) and `src/domain/goal-form.ts` validators (FR-060, FR-061, FR-062, I-2). `src/data/goals.ts`: create, edit (recomputes completion), delete with contributions, and create and delete contribution, each in one `runTransaction` that keeps `savedMinor` and `completedAt` in step; no account is touched (D-015). `src/features/goals/` provider, actions and forms; screens under `app/(tabs)/goals/` and a home entry. Rules now require `completedAt` exactly when the target is reached, a new goal at 0, and each contribution to move the goal total in the same write; contributions cannot be edited. 13 net new rules tests, plus domain, form and data tests (query shape asserted). `npm test` (255), `npm run test:rules` (151), typecheck and prettier pass. The owner deployed the rules and verified the flows on a phone; FR-060 to FR-062 are `Done`.
**Docs changed:** ARCHITECTURE.md (I-2 as built, goal rules, goal screens). ROADMAP.md (M7 task ticked, three rows In progress). PLAYBOOK.md (M7 deploy and where goals live).
**Decisions made:** none.
**Mismatches found:** The old rules allowed a contribution on its own and a generic collection test wrote one; both were replaced with batch-shaped tests. Contribution delete rules must allow removal together with the goal, so `deleteGoal` puts the goal in the first batch (the plan had it last). A currency change that alters decimals is only refused while accounts exist, so goals (like budgets and loans) are not covered by that lock; not stated in the PRD, left as is.
**Next:** Plan M8 (recurring bills and reminders).
**Blockers / open questions:** none.

---

## Session 13 — 2026-12-11 — M6 budgets and alerts

**Goal:** Build M6: category budgets with live progress, the optional overall budget, alerts at 80 and 100 percent, in-app notices and local notifications.
**Done:** `src/domain/budgets.ts` with progress (integer percent, remaining may be negative), `alertToFire` (one alert per threshold per period, highest wins, new period resets), `shouldEvaluateAlerts` and the budget form validator (FR-050, FR-051, FR-052, FR-053, FR-054, I-3). `src/data/budgets.ts`: save (document id is the category id or `overall`; a new limit clears `lastAlert`), delete, `getPeriodSpent` and `recordAlert` (re-reads inside `runTransaction`). `src/features/budgets/`: the alert evaluator called after an expense is created or edited, an always-shown in-app notice banner, a guarded `expo-notifications` wrapper, and permission requested when the first budget is saved (FR-092 for alerts). Budgets screens (list with progress bars, add, edit and remove) and a home entry. A category with a budget cannot be deleted. Rules require the id convention, an existing expense category and thresholds of 80 or 100, with 17 budget tests. `npm test` (222), `npm run test:rules` (138), typecheck, lint, prettier, `expo-doctor` and an Android export pass. The owner found on a phone that no alert fired: the category spent query had no `orderBy`, so Firestore wanted an index (`categoryId ASC, date ASC`) that does not exist, and the failure was swallowed. The query now sorts by date descending to match the existing index, failures warn in development, and a test covers the query shape. The owner then deployed the rules and verified the flows; FR-050 to FR-054 are `Done`.
**Docs changed:** ARCHITECTURE.md (budget id convention, alert flow as built, in-use check, budget rules). ROADMAP.md (M6 tasks ticked, five rows `Done`). PLAYBOOK.md (M6 deploy, where things are, Expo Go notification note).
**Decisions made:** none.
**Mismatches found:** Mocked data-layer tests and the emulator do not catch a missing index, so the alert query bug above reached the phone; query shapes are now asserted in `src/data/__tests__/budgets.test.ts`. The old budget rules tests wrote to `budgets/doc1`, which the id rule now rejects; they were rewritten with category ids and a seeded expense category. ARCHITECTURE.md did not say how a category gets only one budget; the document id now does. `expo-notifications` was in D-013 but not installed; it is now, with its config plugin in `app.json`. FR-092 stays `Todo` because its reminder side belongs to M8.
**Next:** Plan M7 (savings goals): confirm its owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 12 — 2026-12-11 — M5 loans and debts

**Goal:** Build M5: loans (lent and borrowed), repayments with atomic totals, the debts overview, extended rules and tests.
**Done:** Loan and loan repayment types in the domain with kind-dependent balance effects, `src/domain/loans.ts` (outstanding, status, repayment cap, edit and delete guard, debt totals, sorting) and form validation (FR-110, FR-111, FR-112, FR-113, FR-114, I-7, D-023, D-024). `src/data/loans.ts`: create, edit and delete a loan with its `{loanId}_principal` transaction, and create, edit and delete a repayment, each in one `runTransaction` that keeps `repaidMinor`, `status` and balances in step. Screens: debts overview, add loan, loan detail with repayments and edit and delete, record repayment, edit repayment; a Debts entry on home; loan rows in the transaction list. Rules require the principal with each loan and a matching loan total change on every repayment write, with 22 new emulator tests. `npm test` (199), `npm run test:rules` (134), typecheck, lint, prettier, `expo-doctor` and an Android export pass. The owner deployed the rules and verified the flows on a phone; FR-110 to FR-114 are `Done`.
**Docs changed:** ARCHITECTURE.md (I-7 as built, loan rules, loan flows, in-use note). ROADMAP.md (M5 tasks ticked, five rows `Done`). PLAYBOOK.md (M5 deploy and navigation notes).
**Decisions made:** none.
**Mismatches found:** The old rules tests created a loan on its own; the new rules require its principal transaction, so those cases moved into batch-shaped loan tests. ARCHITECTURE.md left open how a repayment knows its direction, since a transaction holds only `loanId`; the repository reads the loan kind and passes it to the balance function, and the doc now says so. The loan kind is fixed after creation (an implementation choice confirmed by the owner, not in the PRD).
**Next:** Plan M6 (budgets and alerts): confirm its owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 11 — 2026-12-11 — M4 adjustments and refunds

**Goal:** Build M4: balance adjustments and refunds with the refund cap and expense deletion guard, spending net of refunds, extended rules and tests.
**Done:** Adjustment and refund types in the domain with balance deltas, `periodTotals` net of refunds, `spentByCategory`, `refundCapacity`, `canDeleteExpense`, `adjustmentFor` and form validation (FR-045, FR-046, FR-047, FR-048, I-1, I-6, D-025). Repository: `createAdjustment` (difference computed inside the transaction), `createRefund` with the cap check, edit and delete of both types keeping `refundedMinor` in step, a delete refusal for expenses with refunds. Screens: Adjust balance, Record refund, edit adjustment, edit refund, refunds listed on the expense, list rows for both types. Rules gained `getAfter` checks for refund create, edit and delete and a delete guard for refunded expenses, with 12 new emulator tests. `npm test` (182), `npm run test:rules` (124), typecheck, lint, prettier, `expo-doctor` and an Android export pass. The owner deployed the rules and verified the flows on a phone; FR-045 to FR-048 are `Done`.
**Docs changed:** ARCHITECTURE.md (I-6 as built, refund rules, adjustment and refund flows). ROADMAP.md (M4 tasks ticked, four rows `Done`). PLAYBOOK.md (M4 rules deploy command and where the buttons are).
**Decisions made:** none.
**Mismatches found:** The M3 rules test "allows a valid refund" created a refund alone; the new rules require the matching expense update, so that case moved into the refund tests. `authErrorMessage` hid every plain `Error`, so refund and deletion messages would have shown as generic; a `TransactionRuleError` class now carries safe messages. An expense with refunds keeps its category (refunds copy it); this is an implementation choice recorded in ARCHITECTURE.md, not in the PRD.
**Next:** Plan M5 (loans and debts): confirm its owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 10 — 2026-12-11 — M3 transactions

**Goal:** Build M3: income, expense and transfer with atomic balance updates, budget periods, start-day setting, paginated and filtered list, home summary, currency lock, indexes, dev sample data.
**Done:** `periodFor` and helpers with tests for start days 1, 25 and 28, the 24th/25th boundary, year rollover and leap years (D-018, FR-013). Pure balance logic (`balanceDeltas`, `editDeltas`, `deleteDeltas`, `periodTotals`, filters, grouping) and form validation, with tests that create-then-delete nets to zero and edit equals delete-old plus create-new (I-1, FR-045). `src/data/transactions.ts`: create, edit and delete each in one `runTransaction` with `increment` on the balances, transfers touching two accounts (FR-040, FR-041, FR-044, D-014); a pager of 50 with one server filter plus client filters, merging transfers into an account (FR-042, NFR-004); live period listener for the home summary (FR-043). Screens: transactions list with period stepper and filters, add and edit, settings with start day and currency (locked after the first transaction, FR-012), start day also in onboarding. Four composite indexes and rules tests for the exact write shapes the repository uses. Dev-only sample data (100 transactions), confirmed absent from the Android release bundle. On branch `m3-transactions`. `npm test` (169), `npm run test:rules` (112), typecheck, lint, `expo-doctor` and an Android export pass. The owner verified the flows on a phone; the eight requirement rows are `Done`.
**Docs changed:** ARCHITECTURE.md (periods, I-1 as built, indexes and query strategy, transaction, currency-lock and start-day flows, datetimepicker, structure). ROADMAP.md (M3 tasks ticked, eight rows In progress). PLAYBOOK.md (M3 deploy command, index wait, where Settings and the dev tools are).
**Decisions made:** none.
**Mismatches found:** ARCHITECTURE.md said create and delete use `writeBatch`; the code uses `runTransaction` for all three so a missing account fails the write, and the doc now says so. The rules needed no change: they already accepted the repository's write shapes, which new emulator tests now prove. A sample-data test caught generated dates later than now; fixed. A currency change that alters the number of decimals is refused while accounts exist (not stated in the PRD, protects stored minor units).
**Next:** Plan M4 (adjustments and refunds): confirm its owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 9 — 2026-12-11 — M2 accounts and categories

**Goal:** Build M2: default categories, accounts and categories CRUD with archive, balances and total, icon and colour pickers.
**Done:** Default categories (FR-011, FR-014) created once by a transaction guarded by a new `defaultCategoriesSeeded` flag. Accounts: create, edit, archive, restore, delete when unused, current balance and total of non-archived accounts (FR-020, FR-021, FR-022). Categories: create, edit, archive, restore, delete when unused, icon picker from a curated MaterialCommunityIcons list and a colour picker (FR-030, FR-031, FR-032, D-021). Rules extended and tested. On branch `m2-accounts-categories`. `npm test` (126), `npm run test:rules` (105), typecheck, lint, `expo-doctor` and an Android bundle pass. The owner deployed the rules and verified the flows on a phone; the eight requirement rows are `Done`.
**Docs changed:** ARCHITECTURE.md (data model flag, libraries, `(tabs)` structure, seeding and archive flows). ROADMAP.md (M2 tasks ticked, eight rows In progress). PLAYBOOK.md (M2 rules-deploy step).
**Decisions made:** none (the seeding flag and rules hardening follow the approved plan; no earlier decision is changed).
**Mismatches found:** `@expo/vector-icons` needs `expo-font`, which M0 had removed; it is installed again. In-use checks for accounts and categories query `transactions`, which does not exist until M3, so delete is currently always offered for unused items; M3, M5, M6 and M8 must keep those checks complete as they add references (noted in ARCHITECTURE.md). Prettier now uses `endOfLine: auto` so it stops rewriting line endings on Windows.
**Next:** Plan M3 (transactions), the riskiest milestone: confirm its owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 8 — 2026-12-11 — M1 auth and onboarding

**Goal:** Build M1: email/password auth, currency onboarding, write guard and offline banner, Firestore rules with emulator tests.
**Done:** Sign-up, sign-in, password reset and sign-out (FR-001, FR-003, FR-004); currency selection that creates `users/{uid}` (FR-010); `guardedWrite`, connectivity hook and `OfflineBanner` (FR-100, D-007); `firestore.rules` with per-collection validation for every collection in ARCHITECTURE section 4 and 97 emulator tests (NFR-002, NFR-008); `firebase.json`, `.firebaserc` (project `fintrack-v01`). On the branch `m1-auth-onboarding`. `npm test` (76 tests), `npm run test:rules` (97), typecheck, lint, `expo-doctor` and an Android bundle all pass. The owner deployed the rules and verified the flows on a phone; the six requirement rows are `Done`.
**Docs changed:** ARCHITECTURE.md (library versions, rules as built, launch and write flows, repo layout). ROADMAP.md (M1 tasks ticked, six rows In progress).
**Decisions made:** none.
**Mismatches found:** ARCHITECTURE.md placed `firebase.json` inside `firebase/`; the CLI looks in the repo root, so it is there now and the doc says so. ARCHITECTURE.md did not say whether date fields are timestamps; the rules require Firestore timestamps and the doc now says so (M3 can revisit). The planned `Stack.Protected` and `getReactNativePersistence` checks found that Firebase 13's default TypeScript types omit the latter, so a type-only declaration was added. `async-storage` was pinned to 2.2.0 (Expo Go's version), not the latest. `typedRoutes` was turned off for a stable typecheck.
**Next:** Plan M2 (accounts and categories): confirm its owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 7 — 2026-12-10 — M0 project setup

**Goal:** Build M0: Expo project, tooling, theme tokens, money helpers.
**Done:** Expo SDK 58 project with Expo Router and strict TypeScript at the repo root; ESLint, Prettier, Jest and the `@/` alias; light and dark theme tokens with category palette keys (D-021); money helpers and currency table in `src/domain/` with 25 passing tests (D-010, NFR-003); `.env.example`; Firebase project id recorded. `npm test`, `npm run typecheck`, `npm run lint` and `expo-doctor` pass, and an Android bundle builds. NFR-001, NFR-003 and NFR-008 are `Done` after the owner confirmed the app opens in Expo Go and follows the system theme.
**Docs changed:** ARCHITECTURE.md (SDK and library versions, alias note). ROADMAP.md (M0 tasks ticked, three NFR rows In progress).
**Decisions made:** none.
**Mismatches found:** Expo Router needs `react-dom` and `react-native-web` as peer dependencies even for Android, so they are installed (recorded in ARCHITECTURE.md). The Expo template puts routes in `src/app`; the project keeps them in root `app/` as ARCHITECTURE.md says. The `expo install` helper failed to run npm on Windows, so dev tools were installed with plain `npm install`.
**Next:** Start M1 (auth and onboarding): complete the M1 owner steps in `docs/PLAYBOOK.md` first.
**Blockers / open questions:** none.

---

## Session 6 — 2026-12-10 — Expo Go instead of development builds

**Goal:** Let the owner use Expo Go, which D-017 ruled out.
**Done:** D-017 superseded by D-026. Google sign-in (FR-002) deferred because Expo Go cannot load the native module. Email/password remains the only sign-in method.
**Docs changed:** DECISIONS (D-017 Superseded, D-026 added, notes on D-002 and D-003). PRD (FR-002 marked not in v1, listed under Later, OQ-002 now resolved by D-026). ROADMAP (M0 and M1 tasks, FR-002 Deferred). ARCHITECTURE (Auth, stack row, `.env` note, Google flow removed). PLAYBOOK (tools, M0, M1, M10, troubleshooting). CLAUDE.md (hard-constraint line).
**Decisions made:** D-026.
**Mismatches found:** `FinTrack-Playbook.md` in the repo root duplicates `docs/PLAYBOOK.md` and still describes development builds and Google sign-in. Deleted at the owner's request; `docs/PLAYBOOK.md` is the only playbook.
**Next:** Owner finishes the M0 owner steps in `docs/PLAYBOOK.md` (Firebase project and Web app), then start M0.
**Blockers / open questions:** none.

---

## Session 5 — 2026-12-10 — Checker script removed

**Goal:** Remove the `check-docs.mjs` script at the owner's request.
**Done:** The script is no longer part of the project. Earlier entries below that mention it are history only. Its checks are now a written "Docs consistency check" in CLAUDE.md that Claude Code performs by reading the docs.
**Docs changed:** CLAUDE.md (new section; session steps updated). ARCHITECTURE.md (scripts folder removed from the structure). ROADMAP.md (M0 task reworded). PLAYBOOK.md (all script references replaced).
**Decisions made:** none.
**Mismatches found:** none.
**Next:** Start M0 in ROADMAP.md.
**Blockers / open questions:** none.

---

## Session 4 — 2026-12-10 — Playbook added

**Goal:** Give the owner a step-by-step guide for running the whole project with Claude Code.
**Done:** Added `docs/PLAYBOOK.md` with the session routine, copy-paste prompts, and for each milestone the owner-only steps, the prompt, what Claude Code implements and how the owner verifies it.
**Docs changed:** PLAYBOOK.md created. CLAUDE.md (doc map row; rule to confirm owner steps before a milestone). `scripts/check-docs.mjs` (now also checks that PLAYBOOK has a section for every ROADMAP milestone and validates its ID references).
**Decisions made:** none.
**Mismatches found:** none.
**Next:** Start M0 in ROADMAP.md.
**Blockers / open questions:** none.

---

## Session 3 — 2026-12-10 — Remaining proposals confirmed

**Goal:** Confirm the five items still marked `P` or `Proposed`.
**Done:** The owner confirmed FR-014 (default category list), FR-048 and D-025 (refund rules), FR-113 (loan rules) and FR-074 (monthly rules on short months), all as proposed.
**Docs changed:** PRD (FR-014, FR-048, FR-074, FR-113 changed from `P` to `C`). DECISIONS (D-025 changed to Accepted).
**Decisions made:** D-025 accepted.
**Mismatches found:** none.
**Next:** Start M0 in ROADMAP.md. No requirement is marked `P` and no decision is Proposed.
**Blockers / open questions:** none.

---

## Session 2 — 2026-12-10 — Bank accounts, category icons and transaction types

**Goal:** Clarify bank accounts, category icons and transaction types, then update the docs.
**Done:** Owner chose: no extra bank-account features, built-in icon set with colors, default categories Interest and Bank charges, and three extra transaction types (adjustment, refund, loans and debts).
**Docs changed:** PRD (FR-014, FR-032, FR-045 to FR-048 and the transaction type table, section 4.11 with FR-110 to FR-114; FR-030, FR-041 to FR-043, FR-051, FR-080, FR-081 reworded). DECISIONS (D-021 to D-025 added). ARCHITECTURE (seven transaction types, loans collection, icon and color fields, invariants I-1, I-3, I-6, I-7, balance adjustment flow). ROADMAP (new milestones M4 and M5; old M4 to M8 renumbered to M6 to M10; traceability rows added). Milestone references renumbered in every doc.
**Decisions made:** D-021 to D-024 accepted. D-025 (refund period rule) is Proposed.
**Mismatches found:** none.
**Next:** Start M0 in ROADMAP.md. The owner still needs to confirm FR-014 (default category list), FR-048 and FR-113 (refund and loan rules), FR-074 and D-025; all are marked `P` or `Proposed`.
**Blockers / open questions:** none.

---

## Session 1 — 2026-12-10 — Open questions resolved

**Goal:** Resolve every open question and confirm every proposal, then bring all docs in line.
**Done:** OQ-001 to OQ-007 answered and recorded as D-014 to D-020. D-009 to D-013 accepted. All PRD requirements previously marked `P` are now `C`.
**Docs changed:** PRD (transfers FR-044 and budget start day FR-013 added; "month" changed to "budget period" in FR-042, FR-043, FR-050 to FR-054, FR-080 to FR-082 and NFR-004; open questions marked resolved). DECISIONS (D-009 to D-013 Accepted; D-014 to D-020 added). ARCHITECTURE (monthKey removed, transfers and budget periods added, Google sign-in flow, charts). ROADMAP (tasks updated; traceability rows for FR-013, FR-044, FR-074). CLAUDE.md (pointers updated).
**Decisions made:** D-014 to D-020, and acceptance of D-009 to D-013.
**Mismatches found:** none.
**Next:** Start M0 in ROADMAP.md. First task after the project is created: create the Firebase project and record its id in ARCHITECTURE.md.
**Blockers / open questions:** FR-074 (monthly rules on short months) is new and marked `P`; the owner has not confirmed it yet. No open questions remain.

---

## Session 0 — 2026-12-10 — Requirements discussion

**Goal:** Agree scope and tech direction, and create the documentation set.
**Done:** Requirements gathered in a chat conversation (not Claude Code). Documentation set created: CLAUDE.md, PRD, ARCHITECTURE, DECISIONS, ROADMAP, this log, and `scripts/check-docs.mjs`. No application code exists yet.
**Docs changed:** All files created.
**Decisions made:** D-001 to D-008 accepted by the owner. D-009 to D-013 are proposals awaiting confirmation. Requirements marked `P` in the PRD are proposals awaiting confirmation.
**Mismatches found:** none.
**Next:** The owner reviews the `P` items and the Proposed decisions, and answers OQ-005. Then start M0 in ROADMAP.md.
**Blockers / open questions:** OQ-005 blocks M0. OQ-001 to OQ-007 are otherwise open.
