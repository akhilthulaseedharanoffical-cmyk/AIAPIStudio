# Feature 1 — Advanced API Request Builder

## Goal

Provide a reusable HTTP request editor with Params, Authorization, Headers, Body, Scripts, and Settings tabs.

## User experience

- Request metadata: name, collection, method, URL, Save, Duplicate, Delete, Send.
- Params: key, value, description, enabled; disabled rows are excluded from the URL.
- Authorization: No Auth, Bearer/JWT, Basic, API Key in header or query. OAuth 2.0 is a later extension.
- Headers: editable key/value rows and JSON validation.
- Body: none, raw JSON, raw XML, form URL encoded, multipart form data where supported by the executor.
- Scripts: pre-request and post-response test panels; safe assertions are the default.
- Settings: timeout, redirects, TLS verification, and response handling. Security-sensitive options must be enforced by the server, not trusted from the browser.
- Request history: method, URL, time, status, duration; never save secrets in history.

## Data contract

Request configuration should be a versioned object associated with `ApiRequestDefinition` or a related configuration entity. Include `params`, `headers`, `authType`, `credentialReference`, `bodyMode`, `body`, `preRequestScript`, `testScript`, and `settings`. Do not put raw passwords or tokens in the ordinary request record.

## Backend work

- Extend request DTOs and persistence with migration.
- Validate methods, URLs, JSON headers, query parameters, and body mode.
- Resolve credential references server-side.
- Add cancellation, bounded timeouts, response-size limits, and safe redirect policy to execution.

## Acceptance criteria

- Reloading a saved request restores its non-secret configuration from the backend.
- Enabled query parameters are encoded correctly.
- Auth mode changes the outgoing request correctly without showing secret values in logs.
- Invalid JSON/configuration is rejected before execution.
- Timeout/cancellation and HTTP error responses are shown clearly.

## Current baseline status

The current UI has the six tabs and basic request execution. Some advanced configuration is browser-local, script execution is limited, and settings such as SSL/redirect preferences are not yet guaranteed to be enforced by the backend. Do not use browser storage as a production vault.
