# Interactive Session Workflow Execution

## What this implementation adds
- Each saved interactive session can store its own ordered API-step request definitions (`apiSteps`) in local browser storage.
- Selecting a saved session restores its saved API steps and mapping connection.
- The session list has a **Start** action. The runner has **Start workflow**, **Stop**, and per-step **Send request** actions.
- Each API step has an enabled toggle. Disabled steps remain saved but are skipped when advancing through a running workflow.
- cURL import is optional and toggled per API step. When enabled, cURL is imported into the active step only. The request can be saved with the session. cURL is not required; manually configured requests and saved Request Builder requests can be executed.
- API calls go through the existing `execute` frontend client and `/api/execution/request` backend executor, supporting the same HTTP request model as the Requests page.
- A response can be inspected in Interactive or Classic JSON mode. Selecting a response item creates runtime context and applies the active mapping connection's rules before binding values to the next enabled request.
- When the workflow is started, selecting a response item continues to the next enabled step. Outside a running workflow, selecting a value does not automatically send the next request; the user can send each step manually.
- Stop aborts the current request using `AbortController` where supported and sets the runner to manual mode.

## Suggested use
1. Open Interactive Sessions and select or create a session.
2. Choose the collection and mapping connection.
3. Configure each API request using its method, URL, authorization, headers, query parameters, and body, or load a saved request.
4. Optionally enable cURL import on a step and import a cURL command into that step.
5. Enable only the steps required for this workflow; disabled steps are preserved.
6. Save the session so its step configuration is stored with the session.
7. Click **Start** beside the saved session or **Start workflow** in the runner.
8. Inspect the response and select the relevant result to continue to the next enabled step. Click **Stop** to stop further workflow continuation.

## Persistence and production caveats
This is currently a frontend/localStorage prototype. Sessions, step definitions, and auth settings are not yet stored as a durable backend workflow entity. A production version should persist session/workflow versions and step order in the backend database, store credentials in a server-side encrypted vault, add robust cancellation and workflow failure policies, and add integration tests for session isolation, cURL import, mappings, step skipping, and Stop behavior.

Example endpoints using `your-api-host.example` are placeholders and must be replaced with actual API URLs before execution. Never store production secrets in source control or browser localStorage.
