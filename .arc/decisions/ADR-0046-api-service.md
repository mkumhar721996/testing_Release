---
id: ADR-0046
category: component
title: API Service
status: accepted
superseded_by: null
component_id: comp_api_service
responsibility: 'NestJS backend (23 routes): server-side role enforcement, employee
  records, leave, expenses and approvals, defect tracking, organization and consultant
  data, in-app alerts, onboarding, recruitment and review records, document and attachment
  metadata, user and role administration, audit logging, dashboards, reports and exports,
  plus chat and shopping modules; PostgreSQL via TypeORM, documents and receipts in
  S3, sign-in and user admin via Cognito'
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
  evidence: services/api/src/app/app.module.ts
- component_id: comp_object_storage
  interaction: sync
  evidence: services/api/src/documents/s3-document-storage.ts; services/api/src/expenses/s3-receipt-storage.ts
- component_id: comp_job_queue
  interaction: async
  evidence: TESTING-RELEASE-STORY-018
- component_id: comp_identity_provider
  interaction: sync
  evidence: services/api/src/auth/aws-cognito-auth.ts
rule: Business records and audit logs are written only through the API Service, which
  applies role checks on every request.
evidence:
- type: scan
  ref: services/api/package.json
- type: scan
  ref: services/api/src/app/app.module.ts
basis: derived
supersedes:
- ADR-0043
draft_key: components|api service
---

## Context

Kept separate because Already built: the NestJS service in services/api. Access must be enforced on the server as well as in screens (STORY-030).

Grounded in the codebase scan (services/api/package.json), the codebase scan (services/api/src/app/app.module.ts).

Serves: TESTING-BROWN-17-EPIC-003, TESTING-BROWN-17-EPIC-004, TESTING-BROWN-17-EPIC-005, TESTING-BROWN-17-EPIC-006, TESTING-BROWN-17-EPIC-007, TESTING-BROWN-17-EPIC-008, TESTING-BROWN-17-EPIC-009, TESTING-BROWN-17-EPIC-010, TESTING-BROWN-17-EPIC-011, TESTING-BROWN-17-EPIC-012, TESTING-BROWN-17-EPIC-013, TESTING-BROWN-17-EPIC-014, TESTING-BROWN-17-EPIC-015, TESTING-BROWN-17-EPIC-016, TESTING-BROWN-17-EPIC-017, TESTING-BROWN-17-EPIC-018, TESTING-BROWN-17-EPIC-019, TESTING-BROWN-17-EPIC-020, TESTING-BROWN-17-EPIC-021, TESTING-BROWN-17-EPIC-022.

## Decision

**Rule.** Business records and audit logs are written only through the API Service, which applies role checks on every request.

NestJS backend (23 routes): server-side role enforcement, employee records, leave, expenses and approvals, defect tracking, organization and consultant data, in-app alerts, onboarding, recruitment and review records, document and attachment metadata, user and role administration, audit logging, dashboards, reports and exports, plus chat and shopping modules; PostgreSQL via TypeORM, documents and receipts in S3, sign-in and user admin via Cognito

## Talks to

- **Relational Database** (sync) — services/api/src/app/app.module.ts
- **Object Storage** (sync) — services/api/src/documents/s3-document-storage.ts; services/api/src/expenses/s3-receipt-storage.ts
- **Job Queue** (async) — TESTING-RELEASE-STORY-018
- **Identity Provider** (sync) — services/api/src/auth/aws-cognito-auth.ts

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

The reason it is kept separate no longer holds (Already built: the NestJS service in services/api. Access must be enforced on the server as well as in screens (STORY-030)).

## Evidence

Basis: derived.
- Code: [`services/api/package.json`](../../services/api/package.json)
- Code: [`services/api/src/app/app.module.ts`](../../services/api/src/app/app.module.ts)
