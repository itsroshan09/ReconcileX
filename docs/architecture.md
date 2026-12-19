![flow](architecture.svg)
ADR 1. Use native ES modules for offline execution without package installation. Compute proposals locally. Persist whole session snapshots via Spring JDBC to avoid object graph migrations. Tradeoff is single operator and whole-document writes.
Backlog in order: test matching, import, decisions, API, dashboard, compare strategies, browser regression, archive and CI.