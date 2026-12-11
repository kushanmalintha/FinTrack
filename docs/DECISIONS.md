# Decision Log

> **Owns:** WHY. Every technical or product choice, including what was rejected.
> **Rule:** decisions are never edited away. To change one, add a new entry and mark the old one `Superseded` with a `Superseded by` line.
> **Status values:** `Accepted` (owner confirmed), `Proposed` (Claude's default, awaiting owner confirmation), `Superseded`, `Rejected`.
> **Last updated:** 2026-12-10

---

## D-001 — Frontend-only app on Firebase

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** The app talks directly to Firebase services. There is no custom server, no Cloud Functions, no scheduled jobs and no Admin SDK.
- **Why:** The owner wants a frontend-only project. Cloud Functions also need the paid Blaze plan.
- **Consequences:** Firestore security rules are the only server-side enforcement. Nothing runs while the app is closed, so recurring transactions are created when the app opens (FR-071), reminders are local notifications (FR-072) and budget alerts are evaluated on save (FR-052). No server-sent push notifications.

## D-002 — Expo with the Firebase JS SDK (modular), Auth and Firestore only

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Use Expo and the Firebase JS SDK. Use Firebase Authentication and Cloud Firestore. Firebase Storage is not used in v1.
- **Why:** Simplest setup and fastest start. `@react-native-firebase` was offered and declined.
- **Consequences:** Firestore has no persistent offline cache on React Native with this SDK (see D-007). Auth persistence needs AsyncStorage. Development runs in Expo Go (D-026, which superseded D-017).
- **Rejected:** `@react-native-firebase` with Expo dev builds. Bare React Native CLI.

## D-003 — Single-user accounts, email/password and Google

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Each user has a private account. Sign in with email/password and Google. All data lives under `users/{uid}`.
- **Why:** Simplest data model and security rules.
- **Consequences:** No sharing in v1. Household budgets would need a new data model and new rules.
- **Rejected:** Anonymous start with later upgrade. Shared household budgets.
- **Amended by D-026:** the Google sign-in part is deferred. Email/password is the only sign-in method in v1.

## D-004 — Manual entry only

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Transactions are entered by hand. No bank sync, no CSV import in v1.
- **Why:** Bank aggregators need server-side secrets, which conflicts with D-001.
- **Consequences:** Data entry speed matters, so the add-transaction flow must be fast.

## D-005 — Android first

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Build and release for Android first. iOS comes later.
- **Why:** Lower cost and effort to test and publish.
- **Consequences:** Keep code iOS-compatible (NFR-001). Test only on Android until iOS is scheduled.

## D-006 — One currency per user

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** The user picks one currency at onboarding. All amounts use it. No conversion.
- **Why:** Multi-currency needs an exchange-rate source and much more logic.
- **Consequences:** The currency is locked after the first transaction (FR-012). A later multi-currency feature needs a data migration.

## D-007 — Online required for writes

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** While offline the app blocks all writes and shows a banner (FR-100).
- **Why:** The Firebase JS SDK on React Native queues offline writes in memory only. They would be lost if the app is killed, silently losing financial data.
- **Consequences:** The app needs a connectivity check before writes and a timeout on write acknowledgements. Switching to `@react-native-firebase` later would allow real offline support (would supersede D-002 and D-007).
- **Rejected:** Best-effort offline queue with a warning.

## D-008 — v1 scope

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** v1 contains income/expense tracking with multiple accounts, budgets with alerts, savings goals, recurring bills with reminders, charts and monthly reports, and dark mode.
- **Why:** Owner's selection during the requirements discussion.
- **Consequences:** PIN/biometric lock and CSV export are deferred (see PRD section 3, Later).

## D-009 — TypeScript in strict mode

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** All code is TypeScript with `strict: true`.
- **Why:** Catches money and data-shape errors at compile time, and helps Claude Code produce consistent code.
- **Consequences:** None expected beyond typing effort.

## D-010 — Money stored as integer minor units

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Amounts are stored and computed as integers in the currency's smallest unit (for example cents). They are formatted for display only. Amounts in documents are always positive; the transaction type gives the direction.
- **Why:** Avoids floating-point errors (NFR-003).
- **Consequences:** Needs a currency table with minor-unit exponents (most currencies have 2, a few have 0 or 3). Input and display helpers live in one module.

## D-011 — Expo Router for navigation

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Use Expo Router (file-based routes).
- **Why:** Default for new Expo projects; route files map clearly to screens.
- **Consequences:** Route files in `app/` stay thin; logic lives in `src/`.

## D-012 — Data access through repository functions and snapshot hooks

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** All Firestore access goes through functions in `src/data/`. Screens read through hooks built on `onSnapshot`. Use React context for auth and settings. No additional global state library until a concrete need appears.
- **Why:** One place to enforce invariants (balances, recurring idempotency) and keep reads cheap.
- **Consequences:** Screens never import from `firebase/firestore` directly.

## D-013 — Supporting libraries

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** `@react-native-async-storage/async-storage` (auth persistence), `@react-native-community/netinfo` (connectivity), `expo-notifications` (local notifications), `date-fns` (dates), `zod` (input validation), Jest (tests). The chart library is decided in D-016.
- **Why:** Common, well-maintained choices for these jobs.
- **Consequences:** Exact versions are recorded in ARCHITECTURE.md at M0.

## D-014 — Transfers between accounts are in v1

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** A transfer is a third transaction type with a source and a destination account.
- **Why:** Without it, users would log fake income and expense entries to move money between accounts, which distorts reports and budgets.
- **Consequences:** A transfer changes two balances in one atomic write. It is excluded from income, expense, budget spending and reports (FR-044). The transaction code handles three types.
- **Rejected:** Leaving transfers for later.

## D-015 — Savings goals are tracked separately from accounts

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Goal contributions do not change any account balance.
- **Why:** Simplest model; avoids linking goals to accounts and the edge cases that follow.
- **Consequences:** A goal's saved amount is its own number (I-2). Linking goals to accounts later is a new decision and may need a data migration.
- **Rejected:** Contributions taken from an account.

## D-016 — Charts with react-native-gifted-charts

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Use `react-native-gifted-charts` for reports.
- **Why:** SVG-based, covers pie, bar and line charts, simple API.
- **Consequences:** Peer dependencies are confirmed when M9 starts.
- **Rejected:** Victory Native (Skia-based): heavier setup.

## D-017 — Native Google Sign-In in a development build

- **Status:** Superseded
- **Superseded by:** D-026
- **Date:** 2026-12-10
- **Decision:** Google sign-in uses a native Google Sign-In module. Its ID token is exchanged for a Firebase credential through the JS SDK.
- **Why:** Best Android sign-in experience.
- **Consequences:** Expo Go is not used. All development runs on development builds. Debug and release SHA-1 fingerprints must be registered for the Android app in Firebase, and a web OAuth client id is needed.
- **Rejected:** Browser-based OAuth with `expo-auth-session`.

## D-018 — Budget period with a user-chosen start day

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** The user sets a budget start day from 1 to 28 (default 1) and can change it at any time. A budget period runs from that day to the day before it in the next month, and is named after the month in which it ends (25 Jan to 24 Feb is February).
- **Why:** Matches paydays instead of the calendar month. Days above 28 are excluded to avoid short-month edge cases.
- **Consequences:** Periods are computed from dates by one pure function and are not stored on transactions, so changing the start day regroups history with no data migration. Queries use a date range. Budgets, home summary, filters and reports all work per budget period. Recurring rules use calendar months and are independent of the period (FR-074).
- **Rejected:** Calendar month only. Locking the start day after the first transaction. Allowing days 29 to 31.

## D-019 — English only, device-locale formats

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** v1 UI is English. Number and date formats follow the device locale.
- **Why:** Keeps v1 small.
- **Consequences:** No translation layer in v1. Adding languages later means extracting all UI strings.
- **Rejected:** Building for Sinhala and Tamil from day one.

## D-020 — App identity

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** The app is named FinTrack. The Android package id is `com.kushanmalintha.fintrack`.
- **Why:** Chosen by the owner.
- **Consequences:** The package id cannot change once the app is published. The Firebase project name is chosen at M0 and recorded in ARCHITECTURE.md.

## D-021 — Category icons from the built-in icon set, with a color

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Every income and expense category has an icon and a color. Icons come from one icon family bundled with Expo (`@expo/vector-icons`, MaterialCommunityIcons). The user picks from that set; there is no emoji picker.
- **Why:** Consistent look across Android versions and in both themes.
- **Consequences:** A category stores an icon key and a color key, not an image. Colors are palette keys so they adapt to dark mode. Default categories are seeded with icons (FR-014).
- **Rejected:** Emoji picker. Offering both.

## D-022 — Bank accounts are an account type; interest and charges are manual

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** Bank accounts use the existing `bank` account type, with no bank-specific fields. The app has no interest or bank-charge features. Interest and bank charges are recorded by hand using the default categories Interest (income) and Bank charges (expense).
- **Why:** The app cannot connect to a bank (D-001, D-004).
- **Consequences:** Users can create any number of bank accounts. A balance adjustment (D-023) corrects differences from the real bank balance.
- **Rejected:** Bank name field. Separate current and savings types.

## D-023 — Seven transaction types in v1

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** v1 has these transaction types: income, expense, transfer, adjustment, refund, loan and loan repayment. The PRD type table defines how each affects balances, totals, budgets and reports. This extends D-008 and D-014.
- **Why:** With no bank sync, adjustments let the user match real balances. Refunds and loans would otherwise be recorded as fake income or expenses, which distorts reports.
- **Consequences:** Only income, expense and refund affect income, spending, budgets and reports. All seven types change account balances. Firestore rules, balance logic and tests cover all seven.

## D-024 — Loans and debts as separate records with no interest

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** A loan is a record (counterparty, lent or borrowed, principal, repaid amount, status). Its principal and repayments are transactions linked to it. No interest is calculated.
- **Why:** Keeps loans out of income and expenses while still moving account balances.
- **Consequences:** Loan totals change atomically with repayments (I-7). Interest on loans would be a new decision.

## D-025 — Refunds reduce spending in the period they are received

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** A refund reduces category spending in the budget period of the refund's date. Total refunds for an expense cannot exceed its amount. An expense with refunds cannot be deleted until its refunds are removed.
- **Why:** Avoids rewriting totals and re-triggering alerts for periods that are already over.
- **Consequences:** A refund received in a later period can make that period's category spending lower than the sum of its expenses. See FR-048.
- **Alternative:** Reduce spending in the original expense's period. More accurate per purchase, but changes past reports.

## D-026 — Expo Go for development; Google sign-in deferred

- **Status:** Accepted
- **Date:** 2026-12-10
- **Decision:** The app is developed and tested in Expo Go. Email/password is the only sign-in method in v1. Google sign-in (FR-002) is deferred. No native modules outside those bundled with Expo Go are used. This supersedes D-017 and amends D-003.
- **Why:** The owner prefers Expo Go and does not want the Android SDK and development-build setup. Expo Go cannot load the native Google Sign-In module.
- **Consequences:** Firebase is configured from the Web app config values in `.env`; no `google-services.json`, SHA-1 fingerprints or web OAuth client id are needed for development. The Expo SDK version must match the Expo Go version on the test device. Adding Google sign-in or any custom native module later needs a development build and a new decision. The release build (M10) still uses EAS Build.
- **Rejected:** Browser-based OAuth with `expo-auth-session`. Expo Go first and native Google sign-in later. Keeping development builds (D-017).

## D-027 — Personal distribution by sideloaded APK

- **Status:** Accepted
- **Date:** 2026-12-11
- **Decision:** v1 is for the owner's personal use. It is installed from an APK built with EAS Build (`preview` profile, internal distribution). It is not published on Google Play. The app has no privacy-policy link.
- **Why:** The owner said the APK is only for personal use.
- **Consequences:** No Play Console, store listing, data safety form, privacy-policy page or account-deletion web page in v1. FR-005 stays, because deleting the user's own data is still a requirement (NFR-007). An `app-bundle` `production` profile is kept in `eas.json` for later. Publishing on Google Play needs a new decision and those store steps.
- **Rejected:** Internal testing on Google Play.
