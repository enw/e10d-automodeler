'use client'
import { Session } from '@/types/model'

interface SessionListProps {
  sessions: Session[]
  activeId?: string
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

export default function SessionList({ sessions, activeId, onSelect, onDelete }: SessionListProps) {
  if (sessions.length === 0) return null

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b bg-gray-50 font-medium text-gray-900">Recent Sessions</div>
      <ul className="divide-y divide-gray-100 max-h-64 overflow-y-auto">
        {sessions.map(session => (
          <li
            key={session.id}
            onClick={() => onSelect(session.id)}
            className={`p-3 cursor-pointer transition-colors ${
              activeId === session.id ? 'bg-blue-50 border-l-4 border-blue-500' : 'hover:bg-gray-50'
            }`}
          >
            <div className="flex justify-between items-start">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{session.prompt.slice(0, 80)}...</p>
                <p className="text-xs text-gray-500 mt-1">
                  {new Date(session.createdAt).toLocaleString()} • {session.paretoPoints.length} points
                </p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); onDelete(session.id) }}
                className="ml-2 text-gray-400 hover:text-red-500 text-sm"
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}