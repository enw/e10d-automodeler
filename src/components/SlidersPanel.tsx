'use client';
import { useState, useEffect } from 'react';
import { OptimizationModel, SliderState } from '@/types/model';

interface SlidersPanelProps {
  model: OptimizationModel | null;
  sliderState: SliderState;
  onChange: (state: SliderState) => void; // called on "Apply & Re-solve"
  onLiveChange: (state: SliderState) => void; // called on every drag for live display
  isSolving: boolean;
}

export default function SlidersPanel({
  model,
  sliderState,
  onChange,
  onLiveChange,
  isSolving,
}: SlidersPanelProps) {
  const [localState, setLocalState] = useState<SliderState>(sliderState);

  useEffect(() => {
    setLocalState(sliderState);
  }, [sliderState]);

  if (!model) return null;

  const handleWeightChange = (name: string, value: number) => {
    const newWeights = { ...localState.objectiveWeights, [name]: value };
    const sum = Object.values(newWeights).reduce((a, b) => a + b, 0);
    let normalized: Record<string, number>;
    if (sum === 0) {
      const even = 1 / Object.keys(newWeights).length;
      normalized = Object.fromEntries(Object.keys(newWeights).map((k) => [k, even]));
    } else {
      normalized = Object.fromEntries(Object.entries(newWeights).map(([k, v]) => [k, v / sum]));
    }
    const newState = { ...localState, objectiveWeights: normalized };
    setLocalState(newState);
    onLiveChange(newState); // live update for display
  };

  const handleThresholdChange = (name: string, value: number) => {
    const newState = {
      ...localState,
      constraintThresholds: { ...localState.constraintThresholds, [name]: value },
    };
    setLocalState(newState);
    onLiveChange(newState); // live update for display
  };

  return (
    <div className="relative bg-white border border-gray-200 rounded-lg p-4 space-y-6">
      {isSolving && (
        <div className="absolute inset-0 bg-white/70 z-10 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            <span className="text-sm text-gray-600">Re-solving...</span>
          </div>
        </div>
      )}

      <h3 className="text-lg font-semibold text-gray-900">Controls</h3>

      <section>
        <h4 className="text-sm font-medium text-gray-700 mb-3">Objective Weights</h4>
        <div className="space-y-4">
          {model.objectives.map((obj) => {
            const weight = localState.objectiveWeights[obj.name] ?? obj.weight;
            return (
              <div key={obj.name}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium">{obj.name}</span>
                  <span className="text-gray-500">{(weight * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={weight * 100}
                  onChange={(e) => handleWeightChange(obj.name, parseInt(e.target.value) / 100)}
                  disabled={isSolving}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
                />
              </div>
            );
          })}
        </div>
      </section>

      {model.constraints.filter((c) => c.threshold !== undefined).length > 0 && (
        <section className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Constraint Thresholds</h4>
          <div className="space-y-4">
            {model.constraints
              .filter((c) => c.threshold !== undefined)
              .map((constraint) => {
                const originalThreshold = constraint.threshold!;
                const threshold =
                  localState.constraintThresholds[constraint.name] ?? originalThreshold;
                // Fixed bounds based on ORIGINAL threshold (stable during drag)
                let min = constraint.type === 'leq' ? 0 : originalThreshold * 0.5;
                let max = constraint.type === 'geq' ? originalThreshold * 2 : originalThreshold * 1.5;
                if (originalThreshold === 0) {
                  min = -100;
                  max = 100;
                }
                const step = Math.max(1, Math.abs(originalThreshold) * 0.01 || 1);
                return (
                  <div key={constraint.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{constraint.name}</span>
                      <span className="text-gray-500">
                        {constraint.type === 'leq'
                          ? `≤ ${threshold.toLocaleString()}`
                          : constraint.type === 'geq'
                          ? `≥ ${threshold.toLocaleString()}`
                          : `= ${threshold.toLocaleString()}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={threshold}
                      onChange={(e) =>
                        handleThresholdChange(constraint.name, parseFloat(e.target.value))
                      }
                      disabled={isSolving}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-600 disabled:opacity-50"
                    />
                  </div>
                );
              })}
          </div>
        </section>
      )}

      <button
        onClick={() => onChange(localState)}
        disabled={isSolving}
        className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
      >
        {isSolving ? 'Re-solving...' : 'Apply & Re-solve'}
      </button>
    </div>
  );
}
