# Product Requirements (PRD)

> **Owns:** WHAT the app must do.
> **Does not contain:** implementation detail (see ARCHITECTURE.md), progress status (see ROADMAP.md), reasons for technical choices (see DECISIONS.md).
> **Last updated:** 2026-12-10

**Basis column:** `C` = confirmed by the product owner in the requirements discussion. `P` = proposed default by Claude, not binding until the owner confirms it. When confirmed, change `P` to `C` here and note it in SESSION_LOG.md.

## 1. Purpose

A personal finance mobile app that lets one person track income and expenses, set budgets for each budget period, save toward goals, and manage recurring bills. It is frontend-only: React Native with Firebase as the backend service and no custom server (D-001).

## 2. Users

A single individual per account. Each user's data is private to them. No sharing or household features in v1 (D-003).

## 3. v1 scope

**In v1:** income/expense tracking with bank, cash, card and e-wallet accounts, category icons, transfers, balance adjustments, refunds, loans and debts, budgets with alerts, savings goals, recurring bills with reminders, charts and reports per budget period, dark mode. Platform: Android (D-005).

**Later (not v1):** Google sign-in (FR-002), iOS release, PIN/biometric lock, CSV export, CSV import, multi-currency, household sharing, bank sync, receipt scanning, server-sent push notifications, web version.

**Terms.** *Budget period:* the span that starts on the user's budget start day (FR-013) and ends the day before that day in the next month. With start day 1 it is the calendar month. A period is named after the calendar month in which it ends, so 25 Jan to 24 Feb is February (D-018).

## 4. Functional requirements

### 4.1 Authentication and account

| ID | Requirement | Basis |
|---|---|---|
| FR-001 | The user can create an account and sign in with email and password. | C |
| FR-002 | The user can sign in with Google. Not in v1 (D-026). | C |
| FR-003 | The user can reset a forgotten password by email. | C |
| FR-004 | The user can sign out. The session persists across app restarts until sign-out. | C |
| FR-005 | The user can permanently delete their account and all their data from inside the app (Google Play requires an in-app deletion path for apps with account creation; verify at release). | C |

### 4.2 Onboarding and defaults

| ID | Requirement | Basis |
|---|---|---|
| FR-010 | On first sign-in the user chooses one currency (ISO 4217). All amounts in the app use it (D-006). | C |
| FR-011 | A set of default income and expense categories is created on first sign-in. The user can edit them. | C |
| FR-012 | The currency cannot be changed once the first transaction exists (no conversion in v1). | C |
| FR-013 | The user can choose the day the budget period starts (1 to 28, default 1) and change it at any time. History is regrouped automatically (D-018). | C |
| FR-014 | The default categories are, for expenses: Food & Dining, Groceries, Transport, Fuel, Bills & Utilities, Rent, Health, Education, Shopping, Entertainment, Travel, Gifts & Family, Bank charges, Other. For income: Salary, Business, Interest, Gifts received, Other income. Every default category has an icon and a color. Interest and bank charges are entered by hand like any other transaction (D-022). | C |

### 4.3 Accounts

| ID | Requirement | Basis |
|---|---|---|
| FR-020 | The user can create, edit and view accounts with a name, a type (cash, bank, card, e-wallet) and an opening balance. | C |
| FR-021 | An account that has transactions can be archived but not deleted. Archived accounts are hidden from pickers; their history stays. | C |
| FR-022 | The app shows each account's current balance and the total across non-archived accounts. | C |

### 4.4 Categories

| ID | Requirement | Basis |
|---|---|---|
| FR-030 | The user can create, edit and view income and expense categories with a name, an icon and a color. Every category must have an icon, chosen from the built-in icon set (D-021). | C |
| FR-031 | A category that is used by transactions can be archived but not deleted. | C |
| FR-032 | The category icon, in the category's color, is shown wherever a category appears: transaction lists, category pickers, budgets and reports. | C |

### 4.5 Transactions

