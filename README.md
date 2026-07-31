
# Creative Council AI
<img width="1920" height="600" alt="Untitled design (2)" src="https://github.com/user-attachments/assets/89be116b-8531-42d5-a72a-02835d2a81ee" />

### Your Virtual AI Production Meeting

**IBM SkillsBuild AI Builders Challenge — Reimagine Creative Industries with AI**

> **The AI never writes your story. It argues about it, so you don't have to argue with yourself alone.**

Creative Council AI turns a solo screenwriting session into a virtual production room.

Submit a screenplay and five AI specialists — **Director, Writer, Producer, Cinematographer, and Composer** — review it from their own professional perspectives.

They challenge each other, identify production trade-offs, and provide multiple options instead of forcing a single "correct" answer.

The creator remains in control.

When the screenplay changes, **Story Memory** preserves the established fictional world and **Continuity Guardian** checks new drafts against previously established facts, helping catch contradictions before they become expensive problems.

---

## Live Demo

**Live Application:** https://creative-council-ai.vercel.app/

**Demo Video:** https://youtu.be/cbpM7cTZsWA?si=7SBzxfQloIbTeCcB


The production application is deployed on Vercel and uses IBM watsonx.ai / Granite through a server-side API layer.

### Try the complete workflow

1. Open the live application.
2. Submit a screenplay.
3. Optionally provide a Creative Brief with genre, audience, tone, and goals.
4. Run the Creative Council.
5. Review the Director, Writer, Producer, Cinematographer, and Composer perspectives.
6. Review their disagreements and production trade-offs.
7. Save a revised draft.
8. Compare the new version against the previous draft.
9. Review **Story Memory** for established characters, locations, objects, relationships, and story facts.
10. Use **Continuity Guardian** to detect potential discrepancies.
11. Mark intentional changes so they are not repeatedly flagged.

---

# The Problem

Screenplay development is naturally collaborative.

A real production room brings together different perspectives:

- A **Director** thinks about storytelling and execution.
- A **Writer** protects character, dialogue, and narrative intent.
- A **Producer** considers feasibility, resources, and production risk.
- A **Cinematographer** thinks visually about framing, lighting, and camera language.
- A **Composer** considers emotion, rhythm, silence, and musical identity.

Solo creators, students, and independent filmmakers often don't have access to that room.

Most AI writing tools solve this by giving one generic response or directly rewriting the creator's work.

That creates another problem:

> **The AI becomes the writer instead of helping the writer think.**

Creative Council AI addresses this by creating a virtual multidisciplinary production room while keeping the human creator as the final creative authority.

---

# The Solution

Creative Council AI recreates the collaborative review process without removing the human creator from the creative loop.

The system is built around three core ideas.

## 1. Multiple perspectives, not one AI opinion

Five specialized AI roles examine the same screenplay from different priorities.

The council is designed to disagree.

Instead of:

> "Here is the best way to fix your scene."

it produces different perspectives such as:

> "The Director prioritizes the emotional beat, while the Producer is concerned about production complexity and the Cinematographer sees a stronger visual approach."

The creator decides which trade-off is worth making.

---

## 2. Story Memory

**Story Memory** maintains an editable representation of the fictional world established by the writer.

It tracks things such as:

- Characters
- Ages
- Relationships
- Locations
- Important objects
- Story facts
- Timeline information

The creator remains the authority.

Facts can be edited or removed when the story changes intentionally.

---

## 3. Continuity 

When a later draft conflicts with something previously established, **Continuity ** identifies the potential discrepancy.

For example:

```text
Draft 1:
ARJUN: I'm 28.

Draft 2:
ARJUN: I'm 35.

Instead of declaring:

> ❌ ERROR



the system reports:

> ⚠️ POTENTIAL DISCREPANCY



because the writer may have intentionally changed the character.

The creator can then mark the change as Intentional.

This keeps continuity assistance from becoming another source of creative control.


```
## AI Architecture

Creative Council AI uses a deterministic-first, human-in-the-loop architecture.

If a property can be reliably calculated using code, it is calculated using code.

Semantic reasoning is delegated to IBM Granite only when actual language understanding is required.

```text
┌──────────────────────────────────────┐
│             Browser                  │
│          React + Vite                │
│                                      │
│  Creative Council                    │
│  Story Memory                        │
│  Continuity Guardian                 │
│  Draft History                       │
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│       Vercel Serverless API          │
│                                      │
│  Input validation                    │
│  Security controls                   │
│  Prompt-injection defenses           │
│  API credential protection           │
│  Response validation                 │
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│          IBM watsonx.ai              │
│                                      │
│             Granite                  │
│                                      │
│  Council reasoning                   │
│  Story Memory extraction             │
│  Semantic continuity analysis        │
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│       Validated AI Response          │
│                                      │
│  Director                            │
│  Writer                              │
│  Producer                            │
│  Cinematographer                     │
│  Composer                            │
└──────────────────────────────────────┘


```

