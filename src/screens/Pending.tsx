import { useState } from 'react'
import type { Decision, DecisionStatus } from '../types'
import { uid } from '../types'

const STATUS_LABEL: Record<DecisionStatus, string> = {
  waiting: 'Ждёт меня',
  answered: 'Ответил',
  closed: 'Закрыто',
}

const DAY = 24 * 3600 * 1000

interface Props {
  decisions: Decision[]
  onChange: (next: Decision[]) => void
}

export default function Pending({ decisions, onChange }: Props) {
  const [project, setProject] = useState('')
  const [question, setQuestion] = useState('')
  const [url, setUrl] = useState('')
  const [clipMsg, setClipMsg] = useState('')

  const add = (p: string, q: string, u: string) => {
    if (!q.trim() && !u.trim()) return
    onChange([
      {
        id: uid(),
        project: p.trim() || 'Без проекта',
        question: q.trim(),
        url: u.trim(),
        createdAt: Date.now(),
        status: 'waiting',
      },
      ...decisions,
    ])
  }

  const addManual = () => {
    add(project, question, url)
    setProject('')
    setQuestion('')
    setUrl('')
  }

  const addFromClipboard = async () => {
    setClipMsg('')
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setClipMsg('Буфер обмена пуст.')
        return
      }
      const m = text.match(/https?:\/\/\S+/)
      const foundUrl = m ? m[0] : ''
      const rest = text.replace(foundUrl, '').trim()
      add('', rest || text.trim(), foundUrl)
      setClipMsg('Добавлено из буфера обмена.')
    } catch {
      setClipMsg('Нет доступа к буферу обмена. Вставьте текст в поля ниже вручную.')
    }
  }

  const setStatus = (id: string, status: DecisionStatus) =>
    onChange(decisions.map((d) => (d.id === id ? { ...d, status } : d)))
  const remove = (id: string) => onChange(decisions.filter((d) => d.id !== id))

  const sorted = [...decisions].sort((a, b) => {
    const rank = (s: DecisionStatus) => (s === 'waiting' ? 0 : s === 'answered' ? 1 : 2)
    return rank(a.status) - rank(b.status) || b.createdAt - a.createdAt
  })

  return (
    <div className="screen">
      <h1>Висит</h1>
      <p className="hint">Вопросы из сессий Claude Code, которые ждут вашего решения.</p>

      <button className="btn btn-primary btn-big" onClick={addFromClipboard}>
        📋 Вставить из буфера обмена
      </button>
      {clipMsg && <p className="hint">{clipMsg}</p>}

      <div className="card form">
        <label>
          Проект
          <input value={project} onChange={(e) => setProject(e.target.value)} placeholder="Например, claude-video" />
        </label>
        <label>
          Вопрос
          <textarea value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Что спрашивает сессия?" rows={3} />
        </label>
        <label>
          Ссылка на сессию
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" inputMode="url" />
        </label>
        <button className="btn btn-primary" onClick={addManual}>
          Добавить
        </button>
      </div>

      {sorted.length === 0 && <p className="empty">Ничего не висит. 🎉</p>}
      {sorted.map((d) => {
        const stale = d.status === 'waiting' && Date.now() - d.createdAt > 3 * DAY
        return (
          <div key={d.id} className={`card decision${stale ? ' stale' : ''}`}>
            <div className="card-head">
              <strong>{d.project}</strong>
              <span className={`badge badge-${d.status}`}>{STATUS_LABEL[d.status]}</span>
            </div>
            <p className="question">{d.question || '—'}</p>
            <p className="meta">
              {new Date(d.createdAt).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
              })}
              {stale ? ' · висит больше 3 дней!' : ''}
            </p>
            {d.url && (
              <a className="btn btn-link" href={d.url} target="_blank" rel="noreferrer">
                Открыть сессию ↗
              </a>
            )}
            <div className="row">
              {d.status !== 'answered' && (
                <button className="btn" onClick={() => setStatus(d.id, 'answered')}>
                  Ответил
                </button>
              )}
              {d.status !== 'closed' && (
                <button className="btn" onClick={() => setStatus(d.id, 'closed')}>
                  Закрыть
                </button>
              )}
              {d.status !== 'waiting' && (
                <button className="btn" onClick={() => setStatus(d.id, 'waiting')}>
                  Вернуть
                </button>
              )}
              <button className="btn btn-danger" onClick={() => remove(d.id)}>
                Удалить
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
