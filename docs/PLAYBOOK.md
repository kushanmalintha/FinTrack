# Playbook: working with Claude Code, start to release

> **Owns:** how the owner and Claude Code work together: the session routine, prompts to copy, and the tasks only the owner can do, milestone by milestone.
> **Does not contain:** requirements (PRD.md), the task list and status (ROADMAP.md), design (ARCHITECTURE.md), reasons for choices (DECISIONS.md). Those are referenced, never copied.
> **Written for:** the owner. Claude Code reads this file only for the "Before you start (owner)" list of the current milestone.
> **Last updated:** 2026-12-10

**Division of work.** Claude Code writes all application code, tests, configuration files and doc updates. You do what needs your accounts, your devices or your approval: creating Firebase and Google Play resources, installing tools, running builds on your phone, deploying rules, reviewing changes and committing. Each milestone below lists both.

**Code lives in the repo, not here.** The design is in ARCHITECTURE.md and the tasks are in ROADMAP.md. This playbook tells you what to ask for and how to check it. If you want a different design, change the docs first (see "Changing a requirement"), then ask Claude Code.

---

## 1. One-time setup

### Tools on your computer

| Tool | Why |
|---|---|
| Node.js (current LTS) and npm | Run Expo and tests |
| Git, and a GitHub repository | Version control |
| The Expo Go app from the Play Store on an Android phone (or, optionally, Android Studio with an emulator) | Run the app during development (D-026) |
| A recent JDK | Required by the Firestore emulator for rules tests (check the Firebase emulator docs for the current minimum version) |
| Firebase CLI (`npm install -g firebase-tools`, then `firebase login`) | Run emulators and deploy rules |
| EAS CLI (`npm install -g eas-cli`, then `eas login`) | Cloud builds, mainly for release |
| Claude Code | Install it following Anthropic's current instructions |

Accounts you need: a Google account (Firebase), an Expo account (EAS), GitHub, and later a Google Play developer account (M10).

### Put the docs in the repo

1. Extract `FinTrack-docs.zip` into the repo root so you have `CLAUDE.md` and `docs/`.
2. Optional: open Claude Code and ask it to run the docs consistency check described in CLAUDE.md and report any failures.
3. Commit to `main`: `docs: add project documentation`.

### Settings that keep Claude Code safe

In Claude Code's permission settings (check its current documentation for the syntax):

- Allow without asking: reading files, `npm`, `npx`, `node`, `git status`, `git diff`, `git add`, `git commit`.
- Always ask first: `firebase deploy`, `eas build`, `git push`, anything that deletes files.

Rule: Claude Code never deploys to Firebase or builds a production app on its own. You run those commands after reviewing.

---

## 2. The session routine

One session is one focused piece of work, usually a few ROADMAP tasks. Start a fresh Claude Code session for each; long sessions lose detail.

**Branches.** One branch per milestone, named like `m1-auth-onboarding`. Merge into `main` when the milestone's requirements are `Done` in ROADMAP.md and the docs consistency check passes.

**Do not run `/init`.** CLAUDE.md already exists and `/init` could overwrite it.

### Prompt 1: start a session

```text
Follow the start-of-session steps in CLAUDE.md. Then tell me: the current milestone,
the last session's "Next" line, and which ROADMAP tasks you propose to do in this session.
Use plan mode. Do not write code until I approve the plan.
```

### Prompt 2: end a session

```text
Follow the end-of-session steps in CLAUDE.md. Update ROADMAP.md and every doc the work
affected, add a SESSION_LOG.md entry, run the docs consistency check and fix any failures.
Then list: files changed, requirements now Done, anything left unfinished, and any place
where the code departs from the docs.
```

### Prompt 3: review before commit

```text
Compare the current git diff against PRD.md, ARCHITECTURE.md and DECISIONS.md.
List every place where the code departs from them, every requirement ID the diff touches,
and any test that is missing. Do not change anything yet.
```

### Prompt 4: change or add a requirement

