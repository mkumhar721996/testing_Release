---
id: ADR-0041
category: component
title: Object Storage
status: accepted
superseded_by: null
component_id: comp_object_storage
responsibility: Stores HR documents, defect attachments and expense receipts; runs
  on Amazon S3
kind: infrastructure
serves:
- TESTING-BROWN-17-EPIC-004
- TESTING-BROWN-17-EPIC-010
- TESTING-BROWN-17-EPIC-012
- TESTING-BROWN-17-EPIC-018
split_reason: Document/file management is a distinct backing-service capability (blob
  storage) separate from relational data
rule: HR documents are stored encrypted in Object Storage and read only through the
  API Service; the database holds metadata only.
evidence:
- type: human
  ref: 'File storage: Amazon S3'
- type: work_item
  ref: TESTING-BROWN-17-STORY-017
basis: stated
supersedes:
- ADR-0019
draft_key: components|object storage
---

## Context

Kept separate because Document/file management is a distinct backing-service capability (blob storage) separate from relational data.

Grounded in the person's words ("File storage: Amazon S3"), work item TESTING-BROWN-17-STORY-017.

Serves: TESTING-BROWN-17-EPIC-004, TESTING-BROWN-17-EPIC-010, TESTING-BROWN-17-EPIC-012, TESTING-BROWN-17-EPIC-018.

## Decision

**Rule.** HR documents are stored encrypted in Object Storage and read only through the API Service; the database holds metadata only.

Stores HR documents, defect attachments and expense receipts; runs on Amazon S3

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

The reason it is kept separate no longer holds (Document/file management is a distinct backing-service capability (blob storage) separate from relational data).

## Evidence

Basis: stated.
- human: File storage: Amazon S3
- work_item: TESTING-BROWN-17-STORY-017
