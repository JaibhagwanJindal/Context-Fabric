# Context Fabric — Final Product Strategy & Architecture

**Document Type:** Master Product Strategy & Platform Architecture Reference  
**Date:** December 2026  
**Status:** Locked Strategic Direction (Post-MVP Roadmap separated from Sprint MVP in [PROJECT_SCOPE.md](./PROJECT_SCOPE.md))  

> **Scope Boundary Notice:** This document defines the long-term **Context Fabric** platform architecture and roadmap. The current sprint deliverables remain strictly governed by [PROJECT_SCOPE.md](./PROJECT_SCOPE.md) and [DECISIONS.md](./DECISIONS.md). Proposed `/v1/*` API endpoints and SDK interfaces described below are future platform contracts, not implemented sprint MVP endpoints.

---

## 1. Product Definition

**CONTEXT FABRIC — INTELLIGENCE NEEDS CONTEXT.**  
*Human-owned context infrastructure for the AI ecosystem.*

Context Fabric is a context infrastructure platform that enables individuals and organisations to establish, manage, and govern their own structured context environments, making authorised knowledge accessible to compatible AI models, agents, and applications through secure APIs and SDKs.

| Concept | Meaning |
| :--- | :--- |
| **Context infrastructure** | The foundational layer for structured context and knowledge. |
| **Human-owned** | Individuals and organisations control their context and permissions. |
| **Hierarchical** | Context is organised by identity, workspace, project, client, and domain. |
| **Governed** | Access, inheritance, sharing, and promotion follow explicit policies. |
| **Interoperable** | Context can be accessed by compatible models and applications through APIs and SDKs. |

### What Context Fabric Is — and Isn't

| Context Fabric **Is** | Context Fabric **Is Not** |
| :--- | :--- |
| Context infrastructure | Another chatbot |
| A context ownership and governance layer | Another foundation AI model |
| An API-first platform | Just a vector database or RAG implementation |
| An interoperability layer for AI applications | A replacement for Gemini, ChatGPT, or Claude |
| A foundation for context-aware agents | An autonomous agent platform or cloud storage product |

---

## 2. The Problem & Opportunity

### Context Fragmentation
An individual using multiple AI applications—or an organisation using dozens of AI-enabled tools—faces fragmented memory, duplicated instructions, scattered documents, and inconsistent access controls.

For organisations, the risk is heightened:
- Employees use different AI applications across departments.
- Departments and client engagements carry distinct confidentiality boundaries.
- AI agents need scoped access to approved knowledge without leaking across clients or personal domains.
- Organisations require server-enforced control over what context reaches external models.

### Opportunity
Rather than every AI application maintaining isolated, ungoverned memory buckets, compatible applications request authorised context from a shared, human-owned infrastructure layer.

---

## 3. Two Ownership Models From the Foundation

Context Fabric's domain architecture is designed around shared infrastructure with strict ownership separation:

1. **Individual-Owned Context Environments (`Individual Workspace`)**
   - Owner-controlled root (`Personal Core`, `Business`, `Research`, `Projects`, `Knowledge`).
   - The individual controls which applications and sessions can access which contexts.
2. **Organisation-Owned Context Environments (`Organisation Workspace`)**
   - Governed access (`Organisation Core`, `Engineering`, `Operations`, `Sales`, `Client Projects`).
   - Organisation administrators, workspace owners, and authorised members receive scoped permissions.
   - An organisation never automatically owns an employee's private context, and an employee never automatically gains access to confidential organisation data.
3. **Connected Ownership**
   - A person belonging to an organisation can connect personal and organisation-owned contexts only through explicit permissions—never implicitly because they share a login.

*Note: Multi-tenant organisation management and memberships are deferred to Phase 4; the current sprint MVP demonstrates the single-owner hierarchy (`core/`, `personal/`, `trivora/`, `client-a/`, `client-b/`, `raimo/`, `freetools/`, `research/`).*

---

## 4. Six-Layer Platform Architecture

```mermaid
flowchart TB
    Exp["1. Experience Layer — Context Fabric Console (Individual · Organisation · Developer)"]
    Conn["2. Connectivity Layer — API Gateway & SDK (REST API · JS/TS SDK · Agent Integrations)"]
    Gov["3. Governance Layer — Context Control Engine (Identity · Context Lock · Permissions · Inheritance · Policy · Audit)"]
    Intel["4. Intelligence Layer — Context Intelligence Engine (Retrieval · Ranking · Summarisation · Classification · Lifecycle)"]
    Data["5. Data Layer — Context Repository (Hierarchies · Entries · Documents · Metadata · Versions · Provenance)"]
    Eco["6. AI Ecosystem — Compatible Models, Agents & Applications (Gemini · OpenAI · Claude · Open-Source)"]

    Exp --> Conn --> Gov --> Intel --> Data
    Gov <--> Eco
    Intel --> Eco
```

| Layer | Responsibility |
| :--- | :--- |
| **Experience** | Human-facing console and developer portal |
| **Connectivity** | API, SDK, and external integrations |
| **Governance** | Identity, permissions, isolation, and policy enforcement |
| **Intelligence** | Retrieval, organisation, ranking, and context lifecycle |
| **Data** | Persistent context storage, metadata, and provenance |
| **AI Ecosystem** | External models, agents, and applications |