```text
I want to change this: <describe it>. Follow "Changing a requirement" in CLAUDE.md.
Show me the exact edits to PRD.md, DECISIONS.md, ARCHITECTURE.md and ROADMAP.md before
you make them, and tell me which already-written code is affected.
```

### Prompt 5: fix a bug

```text
Bug: <what you did, what happened, what you expected>. Find the cause first and explain it.
Check whether the docs describe the intended behaviour. If the docs are wrong or silent,
say so and propose the doc change. Then fix it and add a test that fails without the fix.
```

### Prompt 6: docs and code have drifted

```text
Audit the repo against the docs. For each requirement in ROADMAP.md marked Done, confirm the
code and tests exist. For each data model field in ARCHITECTURE.md, confirm the code and
firestore.rules match. List every mismatch and propose which side to fix. Do not fix yet.
```

### Your review loop for every session

1. Read the plan before approving. Reject anything that is not in the PRD (CLAUDE.md tells Claude Code to ask first).
2. When it finishes, run `git diff` or review in your editor. Read the data-layer code and the rules yourself; they protect money data.
3. Run `npm test` and `npx tsc --noEmit`. Ask Claude Code to run the docs consistency check.
4. Test on your phone using the "You verify" list for the milestone.
5. Commit with the requirement ID, for example `feat(accounts): archive accounts [FR-021]`.

---

## 3. Milestones

Every milestone follows the same pattern: do the owner steps, start a session with Prompt 1, give the milestone prompt, verify, end with Prompt 2, commit, merge.

### M0 — Project setup

**Before you start (owner)**
- Install the tools in section 1 and commit the docs.
- In the Firebase console, create a project on the free Spark plan. Choose the project name. Its id must be globally unique.
- In that project, register a Web app. Copy its config values (api key, auth domain, project id, app id and so on) somewhere safe; they go in `.env` later.
- Tell Claude Code the Firebase project id so it can record it in ARCHITECTURE.md.

**Prompt for Claude Code**

```text
We are starting M0. Plan every M0 task in ROADMAP.md first and wait for my approval.
Constraints: do not overwrite or delete CLAUDE.md or docs/. Scaffold the Expo
TypeScript project with Expo Router in the repo root (scaffold in a temp folder and move
files if needed) and remove all demo screens and sample code. Pin the Expo SDK version.
Record the SDK version, library versions and the Firebase project id (<project id>) in
ARCHITECTURE.md. The project must run in Expo Go (D-026): use only modules bundled with
Expo Go and choose the Expo SDK version that the current Expo Go supports.
Build the theme tokens, the money helpers with unit tests, ESLint, Prettier and Jest.
```

**Claude Code implements:** the Expo project, TypeScript strict config, lint and test setup, folder structure from ARCHITECTURE.md, light and dark theme tokens, `src/domain/` money helpers with tests, `.env.example`, `.gitignore`.

**You verify**
- `npm test` and `npx tsc --noEmit` pass, and Claude Code reports that the docs consistency check passes.
- Run `npx expo start`, open Expo Go on your phone (same Wi-Fi network) and scan the QR code. The themed empty app opens. If the phone cannot connect, try `npx expo start --tunnel`.
- Switch the phone between light and dark mode; the app follows.
- You understand and agree with any decision Claude Code recorded.

**Commit:** `chore: project setup [NFR-001]`. Merge to `main`.

### M1 — Auth and onboarding

**Before you start (owner)**
- Firebase console, Authentication: enable the Email/Password sign-in provider.
- Firebase console, Firestore: create the database in production mode. Pick a region near you, for example Mumbai (`asia-south1`) or Singapore (`asia-southeast1`). The region cannot be changed later.
- Fill `.env` with the Web app config values from M0. Never commit `.env`.
- Run `firebase login` and confirm Java is installed for the emulator.

**Prompt for Claude Code**

```text
We are starting M1. Plan first and wait for my approval. Implement every M1 task in ROADMAP.md.
Use email/password only (D-026) and the flows in ARCHITECTURE.md.
Write firebase/firestore.rules and emulator tests that prove a user cannot read or write
another user's data and that invalid writes are rejected. Do not deploy anything. When done,
tell me the exact commands to run the emulator tests and to deploy the rules.
```

