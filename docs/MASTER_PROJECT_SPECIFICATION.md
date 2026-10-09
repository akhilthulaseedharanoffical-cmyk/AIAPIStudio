# AI API Studio — Complete Build Specification

The repository itself is the implementation source of truth.

## Product
A generic API development, testing, interactive-response and workflow platform.

## Required response modes
1. Native: JSON/XML/text/raw with status, headers, timing and size.
2. Interactive: optional schema-driven rendering in a separate browser window.

## Interactive security
No arbitrary provider HTML/JavaScript is executed. Interactive content is rendered from constrained data/components.

## Workflow
API Request -> Response -> Interactive Selection -> Mapping -> Next Request -> Response -> Continue.

## Core domains
Users, organizations, workspaces, projects, collections, requests, environments, executions, mappings, workflows, credentials, tests, audit events, AI.

## AI
AI is an assistant and must not silently execute destructive actions. Provider configuration is externalized.
