# Context Fabric — Architecture & Deployment Decisions

**Project:** Context Fabric  
**Last Updated:** 2026-12-18  
**Scope Reference:** [PROJECT_SCOPE.md](./PROJECT_SCOPE.md)

This document separates **confirmed architectural decisions** (already implemented in code) from **pending environment/cloud configuration** required before live Gemini verification and Cloud Run deployment.

---

## 1. Confirmed Decisions (Implemented & Retained)

| Decision Area | Confirmed Choice | Implementation Location | Rationale / Constraints |
| :--- | :--- | :--- | :--- |
| **Application Framework** | Next.js App Router (`16.5.3`) with JavaScript (no TypeScript) & Tailwind CSS v4 | `app/`, `components/`, `package.json` | Single deployable full-stack app; avoids multi-service complexity for the sprint MVP. |
| **Project Root** | `Context Fabric/` directory | `Context Fabric/` | Established project root matching GitHub repository `JaibhagwanJindal/Context-Fabric`. |
| **Gemini SDK** | Official Google Gen AI SDK (`@google/genai` `^3.11.1`) | `lib/gemini/contextChatService.mjs` | Server-only client; never expose `GEMINI_API_KEY` to browser code. |
| **Default Gemini Model** | `gemini-2.5-flash` (configurable via `GEMINI_MODEL`) | `lib/config/env.mjs` | Supported, cost-conscious model suitable for grounded context reasoning; avoids treating event branding as a model ID. |
| **Context Lock Boundary** | Server-side enforcement before retrieval or Gemini calls | `lib/authorization/contextLock.mjs`, `lib/context/retrievalService.mjs` | Deterministic isolation of siblings, unrelated identities, and cross-owner data; never relies on prompt-only instructions. |
| **Parent Inheritance** | Explicit opt-in (`inheritParent: true`) and blocked for `private` ancestors | `lib/authorization/contextLock.mjs` | Prevents accidental upward/sibling leakage while allowing controlled inheritance. |
| **Context Promotion** | Owner-approved workflow with destination provenance & intact source | `lib/services/promotionService.mjs` | Child context remains independently maintained; only ancestor destinations are permitted. |
| **Production Persistence** | Google Cloud Firestore (via Firebase Admin SDK) | `lib/storage/repository.mjs`, `firestore.rules` | Direct client reads/writes to sensitive collections are denied by `firestore.rules`; all mutations route through server APIs. |
| **Production Authentication** | Firebase Authentication (Client SDK) + Firebase Admin ID token verification | `lib/firebase/client.mjs`, `lib/firebase/admin.mjs`, `lib/auth/requestAuth.mjs` | Verifies owner UID server-side on every protected API route. |
| **Local Demo Mode** | Explicitly labelled `FileDemoRepository` (`.demo-data/store.json`) + HMAC-signed `cf_demo_session` cookie | `lib/storage/repository.mjs`, `lib/auth/requestAuth.mjs` | Enables local development/testing without GCP credentials using identical Context Lock rules; **must not** be used as persistent production storage on Cloud Run. |
| **Deployment Target** | Google Cloud Run (`output: 'standalone'` Docker container on `PORT=8080`) | `Dockerfile`, `app/api/health/route.js` | Single container deployment with request-based billing and `min-instances=0` to stay within the USD 5/month target. |
| **Production Secrets** | Google Cloud Secret Manager | `README.md`, `.env.example` | `GEMINI_API_KEY` injected at runtime via Cloud Run `--set-secrets`; never committed to git. |
| **Agent / Orchestration Scope** | Direct `@google/genai` integration only | `lib/gemini/contextChatService.mjs` | No Google ADK, multi-agent framework, or vector DB introduced unless a proven MVP blocker requires it. |
| **Feature Scope Guardrail** | Strict MVP freeze | `PROJECT_SCOPE.md` | No new product features, UI redesigns, or non-blocking refactors prior to Cloud Run deployment. |

---

## 2. Pending Configuration & Verification (Not Yet Provisioned)

| Item | Current Status | Required Action |
| :--- | :--- | :--- |
| **Local Gemini API Key** | **Pending** — `GEMINI_API_KEY` not set in `.env.local` or OS env | Owner adds personal `GEMINI_API_KEY` to local `.env.local` (untracked) and verifies live `/chat` responses. |
| **Google Cloud CLI (`gcloud`)** | **Pending** — `gcloud` not installed in local shell | Install and authenticate `gcloud` for the owner's personal/billing-enabled GCP project. |
| **GCP Billing & Budget Alerts** | **Pending** — not yet verified | Confirm billing status, free-tier eligibility, and configure budget alerts at 50%, 90%, and 100% against the USD 5/month target. |
| **Firestore & Firebase Auth** | **Pending** — `FIREBASE_PROJECT_ID` and `NEXT_PUBLIC_FIREBASE_*` unset | Provision Native Firestore, deploy `firestore.rules`, enable Firebase Auth providers, and configure authorized domains. |
| **Runtime Service Account & Secret Manager** | **Pending** — not yet created | Create least-privilege `context-fabric-runner` service account and store `GEMINI_API_KEY` in Secret Manager. |
| **Cloud Run Public Deployment** | **Pending** — not yet deployed | Deploy container via `gcloud run deploy`, verify `/api/health`, Firebase Auth, Firestore persistence, and the 9-step live demonstration. |
