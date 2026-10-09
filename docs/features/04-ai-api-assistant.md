# Feature 4 — AI API Assistant

## Goal

Assist users with request creation, troubleshooting, tests, mappings, and workflow drafts.

## Capabilities

- Generate a request draft from natural language.
- Explain a failed request using sanitized method, URL, status, and response excerpt.
- Suggest test assertions from a sample response.
- Suggest source-to-target field mappings.
- Draft a workflow from a user description.
- Explain OpenAPI schemas and authentication configuration.

## Guardrails

AI output is untrusted input. Validate generated URLs, methods, headers, and schemas. Never send a generated request automatically. Require review/confirmation before saving or executing a workflow. Do not send secrets or sensitive response data to an AI provider without explicit policy and user consent. Record provider/model usage without storing sensitive prompt content unnecessarily.

## Backend responsibilities

- Provider configuration via server-side secret configuration.
- Request/response DTO validation and bounded payloads.
- Rate limits, timeouts, cancellation, audit events, and error redaction.
- Clear fallback behavior when the AI provider is not configured.

## Acceptance criteria

- AI results are drafts until user approval.
- Invalid output is rejected with a useful error.
- Provider outages/timeouts are recoverable.
- Secrets are redacted from prompts and logs.

## Current baseline status

The UI calls the existing request-generation endpoint. Error analysis and other AI-assisted mapping/workflow/test features need additional endpoints and validation. The AI provider must be configured on the server.
