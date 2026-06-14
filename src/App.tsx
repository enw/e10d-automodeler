'use client';
import { useState, useEffect, useCallback, useRef, Component, ReactNode } from 'react';
import { OptimizationModel, SliderState, Session, ParetoPoint } from '@/types/model';
import { extractModel, OpenRouterConfig } from '@/lib/llm';
import { generateParetoFront } from '@/lib/solver';
import {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
  getDefaultSliderState,
} from '@/lib/storage';
import PromptInput from '@/components/PromptInput';
import ModelSummary from '@/components/ModelSummary';
import SlidersPanel from '@/components/SlidersPanel';
import ParetoPlot from '@/components/ParetoPlot';
import SessionList from '@/components/SessionList';
import ApiKeyInput from '@/components/ApiKeyInput';

// Simple Error Boundary
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <h3 className="font-medium mb-2">Something went wrong</h3>
          <pre className="text-sm overflow-auto">{this.state.error?.message}</pre>
          <button
            onClick={() => this.setState({ hasError: false, error: undefined })}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('openrouter_key') ?? '');
  const [model, setModel] = useState<OptimizationModel | null>(null);
  const [sliderState, setSliderState] = useState<SliderState>({
    objectiveWeights: {},
    constraintThresholds: {},
  });
  const [paretoPoints, setParetoPoints] = useState<ParetoPoint[]>([]);
  const [selectedPoint, setSelectedPoint] = useState<ParetoPoint | undefined>(undefined);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSolving, setIsSolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Ref to avoid stale closure in handleReSolve
  const activeSessionIdRef = useRef(activeSessionId);
  activeSessionIdRef.current = activeSessionId;

  useEffect(() => {
    setSessions(getSessions());
  }, []);

  const handleApiKeySet = (key: string) => {
    localStorage.setItem('openrouter_key', key);
    setApiKey(key);
  };

  const handlePromptSubmit = async (prompt: string) => {
    if (!apiKey) {
      setError('Please enter OpenRouter API key');
      return;
    }
    setIsExtracting(true);
    setError(null);
    try {
      const config: OpenRouterConfig = { apiKey };
      const newModel = await extractModel(prompt, config);
      setModel(newModel);
      const defaultSliders = getDefaultSliderState(newModel);
      setSliderState(defaultSliders);
      const points = await handleReSolve(newModel, defaultSliders);
      const session = createSession(prompt, newModel, defaultSliders, points);
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to extract model');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleReSolve = useCallback(async (m: OptimizationModel, state: SliderState) => {
    setIsSolving(true);
    try {
      const points = await generateParetoFront(m, 15);
      setParetoPoints(points);
      setSelectedPoint(points[0]);
      const currentSessionId = activeSessionIdRef.current;
      if (currentSessionId) {
        updateSession(currentSessionId, {
          sliderState: state,
          paretoPoints: points,
          updatedAt: new Date().toISOString(),
        });
        setSessions(getSessions());
      }
      return points;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Solver failed');
      return [];
    } finally {
      setIsSolving(false);
    }
  }, []);

  const handleSliderChange = (newState: SliderState) => {
    setSliderState(newState);
    if (model) handleReSolve(model, newState);
  };

  const handleSessionSelect = (id: string) => {
    const session = sessions.find((s) => s.id === id);
    if (session) {
      setModel(session.model);
      setSliderState(session.sliderState);
      setParetoPoints(session.paretoPoints);
      setSelectedPoint(session.paretoPoints[0]);
      setActiveSessionId(session.id);
      setSidebarOpen(false);
    }
  };

  const handleSessionDelete = (id: string) => {
    deleteSession(id);
    setSessions(getSessions());
    if (activeSessionId === id) {
      setActiveSessionId(undefined);
      setModel(null);
      setParetoPoints([]);
      setSelectedPoint(undefined);
    }
  };

  if (!apiKey) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white border-b px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900">e10d-automodeler</h1>
        </header>
        <main className="p-6">
          <div className="max-w-2xl mx-auto">
            <ApiKeyInput onKeySet={handleApiKeySet} keyExists={false} />
          </div>
        </main>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">e10d-automodeler</h1>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 text-gray-700"
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? '✕' : '☰'}
            </button>
          </div>
        </header>
        <main className="p-6">
          {error && (
            <div className="max-w-6xl mx-auto mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex justify-between items-center">
              <span>{error}</span>
              <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
                ✕
              </button>
            </div>
          )}

          <div className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-12">
            {/* Mobile sidebar overlay */}
            {sidebarOpen && (
              <div
                className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
              />
            )}

            <aside
              className={`lg:col-span-4 space-y-6 transition-transform duration-300 ease-in-out z-50 ${
                sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
              } fixed inset-y-0 left-0 w-96 lg:static lg:w-auto bg-white border-r lg:border-0 shadow-xl lg:shadow-none`}
            >
              <PromptInput
                onSubmit={handlePromptSubmit}
                isLoading={isExtracting}
                currentModel={model}
              />
              <ModelSummary model={model} sliderState={sliderState} />
              <SessionList
                sessions={sessions}
                activeId={activeSessionId}
                onSelect={handleSessionSelect}
                onDelete={handleSessionDelete}
              />
            </aside>

            <div className="lg:col-span-8 space-y-6">
              <SlidersPanel
                model={model}
                sliderState={sliderState}
                onChange={handleSliderChange}
                onLiveChange={setSliderState}
                isSolving={isSolving}
              />
              <ParetoPlot
                points={paretoPoints}
                objectives={model?.objectives ?? []}
                selectedPoint={selectedPoint}
                onPointClick={setSelectedPoint}
                isLoading={isSolving}
              />
            </div>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}

export default App;
