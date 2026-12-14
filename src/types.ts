export type DecisionStatus = 'waiting' | 'answered' | 'closed'

export interface Decision {
  id: string
  project: string
  question: string
  url: string
  createdAt: number
  status: DecisionStatus
}

export interface PromptTemplate {
  id: string
  title: string
  body: string
  uses: number
}

export interface StudyTrack {
  id: string
  name: string
  total: number
  done: number
  repo: string
  activity: string[] // даты активности 'YYYY-MM-DD'
}

export interface Settings {
  token: string
  repos: string[]
  hiddenBranches: string[] // ключи вида 'owner/repo@branch'
}

export interface BranchInfo {
  repo: string
  name: string
  date: string
  message: string
  ahead: number
  media: boolean
  url: string
}

export interface BranchCache {
  at: number
  data: BranchInfo[]
}

export const DEFAULT_REPOS = [
  'VasiliSolap/claude-video',
  'VasiliSolap/advertising-black-hole',
  'VasiliSolap/samurai',
  'VasiliSolap/trading-',
  'VasiliSolap/ColorGame',
  'VasiliSolap/todo-list',
  'VasiliSolap/react-curriculum-v4-exercises',
  'Code-the-Dream-School/summer-26-py-practicum-team3',
]

export const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export const todayStr = (d = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Сtрик: подряд идущие дни активности, заканчивающиеся сегодня или вчера. */
export function calcStreak(activity: string[]): number {
  const set = new Set(activity)
  let streak = 0
  const d = new Date()
  if (!set.has(todayStr(d))) d.setDate(d.getDate() - 1)
  while (set.has(todayStr(d))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}