**Claude Code implements:** Firebase initialisation and auth persistence, sign-up, sign-in, reset and sign-out screens, the route guard (signed out, onboarding, tabs), currency selection and the `users/{uid}` profile document, the offline banner and write guard, Firestore rules with emulator tests.

**You verify**
- Create an account with email, sign out, sign in, request a password reset and receive the email.
- Force-close and reopen the app: you are still signed in.
- Turn on airplane mode: the banner appears and any save is blocked with a clear message.
- The Firestore console shows a `users/{uid}` document with the expected fields.
- The emulator rules tests pass. Review `firebase/firestore.rules` yourself, then deploy: `firebase deploy --only firestore:rules,firestore:indexes`.

**Commit:** `feat(auth): sign-in, onboarding, rules [FR-001]`.

### M2 — Accounts and categories

**Before you start (owner):** nothing new. Decide whether you want to adjust any default category before it is seeded; the list is FR-014.

**Before you test (owner):** this milestone changes `firebase/firestore.rules` (the `defaultCategoriesSeeded` flag and category rules). Review the diff, then deploy with `firebase deploy --only firestore:rules,firestore:indexes` before opening the app, or the default categories cannot be created.

**Prompt for Claude Code**

```text
We are starting M2. Plan first and wait for my approval. Implement every M2 task in ROADMAP.md.
Default category seeding must run once and be safe if interrupted or run twice.
Pick sensible icons from the icon family in D-021 for every default category and show me the
table of category, icon and colour before you finish.
```

**Claude Code implements:** default category seeding, accounts and categories repositories and screens, the icon and colour picker, archive behaviour, balances and total.

**You verify**
- Default categories appear with icons and colours; edit a few of them.
- Create one account of each type with an opening balance; the balances and the total are right.
- Archive an account and a category; they disappear from pickers.
- Everything is readable in dark mode.
- Sign out and in again: no duplicate default categories.

**Commit:** `feat(accounts,categories): CRUD, icons, archive [FR-020]`.

### M3 — Transactions

This is the riskiest milestone because it holds the balance rules.

**Before you start (owner):** after the rules from M1 are deployed, expect to deploy updated rules and indexes at the end of this milestone.

**Prompt for Claude Code**

```text
We are starting M3. Plan first and wait for my approval. Implement every M3 task in ROADMAP.md.
Follow invariant I-1 and the budget period rules in ARCHITECTURE.md exactly. Put all balance
and period logic in pure functions in src/domain with unit tests, including start days 1 and 25
and a transaction on the boundary day. Add composite indexes to firebase/firestore.indexes.json
rather than relying on console error links. Add a dev-only way to generate 100 sample
transactions that is excluded from release builds.
```

**Claude Code implements:** the transaction repository (create, edit, delete with atomic balance updates), transfers, the budget period function, the start-day setting, the paginated and filtered list, the home summary, the currency lock, extended rules and indexes, the dev-only sample data tool.

**You verify**
- Add income, expense and transfer; account balances change correctly.
- Edit an expense's amount and its account; both balances are right. Delete it; they return.
- Set the start day to 25, add transactions on the 24th and 25th, and confirm they fall in different periods.
- Generate sample data; the list pages smoothly and filters work.
- The currency can no longer be changed after the first transaction.
- Read the transaction code in `src/data` and its tests yourself. Then deploy rules and indexes with `firebase deploy --only firestore:rules,firestore:indexes`. The indexes take a few minutes to build; wait until the Firebase console shows them as Enabled before testing the account, category and type filters.
- Settings (budget start day, currency) is opened from More. The sample-data buttons that M3 added were removed from Settings later.

**Commit:** `feat(transactions): add, edit, delete, transfers, periods [FR-040]`.

### M4 — Adjustments and refunds

**Before you start (owner):** nothing new.

**Prompt for Claude Code**

```text
We are starting M4. Plan first and wait for my approval. Implement every M4 task in ROADMAP.md.
Follow invariant I-6 for refunds and the type table in PRD.md. Cover the refund cap and the
expense deletion guard with tests, including two refunds that together exceed the expense.
```

