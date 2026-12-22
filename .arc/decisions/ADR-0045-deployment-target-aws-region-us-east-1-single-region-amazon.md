---
id: ADR-0045
category: deployment_target
title: 'Deployment target: AWS region us-east-1 (single region), Amazon EKS'
status: accepted
superseded_by: null
component_id: null
rule: All application components run as containers on Amazon EKS in us-east-1, with
  production and staging in separate AWS accounts; changing region topology needs
  a new architecture decision.
decision: AWS region us-east-1 (single region), Amazon EKS (Kubernetes) for compute
  running the Web App, API Service and Worker as containers; production and staging
  environments in separate AWS accounts
evidence:
- type: human
  ref: 'Accepted: Amazon EKS (Kubernetes)'
basis: stated
supersedes:
- ADR-0026
draft_key: deployment_target|
---

## Context

Grounded in the person's words ("Accepted: Amazon EKS (Kubernetes)").

## Decision

**Rule.** All application components run as containers on Amazon EKS in us-east-1, with production and staging in separate AWS accounts; changing region topology needs a new architecture decision.

AWS region us-east-1 (single region), Amazon EKS (Kubernetes) for compute running the Web App, API Service and Worker as containers; production and staging environments in separate AWS accounts

## Revisit when

The deployment target or its hosting constraints change.

## Evidence

Basis: stated.
- human: Accepted: Amazon EKS (Kubernetes)
