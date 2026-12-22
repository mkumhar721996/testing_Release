---
id: ADR-0027
category: cross_cutting
title: 'Cross-cutting: Configurability & reusability across business domains'
status: accepted
superseded_by: null
component_id: null
rule: Business-domain specifics are expressed as configuration, not hard-coded per
  use case.
decision: Entities, workflows and settings are configurable metadata, not hard-coded
  per domain
evidence:
- type: note
  ref: 'Human: ''configurable so that it can support different business use cases'''
draft_key: cross_cutting_concerns|configurability & reusability across business domains
---

## Context

Human: 'configurable so that it can support different business use cases'

## Decision

Entities, workflows and settings are configurable metadata, not hard-coded per domain
