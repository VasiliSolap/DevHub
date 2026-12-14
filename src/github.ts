import type { BranchInfo } from './types'

const API = 'https://api.github.com'
const MEDIA_EXT = ['.mp4', '.gif', '.stl', '.3mf']

export class GhError extends Error {}

function headers(token: string): Record<string, string> {
  const h: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

async function gh<T>(path: string, token: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API}${path}`, { headers: headers(token) })
  } catch {
    throw new GhError('Нет сети. Проверьте подключение к интернету.')
  }
  if (res.status === 401) {
    throw new GhError('Токен недействителен (ошибка 401). Проверьте токен в настройках.')
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining')
    const reset = res.headers.get('x-ratelimit-reset')
    if (remaining === '0' || res.status === 429) {
      const when = reset
        ? new Date(Number(reset) * 1000).toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'позже'
      throw new GhError(
        `Превышен лимит запросов GitHub. Лимит обновится в ${when}. Попробуйте позже.`,
      )
    }
    throw new GhError('Доступ запрещён (ошибка 403). У токена не хватает прав на этот репозиторий.')
  }
  if (res.status === 404) {
    throw new GhError('Не найдено (ошибка 404). Проверьте имя репозитория и доступ токена к нему.')
  }
  if (!res.ok) {
    throw new GhError(`Ошибка GitHub API: ${res.status}. Попробуйте ещё раз.`)
  }
  return (await res.json()) as T
}

export async function checkToken(token: string): Promise<string> {
  const me = await gh<{ login: string }>('/user', token)
  return me.login
}

interface GhBranch {
  name: string
  commit: { sha: string }
}
interface GhRepo {
  default_branch: string
}
interface GhCompare {
  ahead_by: number
  commits: { commit: { message: string; author: { date: string } } }[]
  files?: { filename: string }[]
}

/** Ветки claude/* по одному репозиторию: дата/сообщение последнего коммита, ahead от базовой ветки, медиа-файлы. */
export async function fetchRepoBranches(repo: string, token: string): Promise<BranchInfo[]> {
  const info = await gh<GhRepo>(`/repos/${repo}`, token)
  const base = info.default_branch || 'main'
  const branches = await gh<GhBranch[]>(`/repos/${repo}/branches?per_page=100`, token)
  const claudeBranches = branches.filter((b) => b.name.startsWith('claude/'))
  const out: BranchInfo[] = []
  for (const b of claudeBranches) {
    try {
      const cmp = await gh<GhCompare>(
        `/repos/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(b.name)}`,
        token,
      )
      const last = cmp.commits[cmp.commits.length - 1]
      const media = (cmp.files ?? []).some((f) =>
        MEDIA_EXT.some((ext) => f.filename.toLowerCase().endsWith(ext)),
      )
      out.push({
        repo,
        name: b.name,
        date: last?.commit.author.date ?? '',
        message: (last?.commit.message ?? '').split('\n')[0],
        ahead: cmp.ahead_by,
        media,
        url: `https://github.com/${repo}/tree/${encodeURIComponent(b.name)}`,
      })
    } catch {
      out.push({
        repo,
        name: b.name,
        date: '',
        message: 'Не удалось получить детали коммита',
        ahead: 0,
        media: false,
        url: `https://github.com/${repo}/tree/${encodeURIComponent(b.name)}`,
      })
    }
  }
  return out
}

export async function fetchAllBranches(
  repos: string[],
  token: string,
  onError: (repo: string, message: string) => void,
): Promise<BranchInfo[]> {
  const all: BranchInfo[] = []
  for (const repo of repos) {
    try {
      all.push(...(await fetchRepoBranches(repo, token)))
    } catch (e) {
      onError(repo, e instanceof Error ? e.message : 'Неизвестная ошибка')
    }
  }
  all.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  return all
}

/** Число коммитов за последние 7 дней в репозитории. */
export async function commitsLastWeek(repo: string, token: string): Promise<number> {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()
  const commits = await gh<unknown[]>(
    `/repos/${repo}/commits?since=${encodeURIComponent(since)}&per_page=100`,
    token,
  )
  return commits.length
}
