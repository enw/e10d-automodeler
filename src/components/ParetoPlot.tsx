'use client';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { ParetoPoint } from '@/types/model';
import Skeleton from './Skeleton';

interface ParetoPlotProps {
  points: ParetoPoint[];
  objectives: { name: string; sense: 'maximize' | 'minimize' }[];
  selectedPoint?: ParetoPoint;
  onPointClick?: (point: ParetoPoint) => void;
  isLoading?: boolean;
}

export default function ParetoPlot({
  points,
  objectives,
  selectedPoint,
  onPointClick,
  isLoading,
}: ParetoPlotProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <Skeleton className="h-6 w-1/4 mb-4" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (points.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
        No Pareto points yet. Generate a model and click &ldquo;Apply & Re-solve&rdquo;.
      </div>
    );
  }

  const objX = objectives[0]?.name;
  const objY = objectives[1]?.name;

  if (!objX || !objY) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
        Need at least 2 objectives for Pareto plot.
      </div>
    );
  }

  const data = points.map((p) => ({
    x: p.objectives[objX] ?? 0,
    y: p.objectives[objY] ?? 0,
    ...p.objectives,
    feasible: p.feasible,
    isSelected: p === selectedPoint,
  }));

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">
        Pareto Frontier: {objX} vs {objY}
      </h3>
      <div style={{ width: '100%', height: 400 }}>
        <ResponsiveContainer>
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="x" name={objX} tickFormatter={(v) => v.toLocaleString()} />
            <YAxis
              dataKey="y"
              name={objY}
              tickFormatter={(v) => v.toLocaleString()}
              orientation="left"
            />
            <Tooltip
              formatter={(value, name) => [
                typeof value === 'number' ? value.toLocaleString() : value,
                name,
              ]}
              labelFormatter={(_, payload) => {
                const firstPayload = Array.isArray(payload) ? payload[0] : payload;
                const wv = firstPayload?.payload?.weightVector;
                return `Point ${Array.isArray(wv) ? wv.map((w) => (w * 100).toFixed(0)).join(', ') : ''}%`;
              }}
            />
            <Legend />
            <Scatter
              name="Pareto Points"
              data={data.filter((d) => d.feasible)}
              fill="#3b82f6"
              stroke="#1d4ed8"
              strokeWidth={1}
              shape="circle"
              z={3}
              onClick={(datum) => {
                const point = points.find(
                  (p) => p.objectives[objX] === datum.x && p.objectives[objY] === datum.y
                );
                if (point) onPointClick?.(point);
              }}
            />
            <Scatter
              name="Infeasible"
              data={data.filter((d) => !d.feasible)}
              fill="#ef4444"
              stroke="#dc2626"
              strokeWidth={1}
              shape="cross"
              z={2}
            />
            {selectedPoint && (
              <Scatter
                name="Selected"
                data={[
                  {
                    x: selectedPoint.objectives[objX],
                    y: selectedPoint.objectives[objY],
                  },
                ]}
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
  );
}
