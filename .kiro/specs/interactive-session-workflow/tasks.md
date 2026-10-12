# Implementation Tasks — Interactive Session Workflow

- [x] Add per-step enabled flag and optional cURL-import toggle to the frontend model.
- [x] Add Start and Stop controls to the interactive runner and saved-session list.
- [x] Save request step definitions with the selected session in local browser storage.
- [x] Restore session steps when selecting a saved session.
- [x] Use the shared backend request executor for each step.
- [x] Skip disabled steps when advancing after a response selection.
- [x] Keep cURL import optional and scoped to the active step.
- [ ] Move session, step, workflow, and mapping persistence to backend database entities/API endpoints.
- [ ] Implement robust abort/cancellation and stop-state guards for every async transition.
- [ ] Add per-step required/optional and continue/stop-on-failure policy.
- [ ] Add condition-based branching and explicit configured step ordering UI.
- [ ] Add server-side encrypted credential vault; remove secrets from localStorage.
- [ ] Add integration tests for GET/POST, cURL parsing, token binding, mapping reuse, step skipping, Start/Stop, and separate-session isolation.
- [ ] Run full TypeScript typecheck, production frontend build, .NET build, and API integration tests.
