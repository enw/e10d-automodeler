import { initPyodide, runPython } from './pyodide';
const ALLOWED_PATTERNS = [
    /^[a-zA-Z_][a-zA-Z0-9_]*$/, // variable names
    /^\d+(\.\d+)?$/, // numbers
    /^np\.(sum|mean|std|var|min|max|abs|sqrt|exp|log)\(/, // numpy functions
    /^(sum|min|max|abs|pow)\(/, // built-in functions
    /^[+\-*/%<>=!&|^()\.,\[\]]+$/, // operators and punctuation
];
const BLOCKED_PATTERNS = [
    /__/, // dunder methods
    /import\s/, /from\s.*\simport/, // imports
    /eval\(/, /exec\(/, /compile\(/, // code execution
    /open\(/, /__builtins__/, /getattr\(/, /setattr\(/, // dangerous builtins
    /subprocess/, /os\./, /sys\./, // system modules
];
function validateExpression(expr, varNames) {
    const trimmed = expr.trim();
    if (!trimmed)
        throw new Error('Expression cannot be empty');
    // Check for blocked patterns
    for (const pattern of BLOCKED_PATTERNS) {
        if (pattern.test(trimmed)) {
            throw new Error(`Expression contains disallowed pattern: ${pattern.source}`);
        }
    }
    // Validate that all identifiers are either allowed functions or declared variables
    const identifierRegex = /[a-zA-Z_][a-zA-Z0-9_]*/g;
    const matches = trimmed.match(identifierRegex) || [];
    const allowedIdents = new Set([
        ...varNames,
        'np', 'sum', 'min', 'max', 'abs', 'pow', 'range', 'len',
        'float', 'int', 'round', 'math', 'True', 'False', 'None',
    ]);
    for (const ident of matches) {
        if (!allowedIdents.has(ident)) {
            throw new Error(`Identifier not allowed: ${ident}`);
        }
    }
}
function buildProblemCode(model, weights) {
    const { variables, objectives, constraints } = model;
    const n = variables.length;
    // Input validation
    if (n === 0)
        throw new Error('Model must have at least one variable');
    if (objectives.length === 0)
        throw new Error('Model must have at least one objective');
    if (weights.length !== objectives.length) {
        throw new Error(`Weights length (${weights.length}) must match objectives length (${objectives.length})`);
    }
    const varNames = variables.map(v => v.name);
    // Validate all expressions
    for (const obj of objectives) {
        validateExpression(obj.expression, varNames);
    }
    for (const c of constraints) {
        validateExpression(c.expression, varNames);
    }
    // Validate bounds
    for (const v of variables) {
        if (v.lowerBound > v.upperBound) {
            throw new Error(`Variable ${v.name}: lowerBound (${v.lowerBound}) > upperBound (${v.upperBound})`);
        }
    }
    const bounds = variables.map(v => `[${v.lowerBound}, ${v.upperBound}]`).join(', ');
    const objExprs = objectives.map((obj, i) => `(${obj.expression}) * ${weights[i]}`).join(' + ');
    const constraintCode = constraints.map(c => {
        if (c.type === 'leq')
            return `${c.expression.replace('<=', '')} <= ${c.threshold ?? 0}`;
        if (c.type === 'geq')
            return `${c.expression.replace('>=', '')} >= ${c.threshold ?? 0}`;
        return c.expression;
    }).join('\n    ');
    return `
import numpy as np
import scipy.optimize as opt

n = ${n}
bounds = [${bounds}]

def objective(x):
    return -(${objExprs})

x0 = np.array([(b[0] + b[1]) / 2 for b in bounds])

cons = []
${constraints.map((c) => {
        if (c.type === 'leq') {
            return `cons.append({'type': 'ineq', 'fun': lambda x: ${c.threshold ?? 0} - (${c.expression.replace('<=', '')})})`;
        }
        if (c.type === 'geq') {
            return `cons.append({'type': 'ineq', 'fun': lambda x: (${c.expression.replace('>=', '')}) - ${c.threshold ?? 0}})`;
        }
        return `cons.append({'type': 'eq', 'fun': lambda x: (${c.expression})})`;
    }).join('\n')}

result = opt.minimize(objective, x0, method='SLSQP', bounds=bounds, constraints=cons, options={'maxiter': 1000, 'ftol': 1e-9})

if result.success:
    x_opt = result.x
else:
    bounds_de = [(b[0], b[1]) for b in bounds]
    result_de = opt.differential_evolution(objective, bounds_de, maxiter=1000, popsize=15, seed=42)
    x_opt = result_de.x

obj_values = {}
${objectives.map((obj) => `obj_values['${obj.name}'] = ${obj.expression.replace('x[', 'x_opt[')}`).join('\n')}

import json
print(json.dumps({
    'success': result.success if 'result' in locals() else result_de.success,
    'x': x_opt.tolist(),
    'objectives': obj_values
}))
  `;
}
export async function solveSingle(model, weights) {
    try {
        await initPyodide();
        const code = buildProblemCode(model, weights);
        const output = await runPython(code);
        const parsed = JSON.parse(output);
        if (!parsed || typeof parsed !== 'object') {
            throw new Error('Solver returned invalid result');
        }
        if (!Array.isArray(parsed.x) || typeof parsed.objectives !== 'object') {
            throw new Error('Solver returned malformed result structure');
        }
        return {
            x: parsed.x,
            objectives: parsed.objectives,
            feasible: Boolean(parsed.success),
        };
    }
    catch (e) {
        if (e instanceof Error)
            throw e;
        throw new Error(`Solver failed: ${String(e)}`);
    }
}
function deduplicatePoints(points) {
    const seen = new Set();
    return points.filter(p => {
        const key = Object.entries(p.objectives).sort().map(([k, v]) => `${k}:${v.toFixed(6)}`).join('|');
        if (seen.has(key))
            return false;
        seen.add(key);
        return true;
    });
}
export async function generateParetoFront(model, numPoints = 20) {
    const numObjectives = model.objectives.length;
    if (numObjectives < 2) {
        throw new Error('Pareto front requires at least 2 objectives');
    }
    if (model.variables.length === 0) {
        throw new Error('Model must have variables');
    }
    const points = [];
    // Interior points via Dirichlet sampling
    for (let i = 0; i < numPoints; i++) {
        const alphas = new Array(numObjectives).fill(1.0);
        const weights = sampleDirichlet(alphas);
        try {
            const result = await solveSingle(model, weights);
            if (result.feasible) {
                const variables = {};
                model.variables.forEach((v, idx) => {
                    variables[v.name] = result.x[idx];
                });
                points.push({
                    objectives: result.objectives,
                    variables,
                    feasible: true,
                    weightVector: weights,
                });
            }
        }
        catch {
            // Skip failed solves, continue with others
        }
    }
    // Corner points (single objective focus)
    for (let i = 0; i < numObjectives; i++) {
        const weights = new Array(numObjectives).fill(0.01);
        weights[i] = 0.99;
        const sum = weights.reduce((a, b) => a + b, 0);
        const normalized = weights.map(w => w / sum);
        try {
            const result = await solveSingle(model, normalized);
            if (result.feasible) {
                const variables = {};
                model.variables.forEach((v, idx) => {
                    variables[v.name] = result.x[idx];
                });
                points.push({
                    objectives: result.objectives,
                    variables,
                    feasible: true,
                    weightVector: normalized,
                });
            }
        }
        catch {
            // Skip failed solves
        }
    }
    return deduplicatePoints(points);
}
export function sampleDirichlet(alphas) {
    const samples = alphas.map(a => -Math.log(Math.random()) / Math.max(a, 1e-10));
    const sum = samples.reduce((a, b) => a + b, 0);
    return samples.map(s => s / sum);
}
