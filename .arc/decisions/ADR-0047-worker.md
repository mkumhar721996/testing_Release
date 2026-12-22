---
id: ADR-0047
category: component
title: Worker
status: accepted
superseded_by: null
component_id: comp_worker
responsibility: 'Background jobs from the Job Queue: alert fan-out, email notifications
  and reminders for leave and onboarding tasks, bulk import of about 600 staff from
  a spreadsheet with account creation, report generation, and reimbursement and spend
  exports. Today only a stub (services/worker/src/index.ts) with no queue, email,
  database or Cognito client; all of its work is still to be built.'
kind: worker
serves:
- TESTING-BROWN-17-EPIC-005
- TESTING-BROWN-17-EPIC-011
- TESTING-BROWN-17-EPIC-015
- TESTING-BROWN-17-EPIC-016
- TESTING-BROWN-17-EPIC-019
- TESTING-BROWN-17-EPIC-021
- TESTING-BROWN-17-EPIC-022
split_reason: Component scaffolded in services/worker as a stub; email, reminders
  and a 600-row import must run outside the request path (TESTING-BROWN-17-EPIC-021).
talks_to:
- component_id: comp_job_queue
  interaction: async
  evidence: TESTING-RELEASE-EPIC-005
- component_id: comp_relational_database
  interaction: sync
  evidence: TESTING-RELEASE-STORY-018
- component_id: comp_object_storage
  interaction: sync
  evidence: Worker generates documents
- component_id: comp_identity_provider
  interaction: sync
  evidence: TESTING-RELEASE-STORY-018
rule: Background and long-running work runs in the Worker via the Job Queue, never
  inside API request handling.
evidence:
- type: scan
  ref: services/worker/src/index.ts
  lines: 1-3
- type: scan
  ref: services/worker/package.json
basis: derived
supersedes:
- ADR-0044
draft_key: components|worker
---

## Context

Kept separate because Component scaffolded in services/worker as a stub; email, reminders and a 600-row import must run outside the request path (TESTING-BROWN-17-EPIC-021).

Grounded in the codebase scan (services/worker/src/index.ts), the codebase scan (services/worker/package.json).

Serves: TESTING-BROWN-17-EPIC-005, TESTING-BROWN-17-EPIC-011, TESTING-BROWN-17-EPIC-015, TESTING-BROWN-17-EPIC-016, TESTING-BROWN-17-EPIC-019, TESTING-BROWN-17-EPIC-021, TESTING-BROWN-17-EPIC-022.

## Decision

**Rule.** Background and long-running work runs in the Worker via the Job Queue, never inside API request handling.

Background jobs from the Job Queue: alert fan-out, email notifications and reminders for leave and onboarding tasks, bulk import of about 600 staff from a spreadsheet with account creation, report generation, and reimbursement and spend exports. Today only a stub (services/worker/src/index.ts) with no queue, email, database or Cognito client; all of its work is still to be built.

## Talks to

- **Job Queue** (async) — TESTING-RELEASE-EPIC-005
- **Relational Database** (sync) — TESTING-RELEASE-STORY-018
- **Object Storage** (sync) — Worker generates documents
- **Identity Provider** (sync) — TESTING-RELEASE-STORY-018

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

The reason it is kept separate no longer holds (Component scaffolded in services/worker as a stub; email, reminders and a 600-row import must run outside the request path (TESTING-BROWN-17-EPIC-021)).

## Evidence

Basis: derived.
- Code: [`services/worker/src/index.ts` lines 1-3](../../services/worker/src/index.ts#L1-L3)
- Code: [`services/worker/package.json`](../../services/worker/package.json)
