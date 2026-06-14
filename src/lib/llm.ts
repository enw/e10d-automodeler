import { OptimizationModel } from '@/types/model';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt-templates';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openrouter/auto';

export interface OpenRouterConfig {
  apiKey: string;
  model?: string;
  temperature?: number;
}

export async function extractModel(
  prompt: string,
  config: OpenRouterConfig
): Promise<OptimizationModel> {
  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'e10d-automodeler',
    },
    body: JSON.stringify({
      model: config.model ?? DEFAULT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserPrompt(prompt) },
      ],
      temperature: config.temperature ?? 0.1,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from LLM');

  let model: OptimizationModel;
  try {
    model = JSON.parse(content);
  } catch (e) {
    throw new Error(`Failed to parse LLM JSON: ${e}`);
  }

  // Validate and attach metadata
  model.metadata = {
    ...model.metadata,
    originalPrompt: prompt,
    createdAt: new Date().toISOString(),
  };

  // Normalize objective weights
  const totalWeight = model.objectives.reduce((sum, o) => sum + o.weight, 0);
  if (totalWeight > 0) {
    model.objectives.forEach((o) => {
      o.weight = o.weight / totalWeight;
    });
  }

  return model;
}
