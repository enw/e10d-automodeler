'use client'
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { ParetoPoint } from '@/types/model'

interface ParetoPlotProps {
  points: ParetoPoint[]
  objectives: { name: string; sense: 'maximize' | 'minimize' }[]
  selectedPoint?: ParetoPoint
  onPointClick?: (point: ParetoPoint) => void
}

export default function ParetoPlot({ points, objectives, selectedPoint, onPointClick }: ParetoPlotProps) {
  if (points.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
        No Pareto points yet. Generate a model and click "Apply & Re-solve".
      </div>
    )
  }

  const objX = objectives[0]?.name
  const objY = objectives[1]?.name

  if (!objX || !objY) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
        Need at least 2 objectives for Pareto plot.
      </div>
    )
  }

  const data = points.map(p => ({
    x: p.objectives[objX] ?? 0,
    y: p.objectives[objY] ?? 0,
    ...p.objectives,
    feasible: p.feasible,
    isSelected: p === selectedPoint,
  }))

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Pareto Frontier: {objX} vs {objY}</h3>
      <div style={{ width: '100%', height: 400 }}>
        <ResponsiveContainer>
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="x"
              name={objX}
              tickFormatter={v => v.toLocaleString()}
            />
            <YAxis
              dataKey="y"
              name={objY}
              tickFormatter={v => v.toLocaleString()}
              orientation="left"
            />
            <Tooltip
              formatter={(value, name) => [
                typeof value === 'number' ? value.toLocaleString() : value,
                name,
              ]}
              labelFormatter={(_: any, payload: any) => `Point ${payload.payload?.weightVector?.map((w: number) => (w * 100).toFixed(0)).join(', ')}%`}
            />
            <Legend />
            <Scatter
              name="Pareto Points"
              data={data.filter(d => d.feasible)}
              fill="#3b82f6"
              stroke="#1d4ed8"
              strokeWidth={1}
              shape="circle"
              z={3}
              onClick={(_, index) => {
                const filteredData = data.filter(d => d.feasible)
                const pointData = filteredData[index]
                if (pointData) {
                  const point = points.find(p => p.objectives[objX] === pointData.x && p.objectives[objY] === pointData.y)
                  if (point) onPointClick?.(point)
                }
              }}
            />
            <Scatter
              name="Infeasible"
              data={data.filter(d => !d.feasible)}
              fill="#ef4444"
              stroke="#dc2626"
              strokeWidth={1}
              shape="cross"
              z={2}
            />
            {selectedPoint && (
              <Scatter
                name="Selected"
                data={[{
                  x: selectedPoint.objectives[objX],
                  y: selectedPoint.objectives[objY],
                }]}
                fill="#fbbf24"
                stroke="#f59e0b"
                strokeWidth={3}
                shape="circle"
                z={4}
              />
            )}
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {selectedPoint && (
        <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm space-y-1">
          <h4 className="font-medium">Selected Point Allocation</h4>
          {Object.entries(selectedPoint.variables).map(([name, value]) => (
            <div key={name} className="flex justify-between">
              <span className="font-mono text-gray-600">{name}</span>
              <span className="font-medium">{value.toLocaleString()}</span>
            </div>
          ))}
          <div className="border-t pt-2">
            <h4 className="font-medium">Objective Values</h4>
            {Object.entries(selectedPoint.objectives).map(([name, value]) => (
              <div key={name} className="flex justify-between">
                <span className="text-gray-600">{name}</span>
                <span className="font-medium">{value.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}