# Feature 2 — Visual API Workflow Builder

## Goal

Let users create, inspect, save, and execute multi-step API workflows.

## Node types

- API Request
- Condition / Branch
- Transform
- Map Fields
- Delay / Retry
- Assertion
- Output

## Workflow model

A workflow contains ordered nodes and connections. Each node has an immutable ID, type, display name, configuration, and position. Connections define directed edges. Validate that referenced nodes exist, cycles are rejected unless explicitly supported, and a workflow has a valid starting node.

## Execution behavior

1. Load workflow definition and selected environment.
2. Resolve variables and credential references for each request node.
3. Execute nodes server-side with cancellation and per-step timeout.
4. Place sanitized outputs in a workflow context.
5. Evaluate conditions and mapping rules with bounded data sizes.
6. Stop or continue according to explicit error policy.
7. Persist execution status and per-step timing/error metadata.

## UI

First deliver a simple node list/editor with Add Node, Configure, Connect, Validate, Save, Run, and Execution Details. A canvas with drag-and-drop can follow after the execution model stabilizes.

## API contract proposal

- `GET/POST /api/workflows`
- `GET/PUT/DELETE /api/workflows/{id}`
- `POST /api/workflows/{id}/validate`
- `POST /api/workflows/{id}/execute`
- `GET /api/workflows/{id}/executions`

## Security and acceptance

Workflows must run with server-side SSRF protections and explicit allow/deny policies. Do not allow arbitrary shell, filesystem, or unrestricted network access. Test sequential requests, conditional branching, missing variables, node timeout, cancellation, and failed-step policies.

## Current baseline status

The current backend can create/list/delete workflow records. A full visual graph editor, node persistence endpoints, validator, and workflow execution engine are not yet complete.
