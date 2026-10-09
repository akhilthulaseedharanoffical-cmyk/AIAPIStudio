# Project Progress

## Current Phase

Feature foundations and integration hardening.

## Completed in this update

- Added feature implementation guide and seven detailed feature specifications.
- Added Import & Export navigation page.
- Added basic cURL-to-request parsing.
- Added basic OpenAPI/Swagger JSON first-operation import into Request Builder.
- Documented the existing six request tabs and limitations.

## In Progress

- Persist advanced request configuration through backend DTOs and database migrations.
- Implement server-side secret encryption, credential references, and variable resolution.
- Implement workflow node APIs and workflow execution.
- Implement persisted automated test runs and richer response exploration.

## Next Task

1. Build frontend and fix TypeScript errors.
2. Add tests for cURL and OpenAPI import parsers.
3. Extend backend request configuration DTO/entity with a migration.
4. Implement credential vault and server-side environment resolution before production use.

## Blocked

- Full build verification requires the .NET 10 SDK and a working package restore environment.
- OpenAPI YAML support requires a YAML parser dependency.

## Important Decisions

- AI output and imported requests remain drafts until the user reviews them.
- Scripts use a restricted assertion syntax; arbitrary JavaScript is not run in the API process.
- Browser storage is not considered secure production credential storage.
- A feature is not considered complete merely because a UI page exists.

## Tests

- Not run yet for this update; see README for build commands.

## Last Session

Added feature documentation and initial cURL/OpenAPI JSON import UI.

## Next Session Instructions

Read `docs/FEATURE_IMPLEMENTATION_GUIDE.md`, all files under `docs/features/`, and `docs/SECURITY.md`. Build frontend first, add parser tests, then implement backend persistence/security incrementally. Do not claim workflow execution or credential encryption is complete until implemented and tested.
