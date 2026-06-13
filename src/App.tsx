'use client'
import { useState, useEffect, useCallback } from 'react'
import { OptimizationModel, SliderState, Session, ParetoPoint } from '@/types/model'
import { extractModel, OpenRouterConfig } from '@/lib/llm'
import { generateParetoFront } from '@/lib/solver'
import { getSessions, createSession, updateSession, deleteSession, getDefaultSliderState } from '@/lib/storage'
import PromptInput from '@/components/PromptInput'
import ModelSummary from '@/components/ModelSummary'
import SlidersPanel from '@/components/SlidersPanel'
import ParetoPlot from '@/components/ParetoPlot'
import SessionList from '@/components/SessionList'
import ApiKeyInput from '@/components/ApiKeyInput'

function App() {
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('openrouter_key') ?? '')
  const [model, setModel] = useState<OptimizationModel | null>(null)
  const [sliderState, setSliderState] = useState<SliderState>({ objectiveWeights: {}, constraintThresholds: {} })
  const [paretoPoints, setParetoPoints] = useState<ParetoPoint[]>([])
  const [selectedPoint, setSelectedPoint] = useState<ParetoPoint | undefined>(undefined)
  const [isExtracting, setIsExtracting] = useState(false)
  const [isSolving, setIsSolving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>(undefined)

  useEffect(() => {
    setSessions(getSessions())
  }, [])

  const handleApiKeySet = (key: string) => {
    localStorage.setItem('openrouter_key', key)
    setApiKey(key)
  }

  const handlePromptSubmit = async (prompt: string) => {
    if (!apiKey) { setError('Please enter OpenRouter API key'); return }
    setIsExtracting(true)
    setError(null)
    try {
      const config: OpenRouterConfig = { apiKey }
      const newModel = await extractModel(prompt, config)
      setModel(newModel)
      const defaultSliders = getDefaultSliderState(newModel)
      setSliderState(defaultSliders)
      await handleReSolve(newModel, defaultSliders)
      const session = createSession(prompt, newModel, defaultSliders, paretoPoints)
      setSessions(prev => [session, ...prev])
      setActiveSessionId(session.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to extract model')
    } finally {
      setIsExtracting(false)
    }
  }

  const handleReSolve = useCallback(async (m: OptimizationModel, state: SliderState) => {
    setIsSolving(true)
    try {
      const points = await generateParetoFront(m, 15)
      setParetoPoints(points)
      setSelectedPoint(points[0])
      if (activeSessionId) {
        updateSession(activeSessionId, { sliderState: state, paretoPoints: points, updatedAt: new Date().toISOString() })
        setSessions(getSessions())
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Solver failed')
    } finally {
      setIsSolving(false)
    }
  }, [activeSessionId])

  const handleSliderChange = (newState: SliderState) => {
    setSliderState(newState)
    if (model) handleReSolve(model, newState)
  }

  const handleSessionSelect = (id: string) => {
    const session = sessions.find(s => s.id === id)
    if (session) {
      setModel(session.model)
      setSliderState(session.sliderState)
      setParetoPoints(session.paretoPoints)
      setSelectedPoint(session.paretoPoints[0])
      setActiveSessionId(session.id)
    }
  }

  const handleSessionDelete = (id: string) => {
    deleteSession(id)
    setSessions(getSessions())
    if (activeSessionId === id) {
      setActiveSessionId(undefined)
      setModel(null)
      setParetoPoints([])
      setSelectedPoint(undefined)
    }
  }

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
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-900">e10d-automodeler</h1>
      </header>
      <main className="p-6">
        {error && (
          <div className="max-w-6xl mx-auto mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 flex justify-between items-center">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        <div className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-4 space-y-6">
            <PromptInput onSubmit={handlePromptSubmit} isLoading={isExtracting} currentModel={model} />
            <ModelSummary model={model} />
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
              isSolving={isSolving}
            />
            <ParetoPlot
              points={paretoPoints}
              objectives={model?.objectives ?? []}
              selectedPoint={selectedPoint}
              onPointClick={setSelectedPoint}
            />
          </div>
        </div>
      </main>
    </div>
  )
}

export default App