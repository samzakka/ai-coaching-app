# Coach OS

Coach OS is a runnable no-dependency prototype for a fitness-first coaching SaaS. It includes:

- A coach dashboard for lead scoring, sales prep, queue management, retention signals, content ideas, renewals, and workout assignment
- A mobile-first client portal for workouts, workout logs, check-ins, resources, and message history
- A suggestion-first AI layer where every important action is designed to stay coach-approved
- Seeded demo data plus the requested service boundaries for ingest, AI, messaging, workouts, check-ins, renewals, and summaries

## Run

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) for the coach dashboard.

## Test

```bash
npm test
```

## Project shape

- `src/server.js`: HTTP server and route wiring
- `src/lib/store.js`: seeded multi-tenant in-memory data store and domain workflows
- `src/lib/ai.js`: lead scoring, sales brief, content coach, client health, training copilot, and summary heuristics
- `src/routes/pages.js`: coach and client HTML views
- `public/`: styling, form behavior, PWA manifest, and icons
- `tests/app.test.js`: behavior tests for the main flows

## Notes

- Data is in-memory for this first implementation, so changes reset on restart.
- The architecture is intentionally modular so native integrations, nutrition, community, payments, and deeper programming logic can be layered in later.