| ID | Requirement | Basis |
|---|---|---|
| FR-040 | The user can add an income or expense with amount, date, account, category and an optional note. | C |
| FR-041 | The user can edit and delete a transaction of any type, subject to FR-048 and FR-113. Account balances stay correct after every change. | C |
| FR-042 | Transactions are listed newest first, grouped by date, and can be filtered by budget period, account, category and type (see FR-045). | C |
| FR-043 | The home screen shows income, expenses and net for the current budget period. Expenses are net of refunds. Transfers, adjustments, loans and loan repayments are not counted. | C |
| FR-044 | The user can record a transfer between two of their accounts with amount, date and an optional note. A transfer changes both account balances. It is not counted as income, expense or budget spending, and does not appear in reports (D-014). | C |
| FR-045 | Every transaction has exactly one type: income, expense, transfer, adjustment, refund, loan or loan repayment. The table below defines how each type affects balances, totals, budgets and reports (D-023). | C |
| FR-046 | The user can enter an account's actual current balance. The app records an adjustment for the difference, with an optional note. Adjustments appear in the transaction list. | C |
| FR-047 | The user can record a refund against an existing expense. The refund increases an account balance, uses the original expense's category, and reduces spending in that category. It is not income. | C |
| FR-048 | A refund reduces spending in the budget period of the refund's date, not of the original expense (D-025). Total refunds for an expense cannot exceed its amount. An expense that has refunds cannot be deleted until its refunds are deleted. A refund defaults to the expense's account but can use another account. | C |

**Effect of each transaction type (D-023).**

| Type | Account balance | Income total | Spending total, budgets and reports | Category |
|---|---|---|---|---|
| Income | Increases | Counted | Not counted | Income category |
| Expense | Decreases | Not counted | Counted | Expense category |
| Transfer | Decreases the source account, increases the destination | Not counted | Not counted | None |
| Adjustment | Increases or decreases, as the user chose | Not counted | Not counted | None |
| Refund | Increases | Not counted | Reduces spending in the refund's budget period | The original expense's category |
| Loan | Lent: decreases. Borrowed: increases | Not counted | Not counted | None |
| Loan repayment | Lent loan repaid to the user: increases. Borrowed loan repaid by the user: decreases | Not counted | Not counted | None |

### 4.6 Budgets

| ID | Requirement | Basis |
|---|---|---|
| FR-050 | The user can set a budget for an expense category. It repeats every budget period until changed or removed. | C |
| FR-051 | For the current budget period the app shows spent, limit, remaining and percent used for each budget. Spent means expenses minus refunds in the category. | C |
| FR-052 | The app alerts the user when spending reaches an alert threshold of a budget. An alert fires at most once per threshold per budget period. Alerts are evaluated when the app saves a transaction (D-001: nothing runs while the app is closed). | C |
| FR-053 | Default alert thresholds are 80% and 100%. | C |
| FR-054 | The user can optionally set an overall spending budget per budget period in addition to category budgets. | C |

### 4.7 Savings goals

| ID | Requirement | Basis |
|---|---|---|
| FR-060 | The user can create, edit and delete savings goals with a name, target amount and optional target date. | C |
| FR-061 | The user can add and withdraw contributions to a goal and see the contribution history. Contributions do not change account balances (D-015). | C |
| FR-062 | The app shows progress toward each goal and marks it complete when the saved amount reaches the target. | C |

### 4.8 Recurring bills and reminders

| ID | Requirement | Basis |
|---|---|---|
| FR-070 | The user can create recurring income or expense rules with amount, account, category, frequency (weekly, monthly, yearly), start date and optional end date. | C |
| FR-071 | When the app opens or returns to the foreground, every missed occurrence up to today is created exactly once. | C |
| FR-072 | Each rule can have a local reminder notification before its due date. Default is 1 day before. | C |
| FR-073 | The user can pause, edit and delete a rule. Edits affect future occurrences only. | C |
| FR-074 | Monthly rules fall on the same calendar day each month. In a shorter month they fall on its last day. Recurrence does not depend on the budget period. | C |

### 4.9 Reports

