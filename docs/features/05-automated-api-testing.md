# Feature 5 — Automated API Testing

## Goal

Define, execute, and report reusable API assertions and collection test runs.

## Initial assertion types

- HTTP status equals / is in range
- Response time under threshold
- JSON path exists
- JSON path equals / not equals / contains
- Response header equals / exists
- JSON Schema validation

## Execution model

A test definition references a saved request and a structured assertion list. Test execution calls the same secured backend executor used by normal requests. Results record pass/fail, assertion message, duration, and a sanitized response reference. Collection runs execute in a deterministic order and stop/continue according to user-selected policy.

## Script policy

Prefer declarative assertions. If JavaScript compatibility is introduced later, use a dedicated sandbox with no ambient filesystem, shell, or unrestricted network access, CPU/time/memory limits, and a small explicit API. Never use `eval` or execute scripts inside the API process with unrestricted privileges.

## API contract proposal

- `POST /api/tests/{id}/run`
- `POST /api/test-runs`
- `GET /api/test-runs/{id}`
- `GET /api/requests/{id}/test-runs`

## Acceptance criteria

- Each assertion yields an explicit PASS/FAIL/SKIP result.
- Invalid assertions are validation errors, not silent successes.
- Results persist and can be reviewed after refresh.
- Tokens and sensitive response fields are redacted.

## Current baseline status

Test definitions can be saved, and the request screen has a limited post-response assertion runner. A general backend test-run service, persisted run results, collection runner, schema validation, and full test UI remain future work.
