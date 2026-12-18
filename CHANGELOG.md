# Changelog

## 0.1.0 (unreleased)

- DataForTok node: Profile → Get and Video → Get, waiting for each job (`?wait=true`, then polling), with retries on `429`/`5xx` that reuse the same `Idempotency-Key`.
- DataForTok API credential (Bearer API key), tested with `GET /v1/account`.
- Usable as a tool in n8n's AI Agent node.
