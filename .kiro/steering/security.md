# Security Modification Rules

Any modification involving network requests must preserve SSRF protections.
Any credential modification must keep secrets server-side and encrypted at rest.
Any interactive UI modification must remain schema/data driven and must not execute response JavaScript.
Any AI modification must use explicit, constrained tools and user approval for execution.
