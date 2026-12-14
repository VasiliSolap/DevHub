import { useCallback, useEffect, useState } from 'react'
import type { Decision, PromptTemplate, Settings, StudyTrack } from './types'
import {
  loadDecisions,
  loadSettings,
  loadTemplates,
  loadTracks,
  saveDecisions,
  saveSettings,
} from './store'
import Pending from './screens/Pending'
import Branches from './screens/Branches'
import Launch from './screens/Launch'
import Study from './screens/Study'
import SettingsScreen from './screens/Settings'

type Tab = 'pending' | 'branches' | 'launch' | 'study' | 'settings'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'pending', label: 'Висит', icon: '⏳' },
  { id: 'branches', label: 'Ветки', icon: '🌿' },
  { id: 'launch', label: 'Запуск', icon: '🚀' },
  { id: 'study', label: 'Учёба', icon: '📚' },
  { id: 'settings', label: 'Настройки', icon: '⚙️' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('pending')
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [templates, setTemplates] = useState<PromptTemplate[]>([])
  const [tracks, setTracks] = useState<StudyTrack[]>([])
  const [settings, setSettings] = useState<Settings>({ token: '', repos: [], hiddenBranches: [] })
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    const [d, t, tr, s] = await Promise.all([
      loadDecisions(),
      loadTemplates(),
      loadTracks(),
      loadSettings(),
    ])
    setDecisions(d)
    setTemplates(t)
    setTracks(tr)
    setSettings(s)
    setReady(true)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const changeDecisions = (next: Decision[]) => {
    setDecisions(next)
    void saveDecisions(next)
  }

  const changeSettings = (next: Settings) => {
    setSettings(next)
    void saveSettings(next)
  }

  const waiting = decisions.filter((d) => d.status === 'waiting').length

  if (!ready) {
    return (
      <div className="content">
        <h1>DevHub</h1>
        <p className="hint">Загружаю…</p>
      </div>
    )
  }

  return (
    <div className="app">
      <main className="content">
        {tab === 'pending' && <Pending decisions={decisions} onChange={changeDecisions} />}
        {tab === 'branches' && <Branches settings={settings} onSettings={changeSettings} />}
        {tab === 'launch' && <Launch templates={templates} onChange={setTemplates} />}
        {tab === 'study' && <Study tracks={tracks} token={settings.token} onChange={setTracks} />}
        {tab === 'settings' && (
          <SettingsScreen
            settings={settings}
            onSettings={changeSettings}
            onImported={() => void reload()}
          />
        )}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab${tab === t.id ? ' tab-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="tab-icon">
              {t.icon}
              {t.id === 'pending' && waiting > 0 && <span className="tab-badge">{waiting}</span>}
            </span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