**Claude Code implements:** the balance adjustment flow, the refund flow, refund limits and deletion guard, spending totals net of refunds, extended rules and tests.

**You verify**
- Adjust an account to its real bank balance; an adjustment appears in the list and is not counted as income or expense.
- Refund part of an expense; the account balance rises and the category spending falls in the period of the refund date.
- A refund larger than the expense is rejected.
- An expense with a refund cannot be deleted until the refund is.
- Deploy the updated rules first: `firebase deploy --only firestore:rules`. The refund checks live in the rules, so refunds fail until they are deployed.
- "Adjust balance" is on the account's edit screen; "Record refund" is on an expense's edit screen.

**Commit:** `feat(transactions): adjustments and refunds [FR-046]`.

### M5 — Loans and debts

**Before you start (owner):** nothing new.

**Prompt for Claude Code**

```text
We are starting M5. Plan first and wait for my approval. Implement every M5 task in ROADMAP.md.
Follow invariant I-7. Test over-repayment, repaying in several steps to exactly zero, and the
rule that a loan with repayments cannot be edited or deleted.
```

**Claude Code implements:** loan records, repayments with atomic totals, the debts overview, extended rules and tests.

**You verify**
- Record a lent loan and a borrowed loan; balances move in the right direction.
- Repay in parts; outstanding and status update; the final repayment settles the loan.
- Over-repayment is rejected.
- Loans and repayments never appear in income, spending, budgets or reports.
- A loan with repayments cannot be edited or deleted until its repayments are deleted.
- Deploy the updated rules first: `firebase deploy --only firestore:rules`. Loans fail until they are deployed, because the rules now require each loan to come with its principal transaction.
- The debts overview is opened with "Debts and loans" on the home screen. Tap a loan to see its repayments, record one, or edit and delete the loan.

**Commit:** `feat(loans): loans, repayments, overview [FR-110]`.

### M6 — Budgets and alerts

**Before you start (owner):** use a phone running a recent Android version for testing; Android asks for notification permission at runtime.

**Prompt for Claude Code**

```text
We are starting M6. Plan first and wait for my approval. Implement every M6 task in ROADMAP.md.
Spent means expenses minus refunds in the budget period. Test the alert logic as pure functions:
crossing 80 percent, crossing 100 percent, repeated saves, and a start-day change mid-period.
```

**Claude Code implements:** budget repository and screens, progress display, the alert evaluator, in-app notices and local notifications, the optional overall budget.

**You verify**
- Set a budget; progress matches your own arithmetic.
- Cross 80 percent: one alert. Add more spending: no repeat. Cross 100 percent: one more alert.
- Add a refund; the spent amount falls.
- Deny notification permission; the in-app notice still appears.
- A category that has a budget can be archived but not deleted.
- Deploy the updated rules first: `firebase deploy --only firestore:rules`. Budgets fail until they are deployed, because the rules now require the budget id to be its category id.
- Budgets is opened with the "Budgets" button on the home screen. Android asks for notification permission the first time you save a budget.
- Local notifications in Expo Go: if the system notification does not appear but the orange in-app alert does, that is expected on some Expo Go versions; tell Claude and it will be noted.

**Commit:** `feat(budgets): budgets and alerts [FR-050]`.

### M7 — Savings goals

**Before you start (owner):** nothing new.

**Prompt for Claude Code**

```text
We are starting M7. Plan first and wait for my approval. Implement every M7 task in ROADMAP.md.
Goal contributions never change account balances (D-015). Test that savedMinor stays equal to
the sum of contributions after adds, withdrawals and deletions.
```

**Claude Code implements:** goal repository and screens, contributions with atomic totals, progress and completion.

**You verify**
- Create a goal, add and withdraw contributions, and see the progress.
- Reaching the target marks it complete.
- Account balances are untouched by contributions.
- Withdrawing below the target reopens a completed goal; deleting a contribution corrects the saved amount; a withdrawal larger than the saved amount is rejected.
- Deploy the updated rules first: `firebase deploy --only firestore:rules`. Contributions fail until they are deployed, because the rules now require each one to move the goal total in the same write.
- Goals is opened with the "Savings goals" button on the home screen. Tap a goal to add or withdraw, tap a history row to delete it, or edit and delete the goal at the bottom.

