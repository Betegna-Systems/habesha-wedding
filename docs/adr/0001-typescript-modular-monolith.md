# ADR 0001 — TypeScript modular monolith

**Status:** accepted (29 Nov 2026)

**Context.** The PRD proposed Next.js + Spring Boot. The team is small and the first goal is validating that couples pay.

**Decision.** One Next.js codebase for pages and server logic, with domain modules in `src/modules`. A worker entrypoint from the same codebase handles background jobs from M2.

**Consequences.** One language, one build, shared Zod types. Module boundaries must be kept by convention (services own access checks; UI never touches the DB). A module can move to its own service later if load or team size demands it.
