# ReconcileX

Two festival registrations claim one payment. Which one should you admit? ReconcileX compares expected records and bank CSVs locally, holds conflicting claims for evidence and tracks every human decision.

![Festival dashboard](docs/overview.png)

## Run in three minutes

Download the runnable ZIP from Releases, extract it to a writable directory and run start.cmd on Windows or `sh start.sh` on macOS or Linux with Java 21. The equivalent command is `java -jar reconcilex-1.0.0.jar`. Open http://127.0.0.1:8080/ using that exact host. Stop with Ctrl+C.

Choose Try the Demo. Inspect 04 and compare its reference with 03. Check the [walkthrough](docs/demo-guide.md) for an allocation, undo and Lab comparison. Import 0E.csv as expected and 0T.csv as bank to repeat with files.

## Decision rules

Only a unique nonempty reference with equal amount, matching name and date within three days confirms automatically. Split and excess payments need review. [Scoring](docs/matching-algorithm.md) describes the shortlist. Reports use integer paise.

## Follow a disputed payment through the code

| Stage | Implementation |
| --- | --- |
| Parse and compare | [core.mjs](frontend/core.mjs) parses CSV, converts amounts to integer paise and compares candidate records. |
| Apply a decision | The same module replays review events and rejects conflicting allocations. [Core tests](frontend/core.test.mjs) cover split payments, reuse and undo. |
| Save a session | [App.java](src/main/java/rx/App.java) exposes GET and POST on `/api` and stores session IDs, revisions and document bodies in H2. |

To inspect the matching rules independently of the web server, run `node --test frontend/core.test.mjs` from the repository root.

## Engineering

![Architecture](docs/architecture.svg)

Java 21, Spring Boot, JDBC, H2 and native browser modules. With Maven 3.9, Node 24+ and PowerShell 7 run the following from the repository root.

```powershell
./scripts/build.ps1
./scripts/verify.ps1
```

The build runs Node tests and Maven clean verify before generating target/ReconcileX-v1.0.0.zip. For development use ./scripts/dev.ps1. See [testing](docs/testing.md) for measurements and [API](docs/api.md) for persistence.

Use only on a trusted machine. Imported records stay in local plaintext data/ and export files. Read [privacy](docs/privacy.md) and [limitations](docs/limitations.md) before use. This application cannot move money.

Developed with Codex assistance across research, design, implementation, testing, review, documentation, packaging and automation.