import { Session, OptimizationModel, SliderState, ParetoPoint } from '@/types/model';

const STORAGE_KEY = 'e10d-automodeler-sessions';

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getSessions(): Session[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: Session[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

export function createSession(
  prompt: string,
  model: OptimizationModel,
  sliderState: SliderState,
  paretoPoints: ParetoPoint[] = []
): Session {
  const now = new Date().toISOString();
  const session: Session = {
    id: generateId(),
    prompt,
    model,
    sliderState,
    paretoPoints,
    createdAt: now,
    updatedAt: now,
  };
  const sessions = getSessions();
  sessions.unshift(session); // newest first
  saveSessions(sessions);
  return session;
}

export function updateSession(id: string, updates: Partial<Session>): Session | null {
  const sessions = getSessions();
  const idx = sessions.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  sessions[idx] = { ...sessions[idx], ...updates, updatedAt: new Date().toISOString() };
  saveSessions(sessions);
  return sessions[idx];
}

export function deleteSession(id: string): boolean {
  const sessions = getSessions();
  const filtered = sessions.filter((s) => s.id !== id);
  if (filtered.length === sessions.length) return false;
  saveSessions(filtered);
  return true;
}

export function getSession(id: string): Session | null {
  return getSessions().find((s) => s.id === id) ?? null;
}

export function getDefaultSliderState(model: OptimizationModel): SliderState {
  return {
    objectiveWeights: Object.fromEntries(model.objectives.map((o) => [o.name, o.weight])),
    constraintThresholds: Object.fromEntries(
      model.constraints.filter((c) => c.threshold !== undefined).map((c) => [c.name, c.threshold!])
    ),
  };
}
