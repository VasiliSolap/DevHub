import { get, set } from 'idb-keyval'
import type {
  BranchCache,
  Decision,
  PromptTemplate,
  Settings,
  StudyTrack,
} from './types'
import { DEFAULT_REPOS, uid } from './types'

const K = {
  decisions: 'devhub:decisions',
  templates: 'devhub:templates',
  tracks: 'devhub:tracks',
  settings: 'devhub:settings',
  branchCache: 'devhub:branchCache',
} as const

export async function loadDecisions(): Promise<Decision[]> {
  return (await get<Decision[]>(K.decisions)) ?? []
}
export async function saveDecisions(v: Decision[]) {
  await set(K.decisions, v)
}

export const STARTER_TEMPLATES: Omit<PromptTemplate, 'id' | 'uses'>[] = [
  {
    title: 'Продолжить работу в репозитории',
    body: 'Продолжи из STATE.md в репо {repo}, сначала покажи план',
  },
  {
    title: 'Вертикальный ролик',
    body: 'Сделай вертикальный ролик 9:16, {длительность} с, тема: {тема}, сохрани в {repo}/{папка} и запушь',
  },
  {
    title: 'Проверка торговой стратегии',
    body: 'Проверь торговую стратегию {описание} на исторических данных, дай метрики и риски',
  },
  {
    title: 'Разбор репозитория',
    body: 'Разбери репозиторий {url}: что это, стоит ли ставить, как запустить',
  },
  {
    title: '3D-модель для Bambu Lab',
    body: '3D-модель для Bambu Lab: {что}, размер {мм}, экспорт STL',
  },
]

export async function loadTemplates(): Promise<PromptTemplate[]> {
  const saved = await get<PromptTemplate[]>(K.templates)
  if (saved) return saved
  const fresh = STARTER_TEMPLATES.map((t) => ({ ...t, id: uid(), uses: 0 }))
  await set(K.templates, fresh)
  return fresh
}
export async function saveTemplates(v: PromptTemplate[]) {
  await set(K.templates, v)
}

export const DEFAULT_TRACKS: Omit<StudyTrack, 'id'>[] = [
  {
    name: 'React curriculum',
    total: 100,
    done: 0,
    repo: 'VasiliSolap/react-curriculum-v4-exercises',
    activity: [],
  },
  {
    name: 'Python practicum',
    total: 100,
    done: 0,
    repo: 'Code-the-Dream-School/summer-26-py-practicum-team3',
    activity: [],
  },
  { name: 'LeetCode', total: 100, done: 0, repo: '', activity: [] },
]

export async function loadTracks(): Promise<StudyTrack[]> {
  const saved = await get<StudyTrack[]>(K.tracks)
  if (saved) return saved
  const fresh = DEFAULT_TRACKS.map((t) => ({ ...t, id: uid() }))
  await set(K.tracks, fresh)
  return fresh
}
export async function saveTracks(v: StudyTrack[]) {
  await set(K.tracks, v)
}

export async function loadSettings(): Promise<Settings> {
  const saved = await get<Settings>(K.settings)
  if (saved) return saved
  return { token: '', repos: [...DEFAULT_REPOS], hiddenBranches: [] }
}
export async function saveSettings(v: Settings) {
  await set(K.settings, v)
}

export async function loadBranchCache(): Promise<BranchCache | null> {
  return (await get<BranchCache>(K.branchCache)) ?? null
}
export async function saveBranchCache(v: BranchCache) {
  await set(K.branchCache, v)
}

export interface ExportData {
  app: 'DevHub'
  version: 1
  decisions: Decision[]
  templates: PromptTemplate[]
  tracks: StudyTrack[]
  settings: Settings
}

export async function exportAll(): Promise<ExportData> {
  const [decisions, templates, tracks, settings] = await Promise.all([
    loadDecisions(),
    loadTemplates(),
    loadTracks(),
    loadSettings(),
  ])
  return { app: 'DevHub', version: 1, decisions, templates, tracks, settings }
}

export async function importAll(data: ExportData) {
  if (!data || data.app !== 'DevHub') throw new Error('Это не файл экспорта DevHub')
  await Promise.all([
    set(K.decisions, data.decisions ?? []),
    set(K.templates, data.templates ?? []),
    set(K.tracks, data.tracks ?? []),
    set(K.settings, data.settings ?? { token: '', repos: [...DEFAULT_REPOS], hiddenBranches: [] }),
  ])
}
