# ADR 0005 — Couple photos upload through the app, not presigned

**Status:** accepted (29 Nov 2026). Supersedes the "presigned uploads + worker" note in the plan for this case.

**Context.** A wedding has one couple photo, at most 10 MB, uploaded rarely. Presigned direct-to-bucket uploads plus a background worker add a bucket CORS setup, an upload-finalise step, and a job queue before there is any need for them.

**Decision.** The browser posts the file to `/api/v1/weddings/{id}/photo`; the app validates and processes it with sharp in the request and stores only processed variants. Nginx allows 11 MB on that one route.

**Revisit when** guests upload photos in bulk (M3+ gallery): that is when presigned uploads and the worker pay for themselves.
