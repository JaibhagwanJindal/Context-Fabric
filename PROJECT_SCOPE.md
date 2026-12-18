# Context Fabric — MVP Scope & Execution Contract

**Project:** Context Fabric  
**Sprint:** Gemini 4 Idea Sprint — 18 December 2026  
**Status:** MVP implementation complete; live Gemini and Cloud Run deployment pending.  
**Primary objective:** Deliver a working, publicly accessible MVP on Google Cloud Run.

---

## 1. Product Definition

Context Fabric is human-owned hierarchical context infrastructure for AI agents.

It gives one owner a central context structure with multiple independently maintained identities and projects. Each context has explicit access boundaries. AI sessions may retrieve only authorized context. Selected knowledge can be promoted to an authorized parent through owner approval.

**Core proposition:**

> One human-owned context core. Multiple independently maintained contexts. Controlled inheritance. Strict isolation. Selective knowledge promotion.

---

## 2. The Problem

AI memory is often treated as a shared or flat information store. A person working across clients, businesses, projects, and personal domains needs stronger boundaries.

Information belonging to Client A must not become available to Client B. Personal information must not leak into business contexts. A model prompt asking an AI to respect boundaries is not an adequate security control.

Context Fabric enforces these boundaries in server-side authorization and retrieval logic before context is supplied to Gemini.

---

## 3. Target MVP User

One authenticated owner managing multiple independent contexts.

The sprint prototype demonstrates the model using seeded example contexts. It is not a multi-tenant commercial SaaS launch.

---

## 4. MVP Features — Required

### A. Owner Access
- Firebase Authentication in production.
- Explicitly labelled local Demo Mode for development and demonstration.
- Owner identity must be verified server-side.
- Data must remain scoped to the authenticated owner.

### B. Context Directory
- Display a hierarchical context tree.
- Create and edit contexts.
- Create and edit context entries.
- Support privacy settings and explicit parent-inheritance settings.
- Seed representative example data.

### C. Context Lock — Critical
- Bind every AI session to one authorized context.
- Enforce authorization before retrieving context entries.
- Deny sibling-context access.
- Deny unrelated identity access.
- Deny cross-owner access.
- Record denied access attempts.
- Never pass unauthorized context to Gemini.
- Never rely on a system prompt as the security boundary.

### D. Explicit Parent Inheritance
- Inheritance is disabled unless explicitly enabled.
- Only permitted ancestors may be inherited.
- Private ancestors must not be inherited.
- Sibling contexts must never be inherited.

### E. Gemini Context Chat
- Use the official `@google/genai` SDK.
- Keep `GEMINI_API_KEY` server-side.
- Use configurable `GEMINI_MODEL`.
- Default to `gemini-2.5-flash` unless availability or cost verification requires a change.
- Show the context sources used in each response.
- Handle missing keys, rate limits, upstream errors, and timeouts gracefully.

### F. Owner-Approved Promotion
- Create a promotion proposal from a child context.
- Validate the destination server-side.
- Require owner approval.
- Record provenance.
- Preserve the original source entry.

### G. Audit and Diagnostics
- Record important context, session, authorization, and promotion events.
- Provide a usable audit screen.
- Provide a health endpoint (`/api/health`).
- Do not log API keys, credentials, or unnecessary confidential context.

---

## 5. Explicitly Out of Scope

Do not implement these during the sprint MVP:

- Multi-user organization management.
- Billing, subscriptions, payments, or usage metering.
- Public registration or onboarding flows.
- Team collaboration, invitations, and role management.
- Third-party agent integrations or a provider marketplace.
- Multi-agent orchestration or autonomous agents.
- Google ADK adoption unless a proven current requirement makes it necessary.
- Advanced vector databases or a separate managed search platform.
- Complex RAG pipelines.
- File uploads, document ingestion, OCR, and media processing.
- Browser extensions, desktop apps, or mobile apps.
- External integrations, Slack, email, or messaging.
- Advanced analytics dashboards.
- Automated context promotion.
- Automatic cross-identity knowledge sharing.
- New UI sections or visual redesigns.
- Features that do not directly prove the core Context Lock promise.

These may belong to a future product roadmap. They are not sprint deliverables.

---

