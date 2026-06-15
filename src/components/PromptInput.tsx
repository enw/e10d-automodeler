'use client';
import { useState, FormEvent } from 'react';
import { OptimizationModel } from '@/types/model';

interface PromptInputProps {
  onSubmit: (prompt: string) => void;
  isLoading: boolean;
  currentModel?: OptimizationModel | null;
}

export default function PromptInput({ onSubmit, isLoading, currentModel }: PromptInputProps) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && !isLoading) {
      onSubmit(prompt.trim());
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="block text-sm font-medium text-gray-700">
          Describe your allocation problem
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={4}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          placeholder="Example: Allocate $100k across 5 projects. Each project: min $10k, max $30k. Maximize ROI, minimize variance."
          disabled={isLoading}
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!prompt.trim() || isLoading}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
          >
            {isLoading ? 'Extracting model...' : 'Generate Model'}
          </button>
          {currentModel && (
            <button
              type="button"
              onClick={() => setPrompt('')}
              className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium"
            >
              New Problem
            </button>
          )}
        </div>
      </form>

      <details className="text-sm text-gray-500">
        <summary className="cursor-pointer mb-2">Example problems</summary>
        <ul className="space-y-1 pl-4 list-disc">
          <li
            onClick={() =>
              setPrompt(
                'Allocate $50k across 4 marketing channels (social, search, email, display) to maximize conversions. Each channel: min $5k, max $20k. Minimize spend variance.'
              )
            }
          >
            Marketing budget allocation
          </li>
          <li
            onClick={() =>
              setPrompt(
                'Distribute 100 engineers across 6 projects to maximize feature velocity. Each project: min 10, max 30 engineers. Minimize team size variance.'
              )
            }
          >
            Engineering team allocation
          </li>
          <li
            onClick={() =>
              setPrompt(
                'Split $1M investment across 8 assets to maximize Sharpe ratio. Each asset: min 3%, max 25% allocation. Minimize portfolio variance.'
              )
            }
          >
            Portfolio optimization
          </li>
        </ul>
      </details>
    </div>
  );
}
