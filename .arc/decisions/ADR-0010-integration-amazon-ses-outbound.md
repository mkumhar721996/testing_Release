---
id: ADR-0010
category: integration_surface
title: 'Integration: Amazon SES (outbound)'
status: accepted
superseded_by: null
component_id: comp_worker
rule: Email is sent only by the Worker through Amazon SES.
evidence:
- type: note
  ref: 'Human: ''Email provider: Amazon SES'''
draft_key: integration_surface|amazon ses|worker
---

## Context

Human: 'Email provider: Amazon SES'

## Decision

Amazon SES (outbound)

Applies to Worker.
