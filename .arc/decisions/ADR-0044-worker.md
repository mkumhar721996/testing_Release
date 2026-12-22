---
id: ADR-0044
category: component
title: Worker
status: superseded
superseded_by: ADR-0047
component_id: comp_worker
responsibility: 'Background jobs from the Job Queue: alert fan-out, email notifications
  and reminders for leave and onboarding tasks, bulk import of about 600 staff from
  a spreadsheet with account creation, report generation, and reimbursement and spend
  exports'
kind: worker
serves:
- TESTING-BROWN-17-EPIC-005
- TESTING-BROWN-17-EPIC-011
- TESTING-BROWN-17-EPIC-015
- TESTING-BROWN-17-EPIC-016
- TESTING-BROWN-17-EPIC-019
- TESTING-BROWN-17-EPIC-021
- TESTING-BROWN-17-EPIC-022
split_reason: 'Already built: the worker in services/worker. Email, reminders and
  a 600-row import run outside the request path.'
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
- type: human
  ref: Yes, TESTING-RELEASE is the same project; keep them
- type: work_item
  ref: TESTING-BROWN-17-EPIC-021
basis: stated
supersedes:
- ADR-0036
---

## Context

Kept separate because Already built: the worker in services/worker. Email, reminders and a 600-row import run outside the request path.

Grounded in the person's words ("Yes, TESTING-RELEASE is the same project; keep them"), work item TESTING-BROWN-17-EPIC-021.

Serves: TESTING-BROWN-17-EPIC-005, TESTING-BROWN-17-EPIC-011, TESTING-BROWN-17-EPIC-015, TESTING-BROWN-17-EPIC-016, TESTING-BROWN-17-EPIC-019, TESTING-BROWN-17-EPIC-021, TESTING-BROWN-17-EPIC-022.

## Decision

**Rule.** Background and long-running work runs in the Worker via the Job Queue, never inside API request handling.

Background jobs from the Job Queue: alert fan-out, email notifications and reminders for leave and onboarding tasks, bulk import of about 600 staff from a spreadsheet with account creation, report generation, and reimbursement and spend exports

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

The reason it is kept separate no longer holds (Already built: the worker in services/worker. Email, reminders and a 600-row import run outside the request path).

## Evidence

Basis: stated.
- human: Yes, TESTING-RELEASE is the same project; keep them
- work_item: TESTING-BROWN-17-EPIC-021
