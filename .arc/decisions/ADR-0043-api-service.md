---
id: ADR-0043
category: component
title: API Service
status: superseded
superseded_by: ADR-0046
component_id: comp_api_service
responsibility: 'NestJS backend: server-side role enforcement, employee records, leave,
  expenses and approvals, defect tracking, organization and consultant data, in-app
  alerts, onboarding, recruitment and review records, document and attachment metadata,
  user and role administration, audit logging, dashboards, reports and exports, plus
  chat and shopping modules; PostgreSQL via TypeORM'
kind: api_service
serves:
- TESTING-BROWN-17-EPIC-003
- TESTING-BROWN-17-EPIC-004
- TESTING-BROWN-17-EPIC-005
- TESTING-BROWN-17-EPIC-006
- TESTING-BROWN-17-EPIC-007
- TESTING-BROWN-17-EPIC-008
- TESTING-BROWN-17-EPIC-009
- TESTING-BROWN-17-EPIC-010
- TESTING-BROWN-17-EPIC-011
- TESTING-BROWN-17-EPIC-012
- TESTING-BROWN-17-EPIC-013
- TESTING-BROWN-17-EPIC-014
- TESTING-BROWN-17-EPIC-015
- TESTING-BROWN-17-EPIC-016
- TESTING-BROWN-17-EPIC-017
- TESTING-BROWN-17-EPIC-018
- TESTING-BROWN-17-EPIC-019
- TESTING-BROWN-17-EPIC-020
- TESTING-BROWN-17-EPIC-021
- TESTING-BROWN-17-EPIC-022
split_reason: 'Already built: the NestJS service in services/api. Access must be enforced
  on the server as well as in screens (STORY-030).'
talks_to:
- component_id: comp_relational_database
  interaction: sync
  evidence: TESTING-RELEASE-EPIC-004
- component_id: comp_object_storage
  interaction: sync
  evidence: TESTING-RELEASE-STORY-017
- component_id: comp_job_queue
  interaction: async
  evidence: TESTING-RELEASE-STORY-018
- component_id: comp_identity_provider
  interaction: sync
  evidence: 'Human: accounts are created in the app by HR admins and bulk import;
    API Service and Worker hold Cognito admin rights'
rule: Business records and audit logs are written only through the API Service, which
  applies role checks on every request.
evidence:
- type: human
  ref: Yes, TESTING-RELEASE is the same project; keep them
basis: stated
supersedes:
- ADR-0035
---

## Context

Kept separate because Already built: the NestJS service in services/api. Access must be enforced on the server as well as in screens (STORY-030).

Grounded in the person's words ("Yes, TESTING-RELEASE is the same project; keep them").

Serves: TESTING-BROWN-17-EPIC-003, TESTING-BROWN-17-EPIC-004, TESTING-BROWN-17-EPIC-005, TESTING-BROWN-17-EPIC-006, TESTING-BROWN-17-EPIC-007, TESTING-BROWN-17-EPIC-008, TESTING-BROWN-17-EPIC-009, TESTING-BROWN-17-EPIC-010, TESTING-BROWN-17-EPIC-011, TESTING-BROWN-17-EPIC-012, TESTING-BROWN-17-EPIC-013, TESTING-BROWN-17-EPIC-014, TESTING-BROWN-17-EPIC-015, TESTING-BROWN-17-EPIC-016, TESTING-BROWN-17-EPIC-017, TESTING-BROWN-17-EPIC-018, TESTING-BROWN-17-EPIC-019, TESTING-BROWN-17-EPIC-020, TESTING-BROWN-17-EPIC-021, TESTING-BROWN-17-EPIC-022.

## Decision

**Rule.** Business records and audit logs are written only through the API Service, which applies role checks on every request.

NestJS backend: server-side role enforcement, employee records, leave, expenses and approvals, defect tracking, organization and consultant data, in-app alerts, onboarding, recruitment and review records, document and attachment metadata, user and role administration, audit logging, dashboards, reports and exports, plus chat and shopping modules; PostgreSQL via TypeORM

## Talks to

- **Relational Database** (sync) — TESTING-RELEASE-EPIC-004
- **Object Storage** (sync) — TESTING-RELEASE-STORY-017
- **Job Queue** (async) — TESTING-RELEASE-STORY-018
- **Identity Provider** (sync) — Human: accounts are created in the app by HR admins and bulk import; API Service and Worker hold Cognito admin rights

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

The reason it is kept separate no longer holds (Already built: the NestJS service in services/api. Access must be enforced on the server as well as in screens (STORY-030)).

## Evidence

Basis: stated.
- human: Yes, TESTING-RELEASE is the same project; keep them
