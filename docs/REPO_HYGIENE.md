# Repository hygiene and security review

## Scope

Review performed against the clean working clone of the public AGF repository. The OneDrive original was inspected read-only and was not modified. This document records repository-level findings, not a third-party security certification.

## Local-only artifacts

The original OneDrive tree contains generated/runtime items such as Node dependencies, Python virtual environments, pytest caches, Vite build output and a local SQLite database. These were not copied into the clean working clone. The original tree remains untouched.

A dated ZIP archive was tracked in the repository and is removed from the current working tree in the hygiene commit. Its 47 entries contained source files, a compiled frontend bundle and four product/design PDFs. The archive manifest contained no .env, database, private-key, credential or backup paths. A high-confidence token scan of its text files found no matches. The archive blob remains reachable in earlier Git history because history rewriting and force-push are prohibited; the original OneDrive project remains untouched. PDF authorship/licensing was not independently verified.

## Ignore policy

The root ignore rules cover environment files (while allowing .env.example), Node dependencies, build outputs, Python virtual environments and caches, local SQLite databases, logs, temporary files, backups and Wrangler local state.

## Secret handling

- Secret values are never printed in audit output.
- Local .env and API-key files are not copied to the clone.
- A high-confidence pattern scan covered Git patch history and text files in the tracked ZIP archive; no private-key, GitHub, NVIDIA, OpenAI, JWT, AWS or Supabase-secret patterns were found. This is not a comprehensive secret scanner and cannot certify the absence of every credential or personal datum.
- If a real credential is discovered in Git history, rotate it at its issuer. Removing a file in a new commit does not revoke or erase historical exposure.
- No history rewrite or force-push is performed.

## Beta isolation

The Cloudflare beta is built with VITE_PUBLIC_BETA=true. That mode renders a static landing page, skips auth bootstrap and makes no API requests. It must not be used as a substitute for a secured authenticated deployment.

## Remaining review gates

- Independent application security review and penetration testing.
- PostgreSQL tenant isolation, grants and backup/restore verification.
- Review of retained PDF documents for ownership and redistribution rights.
- Production observability, rate limiting, incident response and account recovery controls.

## Authentication and tenant isolation

- Browser sessions use an HttpOnly JWT cookie and a separate CSRF token; password hashing uses the recommended Argon2 implementation.
- The tenant is resolved from the authenticated user row. Finance and DRE endpoints scope reads/writes by the resolved company, and DRE cross-tenant scoping is covered by backend tests.
- This is application-level tenant scoping. PostgreSQL row-level security (RLS) is not configured for AGF tables; database-level tenant policies and least-privilege database roles are required before production use.
- The current user model links one user to one company. Multi-company membership/switching, role administration, email verification, rate limiting and account recovery remain incomplete.
- The demo account is opt-in only. When enabled in local development, DEMO_PASSWORD must be provided locally; production rejects demo mode.