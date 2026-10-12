# Interactive API Session Runner

## Purpose

The Interactive Sessions menu now includes an API session runner for testing a sequence such as Availability → Pricing → SSR/Baggage → Booking in one workspace. Each API step owns its request configuration and response. Selecting an item in a response stores the selected object as dynamic context and starts the next configured step.

## Per-step request setup

For every step, a user can:

- Choose an API component name: Availability, Pricing, SSR/Baggage, Booking, or Custom API.
- Load that component's editable sample request.
- Load an existing saved request from the request library.
- Edit request name, method, URL, headers JSON, query JSON, and body JSON.
- Send the request independently.
- Inspect its response as Interactive cards or Classic JSON.

The included sample URLs use `your-api-host.example` intentionally. Replace these with the real API endpoint, authentication headers, and required request fields before execution. No airline/provider endpoint or credential is fabricated.

## Selection-to-next-request behavior

When a selectable response object is clicked:

1. The object is stored in session dynamic context (`selectedFlight` for Availability, `selectedPrice` for Pricing, and `selectedItem` for other steps).
2. The selected object's fields are used to resolve dynamic tokens in the next request.
3. If a Mapping connection is selected, its mapping rules are evaluated against the selected object. Matching target paths are written into the next request body's JSON, where possible.
4. The next configured API step is executed and its output is shown in the same Interactive Sessions page.
5. The response remains available for inspection in Interactive or Classic JSON mode.

This auto-continues one step at a time when the user selects a result. It does not automatically submit a booking without a user selection at the prior step.

## Dynamic token syntax

Use `{{path.to.value}}` in the request URL, headers JSON, query JSON, or body JSON. Tokens are resolved immediately before execution.

Examples:

- `{{selectedFlight.id}}`
- `{{selectedFlight.offerId}}`
- `{{selectedFlight.origin}}`
- `{{selectedFlight.destination}}`
- `{{selectedPrice.offerId}}`
- `{{steps.Availability.body.id}}`
- `{{steps.Pricing.body.offerId}}`
- `{{selectedIndex}}`

The token buttons insert the selected token at the current cursor in the active request body editor. Sample Pricing, SSR/Baggage, and Booking requests already include typical tokens.

## Mapping connection integration

Choose a Mapping connection in the Interactive API Session section. When a result is selected, mapping rules are matched against the selected object (with a fallback for common source paths such as `$.flight.id` when the selected object itself represents one flight). Successful values are transformed according to the rule and assigned to the configured target path in the next request body. Dynamic tokens remain available for fields not covered by mapping rules.

Because provider response schemas differ, users must verify each rule's source path and target path against their real API response and next request schema.

## Persistence and security notes

- Session steps and selected values are stored in this browser's local storage in this build. They are not yet shared as server-side multi-user session records.
- API execution goes through the configured backend request executor; do not place production credentials in sample requests or commit secrets to source control.
- The example URL must be replaced with a real endpoint. The backend's outbound request security policy still applies.
- Dynamic tokens currently resolve to strings. For complex object/array mappings, use explicit mapping rules and validate the resulting request JSON.
- This runner is a frontend step runner; it does not imply that the separate persisted Workflow engine has been fully implemented.
