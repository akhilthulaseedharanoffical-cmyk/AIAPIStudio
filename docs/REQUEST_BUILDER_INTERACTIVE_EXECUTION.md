# Request Builder and Interactive Sessions — Shared Execution

Interactive Sessions are an orchestration layer over the existing Request Builder execution path, not a separate HTTP client/backend implementation.

## Single execution path

- Request Builder's Send action calls `execute(request, signal)` from `frontend/AIAPIStudio.Web/src/api.ts`.
- Interactive Session steps call the same `execute(request, signal)` adapter.
- That adapter posts to the existing `/api/execution/request` endpoint.
- The backend remains responsible for the actual outbound HTTP call, response/error handling, and its configured security controls.

## What Interactive Sessions add

Before calling `execute`, the runner resolves dynamic tokens and applies saved mapping rules to the step's request definition. After `execute` returns, the runner stores the response on the active step and makes it available to the selected session's mapping context and the next enabled step. The runner does not make direct provider calls from the browser and must not create an interactive-only backend executor.

## Manual and workflow execution

- **Hit backend** executes only the selected step through the shared executor.
- **Start workflow** runs the configured enabled steps in order, applying saved mappings between them.
- **Stop request / Stop workflow** forwards cancellation signals where supported and prevents further automatic transitions after stop.
- cURL import only populates the active step's request definition; it does not change the execution path. Without cURL, users can configure the request manually or load a saved Request Builder request.

## Verification

Open browser DevTools Network tab and send the same controlled test request from Request Builder and Interactive Sessions. Both should call `POST /api/execution/request` with the shared `ApiRequest` contract. Compare method, URL, headers, query, body, status, and error behavior. Never use production credentials in test requests.

## Current implementation note

The current frontend already imports and calls the shared `execute` adapter in both Request Builder and Interactive Session step execution. Request preparation differs by entry point because Request Builder has its own form state and Interactive Sessions add dynamic-token/mapping state. Keep actual backend execution centralized; where possible, factor common request-preparation behavior into reusable frontend utilities.
