# Converza Solutions

Public-facing website for **Converza Solutions** (*Automate. Simplify. Grow.*), an automation and custom software agency.

This repository is structured in two phases:
- `frontend/`: Public-facing React + TypeScript + Vite + React Router web application (Part A).
- `backend/`: Integration handoff documentation for the inquiry submission API (Part B).

## Quick Start

Install frontend dependencies and start the development server from the repository root:

```bash
npm --prefix frontend install
npm run dev
```

Or run directly inside `frontend/`:

```bash
cd frontend
npm install
npm run dev
```

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run build
```

## Routes

- `/` — Agency homepage
- `/services` — Full 7-service catalogue
- `/services/:slug` — Individual service detail pages
- `*` — Helpful 404 Not Found page
