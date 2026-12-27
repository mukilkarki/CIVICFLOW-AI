# CIVICFLOW AI

**Report. Understand. Prioritize. Act.**  
Team: **HYPER HACKERS** · HackSprint 3.0 · 2027

CIVICFLOW AI is a full-stack civic intelligence platform that transforms scattered citizen infrastructure reports into structured, prioritized, and actionable municipal workflows using seven specialized server-side Gemini AI agents, Firebase Authentication, Cloud Firestore, interactive Leaflet/OpenStreetMap mapping, and human-in-the-loop authority controls.

## Core Workflow
`Citizen Report` → `AI Analysis` → `Duplicate Detection` → `Geo Intelligence` → `Priority Scoring` → `Department Recommendation` → `Human Review` → `Work Order` → `Resolution` → `Citizen Feedback`

## Architecture
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts, Leaflet (OpenStreetMap / CARTO Dark tiles).
- **Backend (`server.ts`)**: Express server with Vite dev middleware, Zod payload validation, rate limiting, and server-side `@google/genai` Interactions API orchestration (`gemini-helium`).
- **Agents (`server/agents/`)**:
  1. Vision Agent
  2. Classification Agent
  3. Duplicate Detection Agent
  4. Geo Intelligence Agent
  5. Priority Intelligence Agent
  6. Action Planner Agent
  7. Civic Intelligence Agent
- **Database & Security**: Cloud Firestore (`firebase-blueprint.json`, `firestore.rules`, `firestore.indexes.json`) with strict role checks, owner-scoped reads, isolated optional contact PII subcollections, server timestamps, and append-only audit logs.

## Local Setup
1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (required for live AI analysis; reports are still persisted and queued for manual human review if unconfigured).
2. Firebase configuration loads from `firebase-applet-config.json` (or `VITE_FIREBASE_*` overrides).
3. Run `npm install` and `npm run dev` to launch the full-stack app on port 3000.

## Verification & Testing Checklist
- **Citizen Flow**: Sign in with Google (or launch Demo Citizen), submit a report with photo & GPS/map pin, confirm unique Complaint ID persistence and tracking timeline.
- **Multi-Agent AI Flow**: Verify structured JSON outputs across all agents; confirm fallback routing to manual review if `GEMINI_API_KEY` is absent.
- **Duplicate Detection**: Submit two similar reports near the same coordinates; verify original reports remain preserved and a pending duplicate group appears for authority review.
- **Authority Flow**: Approve/reject duplicates, adjust priority/status/department, issue work orders, inspect immutable audit logs, and export CSV reports.
- **Responsive Design**: Verify navigation, forms, charts, and maps across mobile, tablet, laptop, and desktop viewports.

## Security Review Note
Review and harden `firestore.rules` and role provisioning collections (`/admins`, `/authorities`) before broad public rollout. Only Google Sign-In is pre-provisioned; enable Email/Password inside the Firebase Console if needed.