## IBM Technology Integration

IBM watsonx.ai / Granite

IBM watsonx.ai / Granite is the production AI reasoning layer.

Granite powers:

Five-expert Creative Council analysis

Story Memory extraction

Semantic Continuity Guardian analysis


The production integration is implemented in:

api/analyze-script-watsonx.js

The browser does not receive IBM credentials.

The frontend communicates with the server-side API, which communicates with watsonx.ai and validates and normalizes the resulting response before returning it to the client.


---

## How IBM Bob Was Used

IBM Bob was used as an AI development assistant during the development and production-readiness review of Creative Council AI.

### Codebase & Architecture Review

Bob inspected the project structure and relevant source files, including:

- React/Vite frontend
- IBM watsonx.ai / Granite backend
- Story Memory and Continuity Guardian
- Tests and deployment configuration
- Environment-variable handling

### Production Readiness & Security

Bob performed a read-only review covering:

- Vercel deployment compatibility
- IBM watsonx.ai / Granite integration
- API-key and environment-variable security
- Backend/serverless architecture
- Story Memory and Continuity Guardian
- Build and deployment configuration
- User/project data isolation

Bob confirmed that the application had **zero critical blockers** for deployment and identified minor production-hardening recommendations, including server-log hygiene and rate-limiter limitations.

### Deployment & Testing Guidance

Bob reviewed the required Vercel environment variables, CORS configuration, serverless-function limits, and recommended post-deployment testing with real screenplay inputs to verify Granite's structured responses.

### IBM Bob Development Evidence

A structured **production-readiness report generated by IBM Bob** is included as development evidence for this submission. It documents the codebase review, security checks, deployment considerations, testing recommendations, and findings.

**Bob was used as a development and review assistant; IBM watsonx.ai / Granite is the AI runtime used by the deployed application.**

---

## Key Features

Creative Council

Five specialized perspectives:

Director

Writer

Producer

Cinematographer

Composer


The perspectives are designed to identify conflicting priorities and production trade-offs rather than produce one generic AI response.

# Story Memory

Creator-authoritative continuity tracking for:

Characters

Relationships

Locations

Objects

Story facts

Timeline details


# Continuity Guardian

Cross-draft discrepancy detection

Potential discrepancy warnings

Semantic contradiction analysis

"Mark as Intentional" workflow


# Draft Workflow

Full version history

V1/V2 comparison

"What Changed" analysis

Human-controlled revisions


# Creative Brief

Optional context for:

Genre

Audience

Tone

Creative goals

Format


The council uses this context to adapt its feedback without treating inferred information as creator-defined fact.

# Structural Analysis

Deterministic analysis of screenplay characteristics including:

Scene counts

Character frequency

Dialogue/action ratio

Pacing-related measurements



---

## Technical Execution

Creative Council AI uses a deterministic-first architecture.

Structural properties that can be calculated reliably using code are handled deterministically.

Granite is reserved for semantic reasoning that requires understanding context and meaning.

Backend protections

The backend includes protections including:

Server-side input validation

CORS allow-listing

Rate limiting

Prompt-injection defenses

Separation of screenplay and Creative Brief data from system instructions

Server-side API credentials

AI response validation and normalization


Screenplay and Creative Brief content is treated as untrusted input rather than instructions to the model.

AI response handling

Model responses are validated and normalized before being rendered by the frontend.

Unexpected or malformed model output is handled defensively instead of being blindly trusted by the client.


---

## Testing

The repository contains automated tests covering:

Backend validation

Security behavior

Story Memory extraction

Continuity Guardian logic

Local development middleware


Run the test suite with:
```
npm test

```
The current test suite contains 63 tests across four suites.

External network/model calls are mocked for deterministic testing, while the tests exercise the actual application and handler logic.


---

## Challenge Fit

Reimagine Creative Industries with AI

Creative Council AI directly addresses the challenge theme by reimagining an existing creative-industry workflow:

> The production meeting.



Traditional production meetings bring together multiple specialists whose priorities naturally conflict.

Creative Council AI makes a version of that collaborative process available to:

Independent filmmakers

Film students

Screenwriters

Small production teams

Solo creators


The AI provides perspectives.

The human makes the creative decision.

The goal is not to replace the creative team.

It is to make multidisciplinary creative feedback more accessible.


---

## Real-World Impact

