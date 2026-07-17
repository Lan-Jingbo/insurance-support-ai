# Insurance Support AI

An end-to-end customer support platform for a fictional Singapore health insurer. It answers common questions from a JSON knowledge base, falls back to Claude Web Search over official Singapore sources, and creates support tickets when a customer needs a person.

## What it includes

- Responsive customer chat with source labels, confidence, official citations, and safe failure states
- JSON knowledge base with the assessment's four sample entries plus Singapore-focused examples
- Claude Sonnet 5 routing: Knowledge Base -> guardrailed Web Search -> Support Ticket
- Invite-only admin console built on Netlify Identity
- Netlify Blobs ticket persistence and ticket-resolution -> KB feedback loop
- Unit tests, responsive Playwright smoke tests, Docker local frontend setup, and Netlify configuration

## Architecture

```text
Customer chat
    |
    v
POST /api/chat
    |
    +-- high-confidence JSON KB match ----------> labelled KB answer
    |
    +-- Claude structured routing
            |
            +-- KB -----------------------------> grounded answer
            +-- in-scope but unknown -----------> official-source Web Search + citations
            +-- out of scope -------------------> guardrail response
    |
    +-- still needs help -> ticket form -> Netlify Blobs
                                              |
Administrator (Netlify Identity) <-----------+
    |
    +-- resolve ticket
    +-- optionally promote resolution -> learned JSON KB entry in Blobs
```

The static JSON file is always available. Learned entries and tickets use production site-scoped stores; non-production deploys use deploy-scoped stores so preview data does not leak into production.

## Local setup

Requirements: Node.js 22+, npm, and an Anthropic API key with Web Search enabled.

```bash
npm install
cp .env.example .env
# Add ANTHROPIC_API_KEY to .env
npm run dev
```

The Netlify Vite plugin emulates Functions and Blobs while Vite is running. Open `http://localhost:5173`.

Netlify Identity does not run locally. Test `/admin` on a Netlify preview or production deploy.

## Docker

```bash
cp .env.example .env
docker compose up --build
```

This starts the customer frontend on `http://localhost:5173`. Identity still requires a deployed Netlify site. The `static-preview` Docker target produces an nginx-served SPA build, but serverless APIs remain a Netlify responsibility.

## Environment variables

| Variable | Scope | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Netlify Functions only | Claude Sonnet 5 and official-source Web Search |

Never prefix the key with `VITE_`; Vite-prefixed values are exposed to browsers.

## API surface

- `POST /api/chat` - public customer chat
- `POST /api/tickets` - public ticket creation
- `GET /api/tickets` - authenticated ticket list
- `GET/PATCH /api/tickets/:id` - authenticated ticket detail/update
- `POST /api/tickets/:id/resolve` - authenticated resolution and optional KB promotion

All write payloads are validated with Zod. Authenticated endpoints use `@netlify/identity`; no API key or admin credential is bundled into the frontend.

## Checks

```bash
npm run lint
npm run test
npm run build
npm run test:e2e
```

## Netlify deployment

1. Create or link the Netlify project to the GitHub repository.
2. Set `ANTHROPIC_API_KEY` as a secret environment variable with Functions/runtime scope.
3. Deploy once so Netlify detects the Identity integration.
4. In **Project configuration -> Identity**, change registration to **Invite only**.
5. Invite the administrator email associated with the Netlify account.
6. Confirm the invitation at `/admin`, run the end-to-end ticket flow on a deploy preview, then promote to production.

Build settings are checked into `netlify.toml`: `npm run build` publishes `dist`, Functions live in `netlify/functions`, and all SPA routes fall back to `index.html`.

## Safety and known limitations

- This is an educational demonstration, not medical advice or a coverage guarantee.
- Customers are warned not to submit NRIC numbers, payment data, or complete medical records.
- Web Search is restricted to MOH, CPF, MoneySense, MAS, HealthHub, and AIC domains. It does not interpret an individual policy.
- If Claude or Web Search is unavailable, the system does not invent an answer; it offers ticket escalation.
- Netlify Blobs is appropriate for this demonstration and light workloads. A production insurer would normally add enterprise identity, audit logs, retention controls, encryption/key governance, rate limiting, notification delivery, and a case-management system.
- The approved scope excludes a Loom or screen recording.

## Technology

React, TypeScript, Vite, Anthropic SDK, Netlify Functions, Netlify Blobs, Netlify Identity, Zod, Vitest, Playwright.
