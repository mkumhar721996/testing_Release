---
id: ADR-0042
category: component
title: Web App
status: accepted
superseded_by: null
component_id: comp_web_app
responsibility: 'Browser-based React UI: sign-in, employee records and org structure,
  leave, expenses, defect tracking, organization detail panel, dashboards and reports,
  with role-based views, plus the chat and shopping screens as modules'
kind: web_ui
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
split_reason: 'Already built: the React web client in apps/web; the only client the
  backlog describes.'
talks_to:
- component_id: comp_api_service
  interaction: sync
  evidence: Web App calls the API directly
- component_id: comp_identity_provider
  interaction: sync
  evidence: TESTING-RELEASE-STORY-028
rule: The Web App reaches business data only through the API Service and authenticates
  users only through the Identity Provider.
evidence:
- type: human
  ref: Yes, TESTING-RELEASE is the same project; keep them
basis: stated
supersedes:
- ADR-0034
draft_key: components|web app
---

## Context

Kept separate because Already built: the React web client in apps/web; the only client the backlog describes.

Grounded in the person's words ("Yes, TESTING-RELEASE is the same project; keep them").

Serves: TESTING-BROWN-17-EPIC-003, TESTING-BROWN-17-EPIC-004, TESTING-BROWN-17-EPIC-005, TESTING-BROWN-17-EPIC-006, TESTING-BROWN-17-EPIC-007, TESTING-BROWN-17-EPIC-008, TESTING-BROWN-17-EPIC-009, TESTING-BROWN-17-EPIC-010, TESTING-BROWN-17-EPIC-011, TESTING-BROWN-17-EPIC-012, TESTING-BROWN-17-EPIC-013, TESTING-BROWN-17-EPIC-014, TESTING-BROWN-17-EPIC-015, TESTING-BROWN-17-EPIC-016, TESTING-BROWN-17-EPIC-017, TESTING-BROWN-17-EPIC-018, TESTING-BROWN-17-EPIC-019, TESTING-BROWN-17-EPIC-020, TESTING-BROWN-17-EPIC-021, TESTING-BROWN-17-EPIC-022.

## Decision

**Rule.** The Web App reaches business data only through the API Service and authenticates users only through the Identity Provider.

Browser-based React UI: sign-in, employee records and org structure, leave, expenses, defect tracking, organization detail panel, dashboards and reports, with role-based views, plus the chat and shopping screens as modules

## Talks to

- **API Service** (sync) — Web App calls the API directly
- **Identity Provider** (sync) — TESTING-RELEASE-STORY-028

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

The reason it is kept separate no longer holds (Already built: the React web client in apps/web; the only client the backlog describes).

## Evidence

Basis: stated.
- human: Yes, TESTING-RELEASE is the same project; keep them
