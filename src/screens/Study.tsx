import { useEffect, useState } from 'react'
import type { StudyTrack } from '../types'
import { calcStreak, todayStr, uid } from '../types'
import { saveTracks } from '../store'
import { commitsLastWeek } from '../github'

interface Props {
  tracks: StudyTrack[]
  token: string
  onChange: (next: StudyTrack[]) => void
}

export default function Study({ tracks, token, onChange }: Props) {
  const [weekCommits, setWeekCommits] = useState<Record<string, number | string>>({})
  const [newName, setNewName] = useState('')

  const persist = (next: StudyTrack[]) => {
    onChange(next)
    void saveTracks(next)
  }

  const plusOne = (id: string) =>
    persist(
      tracks.map((t) => {
        if (t.id !== id) return t
        const today = todayStr()
        return {
          ...t,
          done: Math.min(t.done + 1, t.total),
          activity: t.activity.includes(today) ? t.activity : [...t.activity, today],
        }
      }),
    )

  const setTotal = (id: string, total: number) =>
    persist(tracks.map((t) => (t.id === id ? { ...t, total: Math.max(1, total || 1) } : t)))
  const setRepo = (id: string, repo: string) =>
    persist(tracks.map((t) => (t.id === id ? { ...t, repo } : t)))
  const remove = (id: string) => persist(tracks.filter((t) => t.id !== id))
  const addTrack = () => {
    if (!newName.trim()) return
    persist([
      ...tracks,
      { id: uid(), name: newName.trim(), total: 100, done: 0, repo: '', activity: [] },
    ])
    setNewName('')
  }

  useEffect(() => {
    let alive = true
    const repos = [...new Set(tracks.map((t) => t.repo).filter(Boolean))]
    repos.forEach((repo) => {
      commitsLastWeek(repo, token)
        .then((n) => {
          if (alive) setWeekCommits((prev) => ({ ...prev, [repo]: n }))
        })
        .catch((e: Error) => {
          if (alive) setWeekCommits((prev) => ({ ...prev, [repo]: e.message }))
        })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks.map((t) => t.repo).join(','), token])

  return (
    <div className="screen">
      <h1>Учёба</h1>
      <p className="hint">Курсы и треки. Кнопка «+1 задача» двигает прогресс и держит стрик.</p>

      {tracks.map((t) => {
        const pct = t.total > 0 ? Math.round((t.done / t.total) * 100) : 0
        const streak = calcStreak(t.activity)
        const week = t.repo ? weekCommits[t.repo] : undefined
        return (
          <div key={t.id} className="card">
            <div className="card-head">
              <strong>{t.name}</strong>
              <span className="badge badge-streak">🔥 стрик: {streak} дн.</span>
            </div>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${pct}%` }} />
            </div>
            <p className="meta">
              {t.done} из {t.total} задач · {pct}%
              {t.repo && week !== undefined
                ? typeof week === 'number'
                  ? ` · коммитов за неделю в репозитории: ${week}`
                  : ` · GitHub: ${week}`
                : ''}
            </p>
            <button className="btn btn-primary btn-big" onClick={() => plusOne(t.id)}>
              +1 задача
            </button>
            <div className="row">
              <label className="mini">
                Всего задач
                <input
                  type="number"
                  min={1}
                  value={t.total}
                  onChange={(e) => setTotal(t.id, Number(e.target.value))}
                />
              </label>
              <button className="btn btn-danger" onClick={() => remove(t.id)}>
                Удалить
              </button>
            </div>
            <label className="mini">
              Учебный репозиторий (owner/repo)
              <input
                value={t.repo}
                onChange={(e) => setRepo(t.id, e.target.value)}
                placeholder="Например, VasiliSolap/todo-list"
              />
            </label>
          </div>
        )
      })}

      <div className="card form">
        <label>
          Новый трек
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Название курса"
          />
        </label>
        <button className="btn btn-primary" onClick={addTrack}>
          Добавить трек
        </button>
      </div>
    </div>
  )
}
