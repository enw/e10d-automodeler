'use client'
import { useState, useEffect } from 'react'
import { OptimizationModel, SliderState } from '@/types/model'

interface SlidersPanelProps {
  model: OptimizationModel | null
  sliderState: SliderState
  onChange: (state: SliderState) => void
  isSolving: boolean
}

export default function SlidersPanel({ model, sliderState, onChange, isSolving }: SlidersPanelProps) {
  if (!model) return null

  const [localState, setLocalState] = useState<SliderState>(sliderState)

  useEffect(() => {
    setLocalState(sliderState)
  }, [sliderState])

  const handleWeightChange = (name: string, value: number) => {
    const newWeights = { ...localState.objectiveWeights, [name]: value }
    const sum = Object.values(newWeights).reduce((a, b) => a + b, 0)
    const normalized = Object.fromEntries(
      Object.entries(newWeights).map(([k, v]) => [k, v / sum])
    )
    const newState = { ...localState, objectiveWeights: normalized }
    setLocalState(newState)
    onChange(newState)
  }

  const handleThresholdChange = (name: string, value: number) => {
    const newState = {
      ...localState,
      constraintThresholds: { ...localState.constraintThresholds, [name]: value },
    }
    setLocalState(newState)
    onChange(newState)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-6">
      <h3 className="text-lg font-semibold text-gray-900">Controls</h3>

      <section>
        <h4 className="text-sm font-medium text-gray-700 mb-3">Objective Weights</h4>
        <div className="space-y-4">
          {model.objectives.map(obj => {
            const weight = localState.objectiveWeights[obj.name] ?? obj.weight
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
                  onChange={e => handleWeightChange(obj.name, parseInt(e.target.value) / 100)}
                  disabled={isSolving}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            )
          })}
        </div>
      </section>

      {model.constraints.filter(c => c.threshold !== undefined).length > 0 && (
        <section className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Constraint Thresholds</h4>
          <div className="space-y-4">
            {model.constraints
              .filter(c => c.threshold !== undefined)
              .map(constraint => {
                const threshold = localState.constraintThresholds[constraint.name] ?? constraint.threshold!
                return (
                  <div key={constraint.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{constraint.name}</span>
                      <span className="text-gray-500">{threshold.toLocaleString()}</span>
                    </div>
                    <input
                      type="range"
                      min={constraint.type === 'leq' ? 0 : constraint.threshold! * 0.5}
                      max={constraint.type === 'geq' ? constraint.threshold! * 2 : constraint.threshold! * 1.5}
                      step={Math.max(1, constraint.threshold! * 0.01)}
                      value={threshold}
                      onChange={e => handleThresholdChange(constraint.name, parseFloat(e.target.value))}
                      disabled={isSolving}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-600"
                    />
                  </div>
                )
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
  )
}