# e10d-automodeler

Interactive multi-objective resource allocation modeler. Describe a problem in plain text, get a Pareto frontier with adjustable trade-offs.

## Quick Start

```bash
cd ~/Projects/e10d-automodeler
npm install
npm run dev
```

Open http://localhost:5173. Enter your OpenRouter API key (get one at https://openrouter.ai/keys).

## Usage

1. **Enter a problem** in natural language:

   > "Allocate $100k across 5 projects to maximize ROI while keeping each project ≥$10k and variance ≤20%"

2. **Click "Generate Model"** — the LLM extracts variables, objectives, constraints.

3. **Adjust sliders** to change objective weights or constraint thresholds.

4. **Click "Apply & Re-solve"** — the Pareto frontier updates in real-time.

5. **Click points** on the scatter plot to see the allocation breakdown.

6. **Sessions persist** in LocalStorage — reload the page to continue.

## Example Prompts

- Marketing: "Allocate $50k across 4 channels to maximize conversions with min $5k each"
- Engineering: "Distribute 100 engineers across 6 projects, each 10-30 engineers, maximize velocity"
- Portfolio: "Split $1M across 8 assets, max 20% per asset, max Sharpe ratio"

## Architecture

- **Frontend:** Vite + React 18 + TypeScript + Tailwind
- **Solver:** Pyodide (WASM) + SciPy (SLSQP, differential evolution)
- **LLM:** OpenRouter API (Claude 3.5 Sonnet default)
- **Charts:** Recharts
- **Storage:** LocalStorage

## Project Structure

```
src/
├── components/       # React components
├── lib/
│   ├── llm.ts        # OpenRouter client
│   ├── solver.ts     # Pyodide + SciPy wrapper
│   ├── pyodide.ts    # Pyodide initialization
│   ├── storage.ts    # LocalStorage session CRUD
│   └── prompt-templates.ts
├── types/
│   └── model.ts      # TypeScript interfaces
└── App.tsx           # Main app layout
```

## Development

```bash
npm run dev       # Start dev server
npm run build     # Production build
npm run lint      # ESLint
npm run format    # Prettier
```

## Limitations (v0)

- 2 objectives max for Pareto visualization
- SciPy in Pyodide: no CVXPY, no OR-Tools, no MILP
- Single-page app, no backend
- LocalStorage only (no cloud sync)

## Future Enhancements

- Backend solver (CVXPY, OR-Tools) via FastAPI
- 3D Pareto plots (three.js)
- Export model to Python/Excel
- Collaborative sessions
- More domains (scheduling, routing, etc.)
