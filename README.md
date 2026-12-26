# ReconcileX

Two festival registrations claim one payment. Which one should you admit? ReconcileX compares expected records and bank CSVs locally, holds conflicting claims for evidence and tracks every human decision.

![Festival dashboard](docs/overview.png)

## Why I built ReconcileX

A registration team might see two people quoting the same bank reference. Choosing the first plausible match would make the queue shorter, but it could also leave the actual payer without a receipt. I wanted a tool that could explain when the evidence supports a decision and when a human needs to inspect it.

The central rule is that one incoming payment cannot fund two conflicting claims. Amounts use integer paise, and review decisions are replayed so that Undo can restore the previous allocation.

## How the matching decision works

| Evidence | Points | Comparison |
| --- | ---: | --- |
| Reference | 40 | Nonempty and equal, preserving case and leading zeros |
| Amount | 30 | Equal integer paise |
| Name | 20 | Equal after converting to lowercase |
| Date | 10 | Within three calendar days in either direction |

Suppose a ₹500 receipt has reference `009`. Registration 03 matches every field, scoring 100. Registration 04 also claims `009`. Safe mode holds the match because the reference occurs twice in the expected records. A score ranks evidence. Uniqueness is an additional condition for automatic confirmation.

### Why a review queue matters

A stricter rule leaves more work for a reviewer. The Reconciliation Lab makes that trade-off visible by comparing decisions on a common dataset. The system does not attempt a global assignment or fuzzy identity matching.

## Run in three minutes

Download the runnable ZIP from Releases, extract it to a writable directory and run start.cmd on Windows or `sh start.sh` on macOS or Linux with Java 21. The equivalent command is `java -jar reconcilex-1.0.0.jar`. Open http://127.0.0.1:8080/ using that exact host. Stop with Ctrl+C.

Choose Try the Demo. Inspect 04 and compare its reference with 03. Check the [walkthrough](docs/demo-guide.md) for an allocation, undo and Lab comparison. Import 0E.csv as expected and 0T.csv as bank to repeat with files.

### Verify the demo with a known result

1. Start the Pulse demo. The initial confirmed total is ₹1,000 out of ₹4,000.
2. Search for 04 and compare credit B3 with the competing claim. For this synthetic scenario, enter a review reason and accept it.
3. Export the summary and look for 150000 paise, equivalent to ₹1,500.
4. Undo the most recent decision and check that the confirmed total returns to ₹1,000.

These are the expected values in the [demo guide](docs/demo-guide.md). Use the built-in data for this exercise.

## Decision rules

Only a unique nonempty reference with equal amount, matching name and date within three days confirms automatically. Split and excess payments need review. [Scoring](docs/matching-algorithm.md) describes the shortlist. Reports use integer paise.

## Follow a disputed payment through the code

| Stage | Implementation |
| --- | --- |
| Parse and compare | [core.mjs](frontend/core.mjs) parses CSV, converts amounts to integer paise and compares candidate records. |
| Apply a decision | The same module replays review events and rejects conflicting allocations. [Core tests](frontend/core.test.mjs) cover split payments, reuse and undo. |
| Save a session | [App.java](src/main/java/rx/App.java) exposes GET and POST on `/api` and stores session IDs, revisions and document bodies in H2. |

To inspect the matching rules independently of the web server, run `node --test frontend/core.test.mjs` from the repository root.

## Build from source

Use JDK 21, Maven 3.9, Node.js 24 or later and PowerShell 7. If using Windows, start `pwsh` before running the project scripts.

```powershell
git clone https://github.com/itsroshan09/ReconcileX.git
cd ReconcileX
java -version
mvn -version
node --version
./scripts/test.ps1
./scripts/dev.ps1
```

The test script runs the Node suites first, followed by Maven verification. The development script starts Spring Boot. Use `http://127.0.0.1:8080/` because the application checks the request host. Stop the server before packaging or backing up the local data directory.

### Limits I would address next

The application is designed for a trusted, single-user machine. The stored review history is reversible and local clients can replace a snapshot. Multi-user deployment would require authentication, per-session authorization and an independently protected audit log. I would also model reversals explicitly before supporting automated refund handling.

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