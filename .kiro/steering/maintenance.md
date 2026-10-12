# Kiro Maintenance Instructions

The project is already implemented. Do NOT rebuild the application from scratch.

Use Kiro only for future modifications, bug fixes, refactoring, tests, migrations, security hardening or feature additions.

Before any change:
1. Read docs/MASTER_PROJECT_SPECIFICATION.md.
2. Read docs/PROGRESS.md.
3. Inspect the existing implementation.
4. Identify the smallest set of files that must change.
5. Preserve existing working behavior.
6. Do not replace the React frontend or Clean Architecture structure without explicit user approval.
7. Never expose credentials to the browser.
8. Never bypass the API for provider calls.
9. Never execute arbitrary HTML/JavaScript from API responses.
10. Update docs/PROGRESS.md after significant changes.
11. Build and test before finishing.

If a requested feature is large, split it into small commits, but implement it yourself; do not create a future implementation plan instead of code.

## Interactive session workflow maintenance
- Keep each saved session's API-step configuration isolated from other sessions. When adding a step property, update save/restore behavior and document any persistence migration.
- Reuse the existing Request Builder backend executor for interactive requests; do not implement a second HTTP transport with different semantics.
- Test both manual single-step execution and Start/Stop workflow execution.
- cURL import is optional per step. Never make cURL a prerequisite for configuring or executing a request.
- Disabled workflow steps must be skipped without deleting their request configuration or mapping rules.
- Validate that response selections reuse saved mapping rules and bind the actual selected response object into the next enabled request.
