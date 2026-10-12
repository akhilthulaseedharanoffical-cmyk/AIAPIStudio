# Interactive API Session and Workflow Rules

## Product behavior
- An Interactive Session is a saved, independently configurable API workflow, not merely a response preview.
- Each saved session owns its API step list, request definitions, step enabled flags, optional cURL-import state, selected collection, mapping connection, and workflow order.
- Selecting a saved session restores its saved steps and mapping connection. Running it must never silently use another session's request definitions.
- Mapping rules are configured and saved once, then reused at runtime. Users should not need to remap values for every run unless a rule, source schema, or target request changes.
- Every enabled API step is executed through the same backend HTTP executor used by Requests. Respect GET, POST, PUT, PATCH, DELETE, headers, query parameters, body, authorization, and backend error/status behavior.
- API response data becomes the source context for subsequent steps. Apply the selected session's mapping rules before constructing the next request.
- Users can choose a result (for example a flight) to continue to the next configured enabled step. Disabled steps are skipped without deleting their request or rules.
- Provide Start and Stop controls. Stop aborts the in-flight request where possible and prevents further automatic transitions. Manual Send Request remains available for individual steps.
- cURL import is optional and can be enabled/disabled per API step. When enabled, import into that step only and preserve parsed method, URL, headers, query parameters, and body. Imported request definitions must be saved with the owning session. When cURL is disabled or unused, users can configure or load a saved request manually and send it normally.
- The Request Builder, Collections, Environments, Workflows, Mapping, and Interactive Sessions pages remain independently usable and cross-link through saved resources.

## Safety and implementation constraints
- Never execute placeholder `.example` endpoints as if they were real provider APIs; warn the user to configure real endpoints.
- Do not log authorization headers, bearer tokens, API keys, passwords, or secret values.
- Client-side localStorage is a prototype persistence layer only. Production credentials belong in a server-side encrypted vault and workflow/session persistence belongs in the backend database.
- Validate JSON after dynamic token resolution and report missing required mapping values clearly.
- Avoid hardcoding behavior solely by step display names. Use stable step IDs, configured order, enabled flags, and the saved mapping connection/rules.
- A failed required step should stop the workflow by default. Optional steps may be configured to continue or stop on failure in a future workflow-policy implementation.

## Runtime execution control rules
- Keep manual **Hit backend** and **Stop request** controls separate from **Start workflow** and workflow-level **Stop**.
- Use one AbortController per API step; do not rely on a single shared controller for concurrent requests.
- Do not auto-advance after a request was aborted or after the workflow was stopped.
- cURL import is opt-in per API step. Toggling it changes only the selected step's `curlEnabled` property; persist that property with the saved session.
- Keep the backend execution endpoint as the only HTTP execution path for interactive requests. Do not send provider requests directly from the browser.

## Request Builder integration (single execution pipeline)
- Interactive Sessions must not introduce a second backend HTTP execution implementation or a separate provider-call endpoint.
- Both the Request Builder Send action and each Interactive Session step must call the shared frontend `execute(request, signal)` adapter in `src/api.ts`, which posts to the existing `/api/execution/request` endpoint.
- Keep backend HTTP policy, response parsing, timeout/error handling, SSRF protections, and provider-call logging centralized in the existing backend execution service. If Request Builder behavior changes, interactive execution must inherit it by using the shared adapter and request contract.
- Share request preparation utilities where practical (query serialization, auth/header composition, body validation, dynamic token resolution) without duplicating the backend call. Session-specific mapping and workflow orchestration happen before/after `execute`, not in a new backend executor.
- Interactive step results must be captured by that step and supplied to the session mapping context. The next enabled step is prepared from the response and saved mapping rules, then calls the same `execute` adapter.
