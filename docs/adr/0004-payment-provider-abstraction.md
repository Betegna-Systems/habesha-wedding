# ADR 0004 — Payment provider abstraction (planned for M4)

**Status:** proposed

**Decision.** A `PaymentProvider` interface in `src/modules/billing`. First implementation: one aggregator (e.g. Chapa) with server-side verify + signed, idempotent webhooks keyed on `tx_ref`. Fallback: an admin manually verifies a Telebirr reference, recorded in `payments.verified_by`. An order is never marked paid from a front-end signal.
