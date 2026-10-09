# Security

Implemented baseline:
- HTTP/HTTPS validation
- private/loopback address blocking
- response size limit
- timeout
- no provider credentials in frontend
- JWT foundation
- password hashing

Production hardening still required:
- DNS rebinding defense at connection time
- redirect revalidation
- encrypted credential vault
- secret rotation
- rate limiting
- per-tenant authorization
- CSP/security headers
- audit policy

## Additional feature security gates

- Do not treat browser `localStorage` or `sessionStorage` as a production credential vault. The current request configuration UI uses browser storage for development convenience.
- Before production use, implement server-side encryption/key management for credentials and make request definitions reference credential IDs rather than raw secrets.
- Apply SSRF protections to all outbound HTTP requests, including redirect destinations, private/loopback/link-local IPs, cloud metadata endpoints, DNS rebinding, and scheme restrictions.
- Imported cURL/OpenAPI documents are untrusted. Never execute imported requests automatically and never execute examples or scripts embedded in imported definitions.
- AI-generated request/workflow definitions are untrusted drafts and require validation plus user approval before execution.
- Any future script engine must be isolated, resource-limited, and deny ambient filesystem/shell/network access unless an explicitly scoped capability is granted.
