# Design — Interactive Session Workflow

## Session model
An Interactive Session owns: `id`, `name`, `collectionId`, `mappingConnectionId`, ordered `apiSteps`, layout, and description. Each API step owns: stable `id`, `apiName`, `request`, `enabled`, `curlEnabled`, response body/status, and error/loading state. Runtime state is separate from the saved request definition and is cleared on a new run/reset.

## Execution lifecycle
1. Resolve the selected session and restore its saved step list and mapping connection.
2. Start at the first enabled step, or allow manual execution of any step.
3. Resolve dynamic tokens using the current session context.
4. Validate URL, headers/query JSON, body, and required mapping values.
5. Send the request through the same backend executor as the Requests page.
6. Save response/status/error into the matching step and expose parsed response data to the session context.
7. On user selection, apply saved mapping rules, bind the mapped values into the next enabled step's request, and execute that step if the workflow is running/selection continuation is enabled.
8. Stop aborts the active request where possible and blocks additional automatic transitions. Manual step execution is still allowed after stopping.

## cURL import
The cURL editor is optional and toggled per step. Parsing writes only to the selected step. Imported auth-like headers should be reviewed; secrets must not be written to logs. cURL import does not define workflow order or automatically activate other steps.

## Persistence and security
The prototype saves local configurations in localStorage. The production architecture must move session/workflow records to backend persistence and use encrypted server-side credentials. Never store production secrets in source control or log them. Use request cancellation tokens and backend SSRF protections for outbound requests.

## Error policy
Request/validation failures are shown on the step. The workflow must not report completion after a failed required step. Optional-step continue-on-failure behavior should be explicit configuration, not inferred from step names.