## 6. Existing Implementation — Preserve It

The current implementation already includes:

- Next.js App Router application.
- Seven dashboard screens.
- Server-side API routes.
- Demo authentication.
- Firestore repository implementation.
- Context authorization and retrieval services.
- Gemini integration through `@google/genai`.
- Context promotion and audit services.
- Dockerfile and Cloud Run-oriented configuration.
- Firestore security rules.
- Seed data and automated tests.

Do not recreate, replace, or restructure these systems without identifying a real blocker.  
Do not change the project root or move the application into another folder.  
Do not introduce a new framework or rewrite the architecture.

---

## 7. Required MVP Demonstration

The final demonstration must prove:

1. Sign in as an owner.
2. Open the seeded context hierarchy.
3. Start a Gemini session bound to Client A.
4. Ask about information available in Client A.
5. Ask for confidential Client B information and demonstrate denial.
6. Show the corresponding security audit event.
7. Enable explicitly permitted parent inheritance and demonstrate an inherited answer.
8. Propose and approve a promotion.
9. Verify destination provenance and preservation of the source entry.

The same authorization rules must apply in production and local Demo Mode.

---

## 8. Technology and Deployment

Keep the existing stack:

- Next.js App Router and JavaScript.
- Tailwind CSS.
- Node.js server-side API routes.
- Official Google Gen AI SDK (`@google/genai`).
- Firebase Authentication.
- Google Cloud Firestore.
- Google Cloud Run.
- Secret Manager.
- Cloud Logging.

Use a dedicated least-privilege runtime service account.  
Use Firestore for persistent production data.  
Do not deploy a Cloud Run service that depends on local Demo Mode file persistence.

---

## 9. Cost and Security Constraints

- Target a maximum of USD 5/month for ongoing infrastructure.
- Treat this as a hard budget target, not a guaranteed cost.
- Verify billing, quotas, free-tier eligibility, and expected usage before provisioning.
- Configure budget alerts at 50%, 90%, and 100%.
- Use Cloud Run request-based billing and minimum instances of zero.
- Do not provision expensive always-on services.
- Keep secrets in Secret Manager in production.
- Never commit `.env.local`, keys, service-account JSON, or credentials.
- Never expose Gemini credentials to browser code.
- Do not log confidential context unnecessarily.
- Do not make irreversible or external actions without owner approval.

---

## 10. Completion Criteria

The sprint MVP is complete only when:

- Automated tests pass.
- Production build passes.
- Critical Context Lock scenarios are verified.
- Live Gemini requests succeed using the real configured API key.
- Firebase Authentication and Firestore work in the deployed environment.
- Cloud Run deployment succeeds.
- The public Cloud Run URL is accessible.
- `/api/health` returns a healthy response.
- The complete demonstration flow works on the deployed version.
- Source code is saved in the owner's GitHub repository.
- README and architecture documentation describe the actual deployed system.

---

## 11. Execution Order — No Scope Expansion

### Priority 1 — Credentials and local live Gemini
- Configure the owner's Gemini API key locally.
- Verify one successful real Gemini request.
- Verify the five critical isolation and inheritance behaviours.

### Priority 2 — Google Cloud readiness
- Verify the project ID and billing status.
- Install and authenticate the Google Cloud CLI.
- Configure the minimum required APIs, Firebase, Firestore, service account, and Secret Manager.

### Priority 3 — Production configuration
- Verify Firestore and Firebase Authentication.
- Verify production environment variables and secret access.
- Confirm Cloud Run container configuration.

### Priority 4 — Deployment
- Build and deploy the existing application to Cloud Run.
- Verify public URL, health endpoint, authentication, data persistence, and Gemini.

### Priority 5 — Final demonstration
- Run the required demonstration flow.
- Fix only release-blocking defects.
- Save source and documentation to GitHub.

---

## 12. Scope Change Rule

Before adding any feature, ask:

1. Is it necessary to prove the core Context Fabric proposition?
2. Is it necessary for security, reliability, or deployment?
3. Is there a simpler way to achieve the same result?

If the answer to all three is no, do not build it during this sprint.

> **The sprint objective is not to build the complete future vision of Context Fabric. It is to deliver a small, real, secure, deployable proof of its central promise.**