Independent creators frequently work without access to a full production team.

Creative Council AI lowers the barrier to receiving structured multidisciplinary feedback while preserving the creator's authorship.

Story Memory and Continuity Guardian address a practical problem that appears repeatedly during screenplay development:

> Keeping a fictional world consistent as the script evolves.



The system can help creators identify:

Story contradictions

Character inconsistencies

Production trade-offs

Visual opportunities

Narrative problems

Feasibility concerns


without automatically rewriting the creator's work.


---

## Innovation

Creative Council AI combines three ideas into one workflow.

1. AI production-room simulation

Instead of a single AI critic, five specialized roles represent different production priorities.

2. Persistent story intelligence

Story Memory gives the system an explicit representation of the fictional world instead of treating every draft as isolated text.

3. Cross-draft continuity reasoning

Continuity Guardian connects the current screenplay to previously established facts and identifies potential inconsistencies.

Together, these transform AI from a content generator into a creative decision-support system.


---

## Human-in-the-Loop Design

The creator remains the final decision-maker.

The system intentionally avoids positioning AI output as an unquestionable answer.

The workflow is:

Creator writes
      ↓
AI Council reviews
      ↓
Experts disagree
      ↓
Trade-offs are presented
      ↓
Creator chooses
      ↓
Creator edits the screenplay
      ↓
Story Memory updates
      ↓
Continuity Guardian checks the new draft
      ↓
Creator decides whether a discrepancy is intentional

This makes the system an assistant for creative decision-making rather than an autonomous replacement for the creator.


---

## Tech Stack

Frontend

React

Vite

Tailwind CSS

JavaScript / JSX


AI

IBM watsonx.ai

IBM Granite


Backend

Vercel Serverless Functions

Node.js


Development

IBM Bob

Git

GitHub


Testing

Automated JavaScript test suites

Backend validation tests

Security tests

Story Memory tests

Continuity tests

Development middleware tests



---

## Project Structure
```
.
├── index.html
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── jsconfig.json
├── vercel.json
├── package.json
├── package-lock.json
├── .env.example
│
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── CreativeCouncilAI.jsx
│   └── index.css
│
├── api/
│   ├── analyze-script-watsonx.js
│   └── analyze-script.js
│
└── tests/
    ├── watsonx-backend.test.mjs
    ├── anthropic-backend.test.mjs
    ├── story-memory-continuity.test.mjs
    └── dev-middleware.test.mjs

```
---

## Local Setup

1. Clone the repository

```
git clone YOUR_GITHUB_REPOSITORY_URL
cd creative-council-ai
```
2. Install dependencies
```
npm install
```
3. Configure environment variables

Copy:

.env.example

to:

.env.local

Then provide your own credentials.

Example:
```
WATSONX_API_KEY=your_key
WATSONX_PROJECT_ID=your_project_id
WATSONX_URL=your_region_endpoint
GRANITE_MODEL_ID=your_model_id
ALLOWED_ORIGIN=http://localhost:5173
```
Never commit .env.local or real credentials to GitHub.

4. Run locally
```
npm run dev
```
The application will be available at:
```
http://localhost:5173
```
5. Run tests
```
npm test
```

---

## Deployment

Creative Council AI is deployed using Vercel.

Vercel builds the Vite frontend and serves the /api backend as serverless functions.

Production deployment requires the corresponding environment variables to be configured in Vercel.

GitHub
   ↓
Vercel
   ↓
React + Vite frontend
   ↓
Vercel serverless API
   ↓
IBM watsonx.ai / Granite


---

## Security Notes

API credentials are never intended to be exposed to the browser.

The repository intentionally excludes:

.env.local
node_modules/

The repository contains .env.example only as a reference for required configuration.

Never place real API keys in:

Source code

GitHub

README files

Screenshots

Frontend environment variables

Public demo configuration



---

## Verification

The project was verified through:

Automated backend tests

Security validation

Story Memory tests

Continuity Guardian tests

Local development middleware tests

Production Vercel deployment

Production AI workflow testing

Incognito/browser testing of the deployed application


The deployed application was tested from a clean browser session to verify that the production frontend and backend function without relying on the local development environment.


---

## Team / Submission

Project: Creative Council AI

Challenge: IBM SkillsBuild AI Builders: July Challenge

Theme: Reimagine Creative Industries with AI

Name : Disha R



---

Project Links

Live Demo: https://creative-council-ai.vercel.app/

YouTube Demo: https://youtu.be/cbpM7cTZsWA?si=7SBzxfQloIbTeCcB


---

❤️ Built for Creators

Creative Council AI is built around one principle:

> AI should give creators more perspectives, not take away their voice.

