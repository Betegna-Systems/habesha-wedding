# ADR 0002 — Database-backed cookie sessions

**Status:** accepted

**Decision.** Opaque random token in an HttpOnly cookie; SHA-256 of it stored in `sessions`. No JWTs.

**Why.** Instant revocation (logout, compromised account), nothing sensitive in the cookie, simple CSRF story with SameSite=Lax + server-action Origin checks. A future mobile app can get its own token flow.
