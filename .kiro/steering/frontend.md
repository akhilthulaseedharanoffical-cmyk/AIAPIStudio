# Frontend Modification Rules

Frontend: React + TypeScript + Vite.
Keep the UI basic and functional.
The interactive response must remain a separate window/surface and must not replace the main request builder.
Avoid unnecessary animations, dashboards and visual complexity.

## Interactive runner UX
- The runner must provide clear per-step Send request, enabled/disabled state, optional cURL import toggle, and session-level Start/Stop controls.
- Selecting a saved session must restore its own saved API steps and collection/mapping association.
- Show request status, HTTP response, mapping/binding state, and errors on the step that produced them.
- Preserve standalone navigation to Requests, Collections, Environments, Workflows, Mapping, and Import & Export.
