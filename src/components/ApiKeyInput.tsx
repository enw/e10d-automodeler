'use client';
import { useState } from 'react';

interface ApiKeyInputProps {
  onKeySet: (key: string) => void;
  keyExists: boolean;
}

export default function ApiKeyInput({ onKeySet, keyExists }: ApiKeyInputProps) {
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (keyExists) return null;

  const handleSave = () => {
    const trimmed = key.trim();
    if (!trimmed.startsWith('sk-or-v1-')) {
      setError('Invalid key format. Should start with sk-or-v1-');
      return;
    }
    setError(null);
    onKeySet(trimmed);
  };

  return (
    <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
      <label className="block text-sm font-medium text-yellow-800 mb-2">
        OpenRouter API Key (required)
      </label>
      <div className="flex gap-2">
        <input
          type={show ? 'text' : 'password'}
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
            setError(null);
          }}
          placeholder="sk-or-v1-..."
          className="flex-1 px-3 py-2 border border-yellow-300 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-500"
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="px-3 py-2 text-sm text-yellow-700 hover:text-yellow-900"
        >
          {show ? 'Hide' : 'Show'}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!key.trim()}
          className="px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 disabled:opacity-50"
        >
          Save
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <p className="mt-2 text-xs text-yellow-700">
        Get a key at{' '}
        <a
          href="https://openrouter.ai/keys"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          openrouter.ai/keys
        </a>
      </p>
    </div>
  );
}
