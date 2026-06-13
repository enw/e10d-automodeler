# e10d-automodeler Product Plan

## Vision

Make multi-objective optimization accessible to non-experts. Type a resource allocation problem in plain English → see the trade-off space instantly → iterate with sliders.

## Target User

Analysts, PMs, engineers, founders who allocate budgets/teams/resources and need to understand trade-offs (not just "the answer").

## Core Loop

1. **Input** — free-text allocation problem
2. **Extract** — LLM → structured optimization model (variables, objectives, constraints)
3. **Solve** — in-browser Pyodide/SciPy → Pareto frontier points
4. **Visualize** — 2D scatter of objective trade-offs
5. **Refine** — sliders adjust weights/thresholds → re-solve → update plot
6. **Persist** — sessions in LocalStorage

## MVP Scope (v0.1.0)

| Feature                         | Status      |
| ------------------------------- | ----------- |
| Text → model via OpenRouter     | ✅ Planned  |
| Pyodide + SciPy solver          | ✅ Planned  |
| Pareto scatter (2 objectives)   | ✅ Planned  |
| Weight sliders                  | ✅ Planned  |
| Constraint threshold sliders    | ✅ Planned  |
| Clickable point details         | ✅ Planned  |
| LocalStorage sessions           | ✅ Planned  |
| 3+ objectives                   | ❌ Post-MVP |
| 3D Pareto                       | ❌ Post-MVP |
| Backend solver (CVXPY/OR-Tools) | ❌ Post-MVP |
| Export (Python, Excel, JSON)    | ❌ Post-MVP |
| Auth/multi-user                 | ❌ Post-MVP |

## Domain: Resource Allocation

**Entities** — items receiving allocation (projects, channels, assets, teams, people)
**Resource** — single fungible pool (budget, headcount, capital, time)
**Distribution** — decision variables: how much resource → each entity

**Typical Objectives:**

- Maximize: ROI, conversions, velocity, Sharpe, throughput
- Minimize: variance, risk, cost, imbalance, max allocation

**Typical Constraints:**

- Budget: Σx ≤ total
- Min per entity: xᵢ ≥ min
- Max per entity: xᵢ ≤ max
- Guardrails: variance ≤ threshold, concentration ≤ threshold

## UX Principles

- **No blank slate** — example prompts visible immediately
- **Instant feedback** — solver runs in background; show skeletons
- **Recoverable** — every session auto-saved; switch instantly
- **Transparent** — show extracted model (variables, objectives, constraints) so user trusts/debugs
- **Keyboard friendly** — sliders work with arrow keys

## Technical Architecture

```
┌─────────────────────────────────────────────┐
│           React + Vite (Client)             │
│  ┌─────────┐ ┌─────────┐ ┌──────────────┐  │
│  │ Prompt  │ │ Sliders │ │  Pareto Plot │  │
│  │  Input  │ │ Panel   │ │  (Recharts)  │  │
│  └────┬────┘ └────┬────┘ └──────┬───────┘  │
│       │           │             │          │
│       ▼           ▼             ▼          │
│  ┌──────────────────────────────────────┐  │
│  │         App State (React)            │  │
│  │  model, sliderState, paretoPoints    │  │
│  └──────────────┬───────────────────────┘  │
│                 │                          │
│    ┌────────────┴────────────┐             │
│    ▼                         ▼             │
│ ┌────────┐              ┌──────────┐       │
│ │ OpenRouter           │  Pyodide │       │
│ │  API (LLM)           │  (WASM)  │       │
│ └────────┘              └──────────┘       │
│                            │               │
│                     ┌──────┴──────┐        │
│                     │  SciPy      │        │
│                     │  optimize   │        │
│                     └─────────────┘        │
└─────────────────────────────────────────────┘
```

## Data Flow

```
User Prompt
    │
    ▼
OpenRouter (Claude 3.5 Sonnet)
    │
    ▼
OptimizationModel JSON
    │
    ├──► Display in ModelSummary
    │
    ▼
Default SliderState (weights from model, thresholds from constraints)
    │
    ▼
generateParetoFront(model, 15 points)
    │
    ├──► For each weight vector: solveSingle(model, weights)
    │       │
    │       ▼
    │   scipy.optimize.minimize (SLSQP) + differential_evolution fallback
    │       │
    │       ▼
    │   ParetoPoint { objectives, variables, feasible, weightVector }
    │
    ▼
ParetoPoint[] → ParetoPlot (scatter) + Point Detail Panel
```

## Solver Details

**Primary:** `scipy.optimize.minimize(method='SLSQP')` — handles bounds + equality/inequality constraints, fast for convex problems.

**Fallback:** `scipy.optimize.differential_evolution` — global, bounds-only, slower but finds global optimum for non-convex.

**Weight Sweep:** Dirichlet sampling (α=1) for interior points + extreme points (99% weight on single objective).

**Limitations:** No integer/binary variables in v0 (SLSQP/DE are continuous). No MILP. Pyodide SciPy lacks CVXPY, OR-Tools.

## Session Schema (LocalStorage)

```typescript
interface Session {
  id: string; // timestamp-random
  prompt: string; // original user text
  model: OptimizationModel; // extracted model
  sliderState: SliderState; // current weights/thresholds
  paretoPoints: ParetoPoint[]; // last computed frontier
  createdAt: string; // ISO
  updatedAt: string; // ISO
}
```

## OpenRouter Prompt Strategy

- System prompt: strict JSON schema + modeling rules
- User prompt: raw problem text
- Temperature: 0.1 (deterministic)
- Response format: `json_object`
- Max tokens: ~2000
- Retry: 1x on parse failure with error feedback

## Success Metrics (v0)

- [ ] Cold start → first Pareto plot < 30 seconds
- [ ] Re-solve on slider change < 10 seconds
- [ ] 3/3 example prompts produce valid models
- [ ] Session survives page reload
- [ ] Zero console errors in normal flow

## Risks & Mitigations

| Risk                                         | Likelihood | Impact | Mitigation                                  |
| -------------------------------------------- | ---------- | ------ | ------------------------------------------- |
| Pyodide SciPy missing differential_evolution | Medium     | High   | Fallback to random search + logging         |
| LLM returns invalid JSON / wrong schema      | Medium     | High   | Retry with error message; schema validation |
| WASM memory OOM on large problems            | Low        | Medium | Warn at >50 variables; chunk solving        |
| OpenRouter rate limits / cost                | Medium     | Low    | Cache extractions locally; show usage       |
| SLSQP fails on non-convex                    | Medium     | Medium | DE fallback; show "local optimum" badge     |

## Milestones

| Date   | Milestone                                      |
| ------ | ---------------------------------------------- |
| Week 1 | Bootstrap, types, Pyodide, LLM client, storage |
| Week 2 | UI components, wiring, Pareto plot             |
| Week 3 | Polish, examples, README, tag v0.1.0           |

## Post-MVP Ideas

- **Backend mode:** FastAPI + CVXPY/OR-Tools for exact convex/MILP
- **3D Pareto:** three.js for 3 objectives
- **Explainability:** "Why this point?" → constraint binding analysis
- **Templates:** Pre-built models for common domains
- **Collaboration:** Share session URL, real-time cursors
- **Export:** Download Python script, CSV, Excel
- **Sensitivity:** Tornado charts, shadow prices
