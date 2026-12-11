# FinTrack

A personal finance app for Android. Track income and expenses across your accounts, set budgets, save toward goals, keep an eye on debts and recurring bills, and see where your money goes.

It is built with React Native (Expo) and uses Firebase Authentication and Cloud Firestore directly from the app. There is no custom server and no Cloud Functions (D-001). v1 is for personal use and is installed from an APK, not from the Play Store (D-027).

New to the app itself? Read [USER_MANUAL.md](USER_MANUAL.md).

## Features

| Area            | What you can do                                                                     |
| --------------- | ----------------------------------------------------------------------------------- |
| Accounts        | Cash, bank, card and e-wallet accounts, balance adjustments, archive                |
| Transactions    | Income, expenses, transfers, refunds, filters by period, account, category and type |
| Budgets         | An overall budget and one per expense category, with alerts                         |
| Savings goals   | Targets with contributions, withdrawals and progress                                |
| Debts and loans | Money lent and borrowed, repayments, what is outstanding                            |
| Recurring bills | Weekly, monthly and yearly rules, created automatically, with reminders             |
| Reports         | Spending by category and income against expenses over six periods                   |
| Settings        | Display name, light or dark theme, budget period start day, delete account          |

The exact requirements are in [docs/PRD.md](docs/PRD.md).

## Tech stack

Expo, React Native, TypeScript, Expo Router, Firebase Auth and Firestore (JS SDK), `react-native-gifted-charts`, Jest. Exact versions and the reasons for each choice are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DECISIONS.md](docs/DECISIONS.md).

## Getting started

You need Node.js (current LTS), the **Expo Go** app on an Android phone, and a Firebase project with Email/Password sign-in and Firestore turned on.

```bash
npm install
cp .env.example .env     # then fill in the six values
npx expo start
```

Scan the QR code with Expo Go. The phone and computer must be on the same network.

**The `.env` values.** In the Firebase console open Project settings, General, Your apps, and register a Web app. Copy its config into the six `EXPO_PUBLIC_FIREBASE_*` entries. They are client settings, not secrets, but `.env` is still git-ignored.

**Security rules.** The rules and indexes are in `firebase/`. Deploy them yourself after any change:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

The Expo SDK version must match the Expo Go version on your phone (D-026).

## Scripts

| Command              | What it does                                                            |
| -------------------- | ----------------------------------------------------------------------- |
| `npm start`          | Start the Expo dev server                                               |
| `npm run android`    | Start and open on an Android device or emulator                         |
| `npm run lint`       | Lint                                                                    |
| `npm run typecheck`  | TypeScript check                                                        |
| `npm test`           | Unit tests (domain and data logic)                                      |
| `npm run test:rules` | Firestore rules tests on the emulator (needs Java and the Firebase CLI) |
| `npm run format`     | Format with Prettier                                                    |

## Project structure

```
app/            Screens and navigation (Expo Router). Thin, no business logic.
  (auth)/       Sign in, sign up, reset password
  (onboarding)/ First-time currency and budget start day
  (tabs)/       The signed-in app
    (main)/     The bottom tab bar: Home, Transactions, Budgets, Reports, More
src/
  domain/       Pure logic: money, budget periods, budgets, recurrence, reports. Unit-tested.
  data/         Everything that talks to Firebase. Screens never import Firestore directly.
  features/     Per-feature state, actions and forms
  components/   Shared UI
  theme/        Light and dark colours
  lib/          Connectivity and write guards
firebase/       Firestore rules, indexes and rules tests
docs/           Project documentation
```

More detail is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Building the APK

```bash
npm install -g eas-cli
eas login
```

`.env` is not uploaded to EAS, so set the six Firebase values on EAS first, once per value:

```bash
eas env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..." --visibility plaintext
```

Then build and install the APK from the link EAS gives you:

```bash
eas build --platform android --profile preview
```

Raise `android.versionCode` in `app.json` for every new build you install over an old one. The full checklist is the M10 section of [docs/PLAYBOOK.md](docs/PLAYBOOK.md).

## Documentation

| File                                         | What it holds                                  |
| -------------------------------------------- | ---------------------------------------------- |
| [USER_MANUAL.md](USER_MANUAL.md)             | How to use the app                             |
| [docs/PRD.md](docs/PRD.md)                   | What the app must do                           |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it is built                                |
| [docs/DECISIONS.md](docs/DECISIONS.md)       | Why it is built that way                       |
| [docs/ROADMAP.md](docs/ROADMAP.md)           | Milestones and the status of every requirement |
| [docs/SESSION_LOG.md](docs/SESSION_LOG.md)   | Hand-off notes between work sessions           |
| [docs/PLAYBOOK.md](docs/PLAYBOOK.md)         | The owner's steps for each milestone           |

## Working with Claude Code

Start every session from [CLAUDE.md](CLAUDE.md). Commit messages name the requirement they serve, for example `feat(transactions): edit flow [FR-041]`.

## Status and licence

Current progress is in [docs/ROADMAP.md](docs/ROADMAP.md). This is a private, personal project and has no public licence.