**Core Architectural Rule:** Start as a modular monolith and split services only when justified. The **Governance layer** sits in front of every external request: **Authorisation happens first -> Retrieval happens second -> Model invocation happens only after that.**

---

## 5. API-First & SDK Strategy (Post-MVP Expansion)

The web console manages and visualises the infrastructure; the primary ecosystem interface is the authenticated Context API and developer SDKs.

### Proposed Future API Resource Surface (Not Current MVP Endpoints)
- `/v1/workspaces` — Individual and organisation environments
- `/v1/contexts` — Context hierarchy management
- `/v1/entries` — Knowledge entries
- `/v1/sessions` — Context-bound interaction sessions
- `/v1/retrieve` — Authorised context retrieval (primary developer operation)
- `/v1/permissions` — Access configuration and revocation
- `/v1/promotions` — Owner-approved knowledge transfer
- `/v1/audit` — Access and security event stream

### SDK & Integration Priorities
1. **REST API** (OpenAPI contract, scoped tokens / API keys)
2. **JavaScript / TypeScript SDK** (first developer experience matching the Node.js / Next.js foundation)
3. **Python SDK** (AI/ML ecosystem)
4. **Agent framework adapters**
5. **Additional model providers**

Illustrative future SDK concept (not an existing package):
```js
import { ContextFabric } from "@context-fabric/sdk";
const cf = new ContextFabric({ apiKey: process.env.CONTEXT_FABRIC_API_KEY });
const result = await cf.context.retrieve({
  sessionId: "session_123",
  query: "What is the approved project policy?",
});
```

---

## 6. Model-Independent AI Strategy

Context Fabric separates internal intelligence from model vendor lock-in through a **Provider Adapter Layer**:
- **Context Intelligence:** extraction, classification, summarisation, deduplication, update detection, promotion suggestions.
- **Context Retrieval:** keyword/metadata filtering, permission-aware ranking, source attribution, relevance evaluation.
- **Model Interoperability:** Gemini Flash-class initially (`gemini-2.5-flash` via `@google/genai`), with future adapters for stronger Gemini models, OpenAI, Anthropic Claude, and open-source models.

The model adapter is strictly an integration component and **must never become the authorisation engine**. The system must remain secure even if every AI model is unavailable.

---

## 7. Security & Ownership Principles

- **Default Deny:** Every request is checked against authenticated principal, workspace ownership, membership/role (when organisational), context-specific permissions, parent inheritance policy, session scope, and requested operation.
- **Core Controls:** Context Lock, Tenant Isolation, Identity Isolation, Explicit Permission Inheritance, Provenance, Audit Trail, Immediate Permission Revocation, Data Export, and Controlled Deletion.

---

## 8. Technology Evolution

- **Current Foundation:** Next.js App Router, JavaScript, Tailwind CSS, Node.js modular services, Google Cloud Firestore, Firebase Authentication, `@google/genai` (`gemini-2.5-flash`), Google Cloud Run, Secret Manager, Cloud Logging, GitHub.
- **Future Relational Evaluation:** Evaluate PostgreSQL before multi-tenant organisational relationships (memberships, resource permissions, sharing policies, versions, API clients) become costly to migrate from Firestore.

---

## 9. Brand Positioning

- **Name:** Context Fabric
- **Primary Tagline:** *Intelligence Needs Context.*
- **Product Explanation:** Human-owned context infrastructure for AI.
- **Developer Message:** Give your AI applications authorised context.
- **Individual Message:** Your context. Your control.
- **Organisation Message:** Connected intelligence. Controlled context.
- **Visual Language:** Calm, precise, developer-first infrastructure aesthetic (connected nodes, structured networks, layered systems).

---

## 10. Product Roadmap & Release Boundaries

| Phase | Focus | Status |
| :--- | :--- | :--- |
| **Phase 1 — Foundation MVP** | Single-owner 8-context hierarchy, Context Lock, explicit inheritance, `@google/genai`, owner-approved promotion, Firestore + Cloud Run | **Current Sprint Target** |
| **Phase 2 — Context Fabric API** | Formalised `/v1/*` REST API, OpenAPI spec, scoped API keys, revocation | Deferred |
| **Phase 3 — Developer SDK** | JavaScript / TypeScript SDK, docs, examples | Deferred |
| **Phase 4 — Individual + Organisation Platform** | Multi-tenant workspaces, memberships, RBAC, org governance | Deferred |
| **Phase 5 — AI Interoperability** | Multi-provider model adapters & agent adapters | Deferred |
| **Phase 6 — Context Intelligence** | Automated extraction, deduplication, versioning, assisted governance | Deferred |

---

## 11. Permanent Product Principles

1. **Ownership first:** Every context has an explicit owner.
2. **Isolation by default:** No implicit access across contexts or tenants.
3. **Permission before retrieval:** Never retrieve unauthorised information.
4. **Model independence:** Context Fabric must not depend on a single AI provider.
5. **Human control:** Important context changes and promotions remain governed by owners.
6. **Portability:** Owners can export and use their context with compatible systems.
7. **Interoperability:** Build APIs and SDKs rather than forcing every AI interaction through one UI.
