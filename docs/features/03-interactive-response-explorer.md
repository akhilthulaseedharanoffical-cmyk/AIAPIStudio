# Feature 3 — Interactive Response Explorer

## Goal

Turn raw JSON/XML responses into selectable values, tables, cards, and reusable mapping inputs while keeping the native response viewer available.

## Core interactions

- Auto-detect JSON arrays, objects, XML, and plain text.
- Show arrays as tables and objects as expandable trees/cards.
- Select a value and display its JSONPath-like path, type, and value.
- Copy value/path or store the selected value in an environment variable.
- Map source path to a target request field and preview the transformed request.
- Keep the native JSON/XML response viewer accessible.
- Show a separate interactive response window without closing the request builder.

## Data safety

Render response text as text, not HTML. Escape values in any generated document. Bound tree depth and response size. Never execute markup or script returned by an API. Redact secrets from diagnostic output.

## API contract proposal

- `POST /api/responses/inspect`
- `POST /api/mappings/preview`
- `POST /api/mappings/apply`
- `POST /api/environments/{id}/variables`

## Acceptance criteria

- A user can select nested values including array indexes.
- Selected values can be previewed in a second request before sending.
- Invalid JSON falls back to a safe raw viewer.
- Very large/deep payloads do not freeze the UI.

## Current baseline status

The baseline has a native response viewer, a separate basic interactive window, and a mapping endpoint. Full tree selection, JSON-path support, variable binding, XML interaction, and data-to-workflow binding need additional implementation.
