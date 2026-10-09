# Feature 7 — Secure Environments and Credentials

## Goal

Separate environment-specific variables from reusable request definitions and store credentials safely.

## Environment behavior

- Environments such as Local, Development, Staging, and Production.
- Variables include name, value/reference, enabled state, and secret flag.
- Resolve `{{variableName}}` in URLs, query parameters, headers, and bodies.
- Show which environment is active and preview resolved values with secrets masked.
- Export non-secret variables separately; secret values must not be included in exports.

## Credential behavior

- Store credentials server-side encrypted using a managed key or external secret manager.
- Request records reference a credential ID, not raw token/password content.
- Support Bearer/JWT, Basic, API Key, and later OAuth 2.0 with refresh.
- Apply least-privilege workspace/project authorization.
- Redact Authorization, cookies, API keys, and configured sensitive JSON paths from logs/history.
- Rotate/revoke credentials and audit access.

## Security requirements

Browser local/session storage is not a secure vault against XSS or shared-device exposure. Do not treat it as production secret storage. Never commit credentials to source control. Do not expose provider credentials to the browser; resolve them in the server execution service. Protect outgoing requests against SSRF, DNS rebinding, loopback/private IP access, metadata endpoints, and unsafe redirects.

## API contract proposal

- `GET/POST /api/environments`
- `GET/PUT/DELETE /api/environments/{id}`
- `POST /api/credentials`
- `GET /api/credentials` (metadata only; never return secret material)
- `POST /api/credentials/{id}/rotate`
- `DELETE /api/credentials/{id}`

## Acceptance criteria

- Secret values never appear in API responses, logs, or exported collections.
- Access is checked server-side for every credential operation.
- Environments resolve variables predictably and report missing variables before sending.
- Tests cover unauthorized access, redaction, encryption, rotation, and missing references.

## Current baseline status

Environment records can store JSON variables. Credential encryption, credential management endpoints, server-side variable resolution, access control, and secure secret redaction require implementation before production use. Current request credentials are kept in browser session storage for development convenience only.
