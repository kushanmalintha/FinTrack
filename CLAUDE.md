# CLAUDE.md

Personal finance mobile app. React Native (Expo) with Firebase, frontend-only. Android first. App name: FinTrack (D-020).

This file is the entry point. It points to the docs and sets the working rules. It does not restate requirements, decisions or architecture.

## Start of every session

1. Read this file.
2. Read the newest entry in `docs/SESSION_LOG.md`.
3. Read `docs/ROADMAP.md` for the current milestone and the status of its requirements.
4. Read the parts of `docs/PRD.md`, `docs/ARCHITECTURE.md` and `docs/DECISIONS.md` that the task touches. Do not rely on memory of earlier sessions.
5. Run the docs consistency check (below). If anything fails, fix the docs mismatch or tell the owner before starting.

## Where each fact lives (one fact, one home)

| File | Owns | Never contains |
|---|---|---|
| `docs/PRD.md` | What the app must do (FR and NFR requirements, open questions) | Implementation details, status |
| `docs/ARCHITECTURE.md` | How it is built (stack, structure, data model, flows) | Requirement wording, status |
| `docs/DECISIONS.md` | Why (decision log with status) | Requirement wording |
| `docs/ROADMAP.md` | Milestones, tasks, status of each requirement | Requirement wording |
| `docs/SESSION_LOG.md` | Hand-off history | Anything that is not recorded elsewhere |
| `docs/PLAYBOOK.md` | How the owner works with Claude Code: prompts and owner-only tasks per milestone | Requirements, task lists, design |
| `README.md` | A short overview of the project for GitHub visitors, how to set up, run, test and build the app, and a map of the docs | Requirements, decisions, design detail |
| `USER_MANUAL.md` | How the app is used, from the user's side | Requirements, design, setup |

Other files refer to things by ID (FR-xxx, NFR-xxx, D-xxx, OQ-xxx, M-n), never by copying their text.

**If two docs disagree,** the order of authority is: Accepted decisions in DECISIONS.md, then PRD.md, then ARCHITECTURE.md, then ROADMAP.md, then SESSION_LOG.md. Stop, tell the owner about the conflict, then fix the lower-authority file.

## Rules for the work

- Before starting a milestone, read its "Before you start (owner)" list in `docs/PLAYBOOK.md` and ask the owner to confirm each item is done. Do not work around a missing owner step (for example, by inventing Firebase config values).
- Do not invent requirements. If the task is not in the PRD, add it there as `P` (proposed), tell the owner, and wait for confirmation before building it.
- Items marked `P` in the PRD and `Proposed` in DECISIONS.md are not binding. Ask the owner to confirm them before building anything that is expensive to reverse.
- Never silently change a decision. Add a new entry in DECISIONS.md and mark the old one `Superseded`.
- Hard constraints from accepted decisions: no custom backend, Cloud Functions or server code (D-001); Firebase JS SDK, not `@react-native-firebase` (D-002); no bank sync or import (D-004); one currency per user (D-006); block all writes while offline (D-007); Expo Go for development, so no native modules outside Expo Go and no Google sign-in in v1 (D-026). If a task seems to need to break one of these, stop and ask.
- Screens never import `firebase/firestore` directly. Data access goes through `src/data/` (D-012).
- Before changing the data model, update `docs/ARCHITECTURE.md` in the same change, and update `firebase/firestore.rules` and `firebase/firestore.indexes.json` if affected.
- Commit messages reference the requirement: `feat(transactions): edit flow [FR-041]`.

## Docs consistency check

Done by reading the docs, with no script. Report each failed item to the owner.

1. Every FR and NFR in `docs/PRD.md` has exactly one row in the ROADMAP traceability table, with a milestone that exists and a status of Todo, In progress, Done or Deferred. No row refers to a requirement that is not in the PRD.
2. Every ID mentioned in any doc (FR, NFR, OQ, D, M) is defined in its home file: FR, NFR and OQ in the PRD, D in DECISIONS, M in ROADMAP. No ID is defined twice.
3. Every decision has a status of Accepted, Proposed, Superseded or Rejected. A Superseded decision names its replacement.
4. Every open question in the PRD is `Open` or `Resolved by D-xxx`.
5. `docs/PLAYBOOK.md` has a section for every ROADMAP milestone.
6. Once code exists: the data model in ARCHITECTURE.md matches the code and `firebase/firestore.rules`, and every requirement marked Done has code and tests.

## Changing a requirement

1. Edit the requirement in `docs/PRD.md`.
2. If a decision is added or reversed, add or supersede an entry in `docs/DECISIONS.md`.
3. Update the traceability row in `docs/ROADMAP.md`. New requirements need a row.
4. Update `docs/ARCHITECTURE.md` if the design is affected.
5. Run the docs consistency check.

## End of every session

1. Update requirement status and tick tasks in `docs/ROADMAP.md`. Mark a requirement `Done` only when it works and its tests pass.
2. Update every doc that the work affected. Code and docs must agree when the session ends.
3. Add a new entry at the top of `docs/SESSION_LOG.md` using the template there. Record mismatches found and the first step for next time.
4. Run the docs consistency check and fix every failure.
5. In the final message to the owner, list docs changed and open questions.
