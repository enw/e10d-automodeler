'use client';
import { useState, useEffect } from 'react';
import { OptimizationModel, SliderState, Constraint } from '@/types/model';
import DualRangeSlider from './DualRangeSlider';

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

  // Pair constraints by entity to create range controls
  const getRangeConstraints = (): Array<{
    name: string;
    label: string;
    min: number;
    max: number;
    step: number;
    lower: number;
    upper: number;
    unit: string;
    onLowerChange: (v: number) => void;
    onUpperChange: (v: number) => void;
  }> => {
    const ranges: Map<string, { geq?: Constraint; leq?: Constraint; eq?: Constraint }> = new Map();
    
    model.constraints
      .filter((c) => c.threshold !== undefined)
      .forEach((c) => {
        const key = c.name.replace(/^(min_|max_|alloc_)/, '').replace(/_min$|_max$/, '');
        if (!ranges.has(key)) ranges.set(key, {});
        const entry = ranges.get(key)!;
        if (c.type === 'geq') entry.geq = c;
        else if (c.type === 'leq') entry.leq = c;
        else if (c.type === 'eq') entry.eq = c;
      });

    return Array.from(ranges.entries()).map(([name, { geq, leq, eq }]) => {
      let min: number, max: number, lower: number, upper: number, step: number, unit = '';
      
      if (eq) {
        // Exact value - both thumbs at same position
        min = Math.max(0, eq.threshold! * 0.5);
        max = eq.threshold! * 2;
        lower = eq.threshold!;
        upper = eq.threshold!;
        step = Math.max(1, Math.abs(eq.threshold!) * 0.01 || 1);
        unit = detectUnit(eq.name);
      } else {
        // Range from geq/leq pair
        const geqVal = geq?.threshold ?? 0;
        const leqVal = leq?.threshold ?? (geqVal * 2 || 100);
        min = geq ? Math.max(0, geqVal * 0.5) : 0;
        max = leq ? leqVal * 1.5 : (geqVal * 3 || 100);
        lower = geqVal;
        upper = leqVal;
        step = Math.max(1, Math.abs(leqVal - geqVal) * 0.01 || 1);
        unit = detectUnit(geq?.name || leq?.name || name);
      }

      return {
        name,
        label: formatLabel(name),
        min,
        max,
        step,
        lower,
        upper,
        unit,
        onLowerChange: (v: number) => {
          // Update the geq constraint if it exists
          if (geq) handleThresholdChange(geq.name, v);
          else if (eq) {
            handleThresholdChange(eq.name, v);
            // Also update upper to match for eq
            const newState = {
              ...localState,
              constraintThresholds: { ...localState.constraintThresholds, [eq.name]: v },
            };
            setLocalState(newState);
            onLiveChange(newState);
          }
        },
        onUpperChange: (v: number) => {
          // Update the leq constraint if it exists
          if (leq) handleThresholdChange(leq.name, v);
          else if (eq) {
            handleThresholdChange(eq.name, v);
            const newState = {
              ...localState,
              constraintThresholds: { ...localState.constraintThresholds, [eq.name]: v },
            };
            setLocalState(newState);
            onLiveChange(newState);
          }
        },
      };
    });
  };

  const detectUnit = (constraintName: string): string => {
    if (constraintName.includes('budget') || constraintName.includes('cost') || constraintName.includes('spend') || constraintName.includes('alloc')) return '$';
    if (constraintName.includes('engineer') || constraintName.includes('staff') || constraintName.includes('people')) return '';
    if (constraintName.includes('percent') || constraintName.includes('allocation') || constraintName.includes('ratio')) return '%';
    if (constraintName.includes('variance')) return '';
    return '';
  };

  const formatLabel = (name: string): string => {
    return name
      .replace(/^alloc_/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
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
          <h4 className="text-sm font-medium text-gray-700 mb-3">Constraint Ranges</h4>
          <div className="space-y-6">
            {getRangeConstraints().map((range) => (
              <DualRangeSlider
                key={range.name}
                min={range.min}
                max={range.max}
                step={range.step}
                lower={range.lower}
                upper={range.upper}
                onLowerChange={range.onLowerChange}
                onUpperChange={range.onUpperChange}
                label={range.label}
                unit={range.unit}
                disabled={isSolving}
              />
            ))}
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