**Commit:** `feat(goals): savings goals [FR-060]`.

### M8 — Recurring bills and reminders

**Before you start (owner):** plan to test on your own phone; Android may delay scheduled notifications on some devices.

**Prompt for Claude Code**

```text
We are starting M8. Plan first and wait for my approval. Implement every M8 task in ROADMAP.md.
Follow invariant I-4. Put recurrence date calculation in pure functions with tests for weekly,
monthly (including the 31st in February and leap years) and yearly rules, and an end date.
Test that running the catch-up twice, or from two devices, creates each occurrence only once.
```

**Claude Code implements:** recurring rule repository and screens, the idempotent catch-up on launch and on return to the foreground, reminder scheduling, the notification permission flow, pause, edit and delete.

**You verify**
- Create a monthly rule with a start date in the past; opening the app creates each missed occurrence once, and reopening creates none.
- A rule on the 31st runs on the last day of shorter months.
- Pause a rule; nothing is created. Edit it; only future occurrences change.
- A reminder arrives before a due date. Denying permission does not break the app.
- Deploy the updated rules first: `firebase deploy --only firestore:rules`. Recurring rules and the transactions they create fail until then, because the rules now tie each generated transaction to its rule.
- "Recurring bills" is on the home screen. Add a rule with a start date in the past to see the catch-up: close the app fully and open it again, or switch away and back. The reminder is at 9:00; to test quickly, set "On the day" with a rule due today, or "1 day before" with a rule due tomorrow, and check that the time has not already passed. Expo Go and Android battery settings can delay scheduled notifications; if none arrives, tell Claude and it will be noted.
- A rule's type, repeat and start date cannot be changed after it is saved; delete it and add it again. Resuming a paused rule skips what was missed while it was paused.

**Commit:** `feat(recurring): rules, catch-up, reminders [FR-070]`.

### M9 — Reports and charts

**Before you start (owner):** nothing new.

**Prompt for Claude Code**

```text
We are starting M9. Plan first and wait for my approval. Implement every M9 task in ROADMAP.md.
Confirm the peer dependencies of react-native-gifted-charts (D-016) before installing, and
record the final versions in ARCHITECTURE.md. Compute report totals with the same pure
functions the home screen and budgets use, so the numbers cannot disagree.
```

**Claude Code implements:** the category spending chart and list, the income versus expense chart, the period selector, empty states, dark-mode-safe chart colours.

**You verify**
- Pick a period and add up a few categories by hand; the chart matches.
- Totals match the home screen and budgets for the same period.
- Refunds reduce spending; transfers, adjustments and loans do not appear.
- Charts are legible in both themes.
- No rules deploy is needed for this milestone. Reports is opened with the "Reports" button on the home screen. Use Previous and Next to change the period; the six-period chart ends at the period you pick and highlights it. If the app was already running, restart Expo (`npx expo start -c`) after pulling, because two new native modules (`react-native-svg`, `expo-linear-gradient`) are bundled in Expo Go and need a fresh bundle.

**Commit:** `feat(reports): spending and trend charts [FR-080]`.

### M9.5 — Navigation and UX polish

**Before you start (owner):** nothing new. You confirmed NFR-009 and the bar layout (Home, Transactions, Budgets, Reports, More) when you approved the plan.

**Prompt for Claude Code**

```text
We are starting M9.5. Implement every M9.5 task in ROADMAP.md (NFR-009). Keep every existing
route URL working, and update ARCHITECTURE.md for the new route layout in the same change.
```

**Claude Code implements:** a bottom tab bar, a header with a back control on pushed screens, a More list, one-row save and cancel, and a compact transactions filter bar.

