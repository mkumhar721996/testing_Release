---
id: ADR-0029
category: cross_cutting
title: 'Cross-cutting: API/webhook extensibility'
status: accepted
superseded_by: null
component_id: null
rule: Third-party integrations use the API's inbound endpoints and outbound webhooks,
  never direct data access.
decision: Inbound API endpoints and outbound webhook framework in the API Service
evidence:
- type: note
  ref: 'Human: ''API/Webhook framework'''
draft_key: cross_cutting_concerns|api/webhook extensibility
---

## Context

Human: 'API/Webhook framework'

## Decision

Inbound API endpoints and outbound webhook framework in the API Service
