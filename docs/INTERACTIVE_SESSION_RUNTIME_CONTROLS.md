# Interactive Session Runtime Controls

## Per-step execution
Each API step has a **Hit backend** button that sends the configured request through the existing .NET API execution endpoint. It uses the configured HTTP method, URL, headers, query parameters, authorization, and body after resolving dynamic tokens. The response is attached to the step so mapping and response selection can use it.

Each in-flight step has a **Stop request** button. This aborts that step's `AbortController` and clears its loading state. Workflow-level **Stop** cancels all in-flight requests and disables further automatic progression.

## Optional cURL import
cURL import is opt-in for each API step and is disabled by default. Enable the checkbox to show the cURL editor and import button. Imported method, URL, headers, query parameters, and body replace the request configuration for that step. The setting is saved as part of the step configuration. Disabling the option does not prevent normal request execution or loading a saved request.

## Kiro implementation requirements
See `.kiro/specs/interactive-session-workflow/requirements.md` and `.kiro/steering/interactive-workflows.md` for acceptance requirements. Validate with a real backend and a controllable test endpoint before production use.
