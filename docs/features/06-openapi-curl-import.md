# Feature 6 — OpenAPI and cURL Import

## Goal

Reduce setup time by importing existing API definitions and request commands.

## First increment

- Parse cURL commands into method, URL, query parameters, headers, and body.
- Parse OpenAPI/Swagger JSON and create a request draft from an operation.
- Show the imported request in Request Builder for review.
- Never automatically execute imported requests.

## Full feature target

- OpenAPI 3.x JSON and YAML support.
- Import every operation into collections.
- Resolve server variables, path parameters, query parameters, request bodies, and security schemes.
- Export cURL and portable collection JSON.
- Preview import changes and report unsupported constructs.

## Security

Treat imported definitions as untrusted. Validate URLs and schemas, never execute embedded examples, never import secrets into logs, and apply SSRF restrictions at execution time.

## Acceptance criteria

- Common cURL commands are parsed with quoted arguments.
- Invalid commands/specifications provide actionable errors.
- Imported drafts preserve method, URL, headers, query and body where supported.
- Users review the result before saving/sending.

## Current baseline status

The frontend Import & Export page supports basic cURL parsing and the first supported operation from OpenAPI JSON. YAML, full collection import/export, advanced `$ref` resolution, security-scheme conversion, and path-parameter templating are not yet implemented.
