import { OptimizationModel, ParetoPoint } from '@/types/model'
import { initPyodide, runPython } from './pyodide'

function buildProblemCode(model: OptimizationModel, weights: number[]): string {
  const { variables, objectives, constraints } = model
  const n = variables.length

  const bounds = variables.map(v => `[${v.lowerBound}, ${v.upperBound}]`).join(', ')

  const objExprs = objectives.map((obj, i) => `(${obj.expression}) * ${weights[i]}`).join(' + ')

  const constraintCode = constraints.map(c => {
    if (c.type === 'leq') return `${c.expression.replace('<=', '')} <= ${c.threshold ?? 0}`
    if (c.type === 'geq') return `${c.expression.replace('>=', '')} >= ${c.threshold ?? 0}`
    return c.expression
  }).join('\n    ')

  return `
import numpy as np
import scipy.optimize as opt

n = ${n}
bounds = [${bounds}]

def objective(x):
    return -(${objExprs})

def constraint_funcs(x):
    return [
${constraintCode.split('\n').map(line => `        ${line},`).join('\n')}
    ]

x0 = np.array([(b[0] + b[1]) / 2 for b in bounds])

cons = []
${constraints.map((c) => {
  if (c.type === 'leq') {
    return `cons.append({'type': 'ineq', 'fun': lambda x: ${c.threshold ?? 0} - (${c.expression.replace('<=', '')})})`
  }
  if (c.type === 'geq') {
    return `cons.append({'type': 'ineq', 'fun': lambda x: (${c.expression.replace('>=', '')}) - ${c.threshold ?? 0}})`
  }
  return `cons.append({'type': 'eq', 'fun': lambda x: (${c.expression})})`
}).join('\n')}

result = opt.minimize(objective, x0, method='SLSQP', bounds=bounds, constraints=cons, options={'maxiter': 1000, 'ftol': 1e-9})

if result.success:
    x_opt = result.x
else:
    bounds_de = [(v.lowerBound, v.upperBound) for v in variables]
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
  `
}

export async function solveSingle(
  model: OptimizationModel,
  weights: number[]
): Promise<{ x: number[]; objectives: Record<string, number>; feasible: boolean }> {
  await initPyodide()
  const code = buildProblemCode(model, weights)
  const output = await runPython(code)
  const parsed = JSON.parse(output)
  return {
    x: parsed.x,
    objectives: parsed.objectives,
    feasible: parsed.success,
  }
}

export async function generateParetoFront(
  model: OptimizationModel,
  numPoints: number = 20
): Promise<ParetoPoint[]> {
  const numObjectives = model.objectives.length
  const points: ParetoPoint[] = []

  for (let i = 0; i < numPoints; i++) {
    const alphas = new Array(numObjectives).fill(1.0)
    const weights = sampleDirichlet(alphas)

    const result = await solveSingle(model, weights)
    if (result.feasible) {
      const variables: Record<string, number> = {}
      model.variables.forEach((v, idx) => {
        variables[v.name] = result.x[idx]
      })
      points.push({
        objectives: result.objectives,
        variables,
        feasible: true,
        weightVector: weights,
      })
    }
  }

  for (let i = 0; i < numObjectives; i++) {
    const weights = new Array(numObjectives).fill(0.01)
    weights[i] = 0.99
    const sum = weights.reduce((a, b) => a + b, 0)
    const normalized = weights.map(w => w / sum)

    const result = await solveSingle(model, normalized)
    if (result.feasible) {
      const variables: Record<string, number> = {}
      model.variables.forEach((v, idx) => {
        variables[v.name] = result.x[idx]
      })
      points.push({
        objectives: result.objectives,
        variables,
        feasible: true,
        weightVector: normalized,
      })
    }
  }

  return points
}

function sampleDirichlet(alphas: number[]): number[] {
  const samples = alphas.map(a => -Math.log(Math.random()) / a)
  const sum = samples.reduce((a, b) => a + b, 0)
  return samples.map(s => s / sum)
}