| ID | Requirement | Basis |
|---|---|---|
| FR-080 | The app shows spending by category for a selected budget period as a chart and a list. Figures are net of refunds. | C |
| FR-081 | The app shows income versus expenses for the last 6 budget periods, with expenses net of refunds. | C |
| FR-082 | Reports have a budget period selector. | C |

### 4.10 Settings and general behaviour

| ID | Requirement | Basis |
|---|---|---|
| FR-090 | The user can choose system, light or dark theme. Every screen supports dark mode. | C |
| FR-091 | The user can edit their display name and view their currency (read-only). | C |
| FR-092 | The app asks for notification permission in context (when the user first enables a reminder or alert). If denied, the app still works fully and shows alerts in-app only. | C |
| FR-100 | When the device is offline the app shows a persistent banner and blocks every create, edit and delete with a clear message (D-007). | C |

### 4.11 Loans and debts

| ID | Requirement | Basis |
|---|---|---|
| FR-110 | The user can record money lent to someone or borrowed from someone, with a counterparty name, amount, date, account, optional due date and optional note. Lending decreases the account balance and borrowing increases it. Loans carry no interest (D-024). | C |
| FR-111 | The user can record repayments against a loan, in part or in full. The effect on the account balance is given in the transaction type table. | C |
| FR-112 | Each loan shows the amount repaid, the amount outstanding and its status: open, or settled when nothing is outstanding. | C |
| FR-113 | A repayment cannot exceed the outstanding amount. A loan that has repayments cannot be edited or deleted until its repayments are deleted. | C |
| FR-114 | A debts overview shows the total others owe the user and the total the user owes, and lists the open loans. | C |

## 5. Non-functional requirements

| ID | Requirement | Basis |
|---|---|---|
| NFR-001 | Target Android. Code must stay iOS-compatible: no Android-only APIs without an abstraction (D-005). | C |
| NFR-002 | Security: Firestore rules allow a user to access only their own data and validate every write. No secrets or service-account keys in the repository. | C |
| NFR-003 | Money integrity: amounts are never handled as floating-point numbers. | C |
| NFR-004 | Performance: lists are paginated (page size 50) and live listeners are scoped to the visible budget period. | C |
| NFR-005 | Accessibility: touch targets of at least 48dp, sufficient color contrast in both themes, respect the system font size. | C |
| NFR-006 | Cost: stay within the Firebase free (Spark) plan at personal-use scale. | C |
| NFR-007 | Privacy: no third-party analytics or advertising SDKs in v1. All user data is deletable (FR-005). | C |
| NFR-008 | Testability: business logic is pure and unit-tested. Firestore rules are tested on the emulator. | C |
| NFR-009 | Navigation: the main areas (home, transactions, budgets, reports and a "More" list) are reachable in one tap from a bottom bar. Every other screen has a back control. A form's save and cancel actions sit in one row. The transaction history is visible without scrolling past its filters. | P |

## 6. Open questions

When a question is answered, record the answer as a decision in DECISIONS.md, then set its status here to `Resolved by D-xxx`. Do not delete rows.

| ID | Question | Default if unanswered | Blocks | Status |
|---|---|---|---|---|
| OQ-001 | Are transfers between accounts part of v1? | Yes, as a third transaction type | M3 | Resolved by D-014 |
| OQ-002 | How is Google sign-in implemented with the JS SDK in Expo (auth-session flow or native Google sign-in in a dev build)? | Decide in M1 after testing on a device | M1 | Resolved by D-026 |
| OQ-003 | Which charting library is used? | A lightweight SVG-based library, chosen in M9 | M9 | Resolved by D-016 |
| OQ-004 | Do goal contributions move money out of an account (change its balance)? | No, goals are tracked separately | M7 | Resolved by D-015 |
| OQ-005 | App name, Android package id and Firebase project name? | Placeholder `finance-app`. The package id is permanent once published | M0 | Resolved by D-020 |
| OQ-006 | Does the budget month start on the 1st or on a user-chosen day (for example salary day)? | Calendar month (1st) | M3 | Resolved by D-018 |
| OQ-007 | UI language and number/date formatting? | English UI, formats follow the device locale | M1 | Resolved by D-019 |
