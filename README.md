# FinTrack

FinTrack is a personal finance app for Android. It tracks income and expenses across your accounts, keeps budgets and savings goals, follows debts and recurring bills, and shows where your money goes.

It is built with React Native (Expo) and TypeScript, with Firebase for sign-in and storage. To see how the app is used, read the [user manual](USER_MANUAL.md).

## Features

| Area            | What you can do                                                                          |
| --------------- | ---------------------------------------------------------------------------------------- |
| Accounts        | Track cash, bank, card and e-wallet balances, correct a balance, archive old accounts    |
| Transactions    | Record income, expenses, transfers and refunds, and filter them                          |
| Budgets         | Set an overall budget and one per expense category, with alerts                          |
| Savings goals   | Set a target, add or withdraw money, and follow progress                                 |
| Debts and loans | Record money lent and borrowed, repayments, and what is outstanding                      |
| Recurring bills | Create weekly, monthly or yearly transactions automatically, with reminders              |
| Reports         | See spending by category, and income against expenses over six budget periods            |
| Settings        | Choose a light or dark theme, set the day your budget period starts, delete your account |

## How it is built

The app talks directly to Firebase Authentication and Cloud Firestore. There is no custom server and there are no Cloud Functions ([why](docs/DECISIONS.md#d-001--frontend-only-app-on-firebase)).

- **Security rules are the backend checks.** Users can reach only their own data, and the rules check the fields and types of every write. They are [tested on the Firestore emulator](docs/ARCHITECTURE.md#5-security-rules).
- **Money is stored as integers**, in cents or the currency's smallest unit, which [avoids rounding errors](docs/DECISIONS.md#d-010--money-stored-as-integer-minor-units).
- **Balances stay in step with transactions**, because both change in the [same atomic write](docs/ARCHITECTURE.md#invariants).
- **Financial logic is plain TypeScript** in `src/domain`, separate from the screens and covered by unit tests.
- **All Firestore access goes through `src/data`**, so [screens never call it directly](docs/DECISIONS.md#d-012--data-access-through-repository-functions-and-snapshot-hooks).

**Stack:** Expo, React Native, TypeScript, Expo Router, Firebase JS SDK, Zod, `react-native-gifted-charts` and Jest. Versions are listed in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#2-stack).

### Project structure

```
app/            Screens and navigation (Expo Router)
  (auth)/       Sign in, sign up, reset password
  (onboarding)/ First-time currency and budget start day
  (tabs)/       The signed-in app
    (main)/     The bottom tab bar: Home, Transactions, Budgets, Reports, More
src/
  domain/       Money, budget periods, recurrence, reports and other pure logic
  data/         Everything that talks to Firebase
  features/     State, actions and forms for each feature
  components/   Shared UI
  theme/        Light and dark colours
  lib/          Connectivity checks and write guards
firebase/       Firestore rules, indexes and rules tests
docs/           Project documentation
```

## Getting started

You need:

- Node.js (current LTS)
- An Android phone with [Expo Go](https://expo.dev/go), in a version that supports the project's Expo SDK
- A Firebase project of your own (the free plan is enough)
- The [Firebase CLI](https://firebase.google.com/docs/cli), to deploy the security rules

1. **Clone the project and install its packages.**

   ```bash
   git clone https://github.com/kushanmalintha/FinTrack.git
   cd FinTrack
   npm install
   ```

2. **Set up Firebase.** In the [Firebase console](https://console.firebase.google.com), create a project, turn on Email/Password sign-in, create a Firestore database, and register a Web app.

3. **Add your Firebase settings.** Copy the example file:

   ```bash
   cp .env.example .env
   ```

   Fill in all six values from the Web app's config (Project settings > General > Your apps). Replace the project ID that is already there, because it belongs to the author's project.

4. **Deploy the security rules and indexes** to your project:

   ```bash
   firebase login
   firebase deploy --only firestore:rules,firestore:indexes --project <your-project-id>
   ```

   Keep the `--project` option. Without it, the command targets the author's project.

5. **Start the app.**

   ```bash
   npm start
   ```

   Scan the QR code with Expo Go. The phone and the computer must be on the same network.

## Development

| Command              | What it does                                    |
| -------------------- | ----------------------------------------------- |
| `npm start`          | Start the Expo dev server                       |
| `npm run android`    | Start and open on an Android device or emulator |
| `npm test`           | Run the unit tests                              |
| `npm run test:rules` | Run the security rules tests on the emulator    |
| `npm run typecheck`  | Check types                                     |
| `npm run lint`       | Lint                                            |
| `npm run format`     | Format with Prettier                            |

The rules tests need Java and the Firebase CLI. They run locally and do not touch a real Firebase project.

## Building the APK

Builds run on [EAS Build](https://docs.expo.dev/build/introduction/) and need a free Expo account.

1. **Install the CLI and sign in.**

   ```bash
   npm install -g eas-cli
   eas login
   ```

2. **Link your own EAS project** (skip this if you are the author). Remove `owner` and `extra.eas.projectId` from `app.json`, then run `eas init`.

3. **Set the six Firebase values on EAS**, because `.env` is not uploaded. Run this once for each `EXPO_PUBLIC_FIREBASE_*` name:

   ```bash
   eas env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..." --visibility plaintext
   ```

4. **Build**, then install the APK from the link EAS gives you.

   ```bash
   eas build --platform android --profile preview
   ```

Raise `android.versionCode` in `app.json` before each build that will replace an installed one. The full release checklist is in the [playbook](docs/PLAYBOOK.md#m10--settings-polish-and-release).

## Documentation

| File                                         | What it holds                                  |
| -------------------------------------------- | ---------------------------------------------- |
| [USER_MANUAL.md](USER_MANUAL.md)             | How to use the app                             |
| [docs/PRD.md](docs/PRD.md)                   | What the app must do                           |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it is built                                |
| [docs/DECISIONS.md](docs/DECISIONS.md)       | Why it is built that way                       |
| [docs/ROADMAP.md](docs/ROADMAP.md)           | Milestones and the status of every requirement |
| [docs/SESSION_LOG.md](docs/SESSION_LOG.md)   | Notes from each work session                   |
| [docs/PLAYBOOK.md](docs/PLAYBOOK.md)         | The author's steps for each milestone          |

The project is developed with Claude Code. Its working rules are in [CLAUDE.md](CLAUDE.md).

## Status and licence

Version 1 is for the author's personal use and is installed from an APK, not from the Play Store. Current progress is in the [roadmap](docs/ROADMAP.md).

The project has no public licence.
