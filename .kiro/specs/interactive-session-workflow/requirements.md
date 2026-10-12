# Requirements — Saved Interactive API Workflow

## Purpose
Make saved Interactive Sessions executable workflows whose API requests, mapping rules, collection association, and step order are restored consistently between runs.

## Functional requirements
1. Each session stores its own ordered API steps and request definitions. Session selection restores these settings.
2. Each step has a stable ID, display/API name, HTTP request, enabled flag, response, status, and error state.
3. Start runs the first enabled step. Stop aborts the active HTTP call where supported and prevents subsequent workflow transitions. A step can also be sent manually without starting the whole workflow.
4. A successful response is parsed and made available to the session context. Selecting a response item stores it as a dynamic value and prepares the next enabled step.
5. Saved mapping rules are reused automatically for every run. Source values are extracted from the current API response, transformations are applied, and target values are supplied to the next request.
6. Disabled steps are skipped; enabling/disabling does not delete request definitions or mapping rules.
7. cURL import is optional per step. When enabled, a cURL command is parsed into method, URL, headers, query, and body. The request is scoped to the active step and saved with the session. cURL is not required to execute manually configured requests.
8. HTTP execution uses the same backend executor as Request Builder and supports GET, POST, PUT, PATCH, DELETE, query parameters, headers, authorization, and body.
9. A session can be associated with a collection and mapping connection. Collection and mapping selection are restored when the session is selected.
10. Runtime errors, HTTP status codes, and stopped state are visible. No success is reported before the backend returns.

## Acceptance criteria
- Save two sessions with different endpoints and step order; selecting each restores only its own request definitions.
- Configure mapping rules once, save the session, and run it twice; mapping rules are reused on both runs.
- Disable SSR and run Availability → select result → Pricing; SSR is skipped and the next enabled step is selected.
- Start then Stop a session; no later API step is triggered after Stop.
- Import cURL into one enabled step, save, reload the session, and verify that the imported request remains on that step only.
- Disable cURL import and manually configure/send an API request; the request still executes normally.
- Verify GET and POST against a controlled test endpoint through the backend executor.
- Verify invalid JSON, unresolved required values, non-2xx responses, and network errors are surfaced without silently sending malformed requests.

## Current implementation caveats
The present frontend prototype persists sessions and steps in browser localStorage. Backend persistence, production credential vaulting, full workflow condition policies, and end-to-end test coverage must be completed before production use.

## Runtime request controls and optional cURL import
- Every API step must expose a distinct **Hit backend** action that calls the existing backend request-execution endpoint using the step's configured HTTP method, URL, headers, query parameters, authorization, and body.
- Every in-flight API step must expose a **Stop request** action. Stopping must abort the associated `AbortController`, clear that step's loading state, and prevent any subsequent workflow transition from being started by the stopped request.
- The workflow-level **Stop** action must cancel all in-flight step requests and prevent further automatic progression.
- cURL import is optional and disabled by default per step. Its checkbox must be controlled by that step's `curlEnabled` value; when enabled, the cURL editor/import action is visible only for the active step. Toggling must update the active step and be included when the session is saved.
- Disabling cURL import must not disable manually configured requests, saved requests, or backend execution.
- Request execution results must be stored against the step that initiated the request and remain available to interactive response selection and downstream mapping.

## Mandatory architecture constraint — shared Request Builder executor
- Do not create a new backend endpoint/service solely for Interactive Session API calls.
- Request Builder and Interactive Session API steps must both call `execute(request, signal)` from `frontend/AIAPIStudio.Web/src/api.ts`; this adapter targets the existing `/api/execution/request` endpoint.
- The session runner may resolve dynamic tokens, apply saved mapping rules, and build the step's `ApiRequest`, but the actual backend hit must go through the same request execution pipeline as the Requests page.
- Responses returned by that shared execution pipeline must be stored on the active session step and exposed to downstream mapping and interactive selection.
- Cancellation signals must be forwarded through the shared adapter. Backend cancellation behavior is determined by the existing executor and its HTTP client.

### Additional acceptance criteria
- Network inspection confirms both Requests > Send and Interactive Session > Hit backend POST to `/api/execution/request` and no interactive-only execution endpoint is called.
- The same request method, auth/header/query/body contract and backend response/error format are used by both entry points.
- A response from an interactive step is attached to that step and is the source for the next step's saved mapping rules.
