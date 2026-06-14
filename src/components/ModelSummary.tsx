'use client';
import { OptimizationModel } from '@/types/model';

interface ModelSummaryProps {
  model: OptimizationModel | null;
}

export default function ModelSummary({ model }: ModelSummaryProps) {
  if (!model) return null;

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
      <h3 className="text-lg font-semibold text-gray-900">Extracted Model</h3>

      <div className="grid gap-2 text-sm">
        <div>
          <span className="font-medium text-gray-600">Resource:</span> {model.metadata.resource} (
          {model.metadata.resourceAmount})
        </div>
        <div>
          <span className="font-medium text-gray-600">Entities:</span>{' '}
          {model.metadata.entities.join(', ')}
        </div>
        <div>
          <span className="font-medium text-gray-600">Variables:</span> {model.variables.length}
        </div>
        <div>
          <span className="font-medium text-gray-600">Objectives:</span> {model.objectives.length}
        </div>
        <div>
          <span className="font-medium text-gray-600">Constraints:</span> {model.constraints.length}
        </div>
      </div>

      <details className="border-t pt-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">Variables</summary>
        <ul className="mt-2 space-y-1 text-sm text-gray-600">
          {model.variables.map((v) => (
            <li key={v.name}>
              <code>{v.name}</code>: {v.type} ∈ [{v.lowerBound}, {v.upperBound}]
            </li>
          ))}
        </ul>
      </details>

      <details className="border-t pt-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">Objectives</summary>
        <ul className="mt-2 space-y-1 text-sm text-gray-600">
          {model.objectives.map((o) => (
            <li key={o.name}>
              <code>{o.name}</code> ({o.sense}, weight: {o.weight.toFixed(2)})
            </li>
          ))}
        </ul>
      </details>

      <details className="border-t pt-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">Constraints</summary>
        <ul className="mt-2 space-y-1 text-sm text-gray-600">
          {model.constraints.map((c) => (
            <li key={c.name}>
              <code>{c.name}</code>: {c.type}{' '}
              {c.threshold !== undefined ? `threshold=${c.threshold}` : ''}{' '}
              {c.isHard ? '(hard)' : '(soft)'}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
