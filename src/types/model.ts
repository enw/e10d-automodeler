export type VariableType = 'continuous' | 'integer' | 'binary';

export interface Variable {
  name: string;
  type: VariableType;
  lowerBound: number;
  upperBound: number;
  description?: string;
}

export type ObjectiveSense = 'maximize' | 'minimize';

export interface Objective {
  name: string;
  sense: ObjectiveSense;
  expression: string; // Python expression using variable names, e.g. "sum(roi[i] * x[i] for i in range(n))"
  weight: number; // 0-1, normalized in UI
  description?: string;
}

export type ConstraintType = 'leq' | 'geq' | 'eq';

export interface Constraint {
  name: string;
  type: ConstraintType;
  expression: string; // Python expression, e.g. "sum(x) <= budget"
  threshold?: number; // for leq/geq: the bound value
  isHard: boolean; // hard = infeasible if violated, soft = penalty in objective
  penaltyWeight?: number; // for soft constraints
  description?: string;
}

export interface OptimizationModel {
  variables: Variable[];
  objectives: Objective[];
  constraints: Constraint[];
  metadata: {
    originalPrompt: string;
    entities: string[]; // e.g., project names
    resource: string; // e.g., "budget"
    resourceAmount: number;
    createdAt: string; // ISO timestamp
  };
}

export interface ParetoPoint {
  objectives: Record<string, number>; // objectiveName -> value
  variables: Record<string, number>; // variableName -> value
  feasible: boolean;
  weightVector: number[]; // weights used for this point
}

export interface Session {
  id: string;
  prompt: string;
  model: OptimizationModel;
  sliderState: SliderState;
  paretoPoints: ParetoPoint[];
  createdAt: string;
  updatedAt: string;
}

export interface SliderState {
  objectiveWeights: Record<string, number>; // objectiveName -> weight (0-1)
  constraintThresholds: Record<string, number>; // constraintName -> threshold value
}