**You verify**
- Every old entry (add transaction, add account, goals, loans, recurring, categories, settings, sign out) is reachable.
- Every screen opened from a tab has a back arrow, and the phone's back button returns to where you were.
- Save and cancel sit side by side on every form.
- On Transactions the first rows show without scrolling; filters apply and clear.
- Check light and dark, and a large system font size.

**Commit:** `feat(nav): bottom tab bar [NFR-009]`.

### M10 — Settings, polish and release

**Before you start (owner)**
- The app is for your own phone (D-027), so there is no Play Console, privacy policy or store listing to prepare.
- Create a free Expo account and run `npx eas-cli login` (once).
- Set the six Firebase values on EAS (copy them from your `.env`, because the file is not uploaded). For each one: `npx eas-cli env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..." --visibility plaintext`, and the same for `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._STORAGE_BUCKET`, `..._MESSAGING_SENDER_ID` and `..._APP_ID`.
- Optional: replace the placeholder images in `assets/images` with your own icon and splash.

**Prompt for Claude Code**

```text
We are starting M10. Plan first and wait for my approval. Implement every M10 task in ROADMAP.md.
Account deletion must remove every subcollection and then the auth user, including the
re-authentication step in ARCHITECTURE.md. Configure app.json and eas.json for the APK (D-027).
Do not run any eas build or firebase deploy command yourself.
Run an accessibility and dark-mode pass over every screen and list what you changed.
```

**Claude Code implements:** theme and profile settings, in-app account deletion with its rules test, the accessibility pass and contrast tests, `eas.json`, the version code, and a check that development tools are not in the release bundle.

**You verify**
- Settings: change the theme to Light, Dark and System; the whole app follows at once and keeps it after a restart. Edit your display name; the greeting on Home changes.
- Delete a test account that has a refund, a loan with repayments, a goal with contributions and a recurring rule. The app returns to sign-in. The Firebase console shows no data under that user and no user in Authentication. A wrong password deletes nothing.
- Every screen works in dark mode and with a larger system font (Android Settings, Display, Font size).
- No rules deploy is needed for this milestone (the rules did not change).
- Build and install: `npx eas-cli build --platform android --profile preview`, then download the APK from the link and install it on your phone.
- In the installed APK check email sign-in, a notification (a recurring-bill reminder), and every tab once more. Release builds can behave differently from Expo Go.
- After a few days, open the Usage tab in the Firebase console; reads, writes and deletes are far inside the free plan.

**Commit:** `feat(settings): theme, profile, account deletion [FR-005]`, then `chore(release): apk build config [NFR-006]`. Tag the release, for example `v1.0.0`.

---

## 4. After v1

- **New feature or change:** use Prompt 4. Nothing is built until the docs say so.
- **Bugs:** use Prompt 5.
- **iOS:** a new decision that supersedes D-005. Add requirements for it, then plan new milestones in ROADMAP.md.
- **Offline support:** switching to the native Firebase SDK would supersede D-002 and D-007. Treat it as its own project.

## 5. When something goes wrong

| Symptom | Likely cause and fix |
|---|---|
| The docs consistency check reports failures | Read the listed problems. A missing traceability row or an undefined ID is the usual cause. Fix the docs. |
| Claude Code builds something not in the PRD | Stop it. Use Prompt 4, or tell it to revert and follow CLAUDE.md. |
| Claude Code ignores a decision | Point to the decision ID. If the decision is wrong, supersede it with Prompt 4 instead of letting the code drift. |
| Docs and code disagree | Run Prompt 6, then decide which side is right. |
| Session gets long or confused | Run Prompt 2, commit, then start a fresh session with Prompt 1. |
| Expo Go says the project is incompatible | The Expo SDK version in the project does not match the Expo Go app on your phone. Update Expo Go, or ask Claude Code to move the project to the supported SDK (record it in ARCHITECTURE.md). |
| `permission-denied` from Firestore | The rules reject the write. Check the emulator test, not the client code. Redeploy rules if they changed. |
| A query asks for an index | Have Claude Code add it to `firebase/firestore.indexes.json`, then deploy. |
| A save hangs when offline | The write guard from M1 is missing on that path (D-007). It is a bug. |
