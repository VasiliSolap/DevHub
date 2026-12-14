import { useMemo, useState } from 'react'
import type { PromptTemplate } from '../types'
import { uid } from '../types'
import { saveTemplates } from '../store'

interface Props {
  templates: PromptTemplate[]
  onChange: (next: PromptTemplate[]) => void
}

function varsOf(body: string): string[] {
  const out: string[] = []
  for (const m of body.matchAll(/\{([^{}]+)\}/g)) {
    if (!out.includes(m[1])) out.push(m[1])
  }
  return out
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    document.body.removeChild(ta)
    return ok
  }
}

export default function Launch({ templates, onChange }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState<PromptTemplate | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')

  const sorted = useMemo(
    () => [...templates].sort((a, b) => b.uses - a.uses),
    [templates],
  )
  const selected = templates.find((t) => t.id === selectedId) ?? null
  const vars = selected ? varsOf(selected.body) : []
  const filled = selected
    ? selected.body.replace(/\{([^{}]+)\}/g, (_, name: string) => values[name]?.trim() || `{${name}}`)
    : ''

  const persist = (next: PromptTemplate[]) => {
    onChange(next)
    void saveTemplates(next)
  }

  const doCopy = async () => {
    if (!selected) return
    const ok = await copyText(filled)
    setCopied(ok ? 'Скопировано! Вставьте в Claude Code.' : 'Не удалось скопировать автоматически — скопируйте текст вручную.')
    if (ok) {
      persist(templates.map((t) => (t.id === selected.id ? { ...t, uses: t.uses + 1 } : t)))
    }
  }

  const saveEdit = () => {
    if (!editing) return
    if (editing.id === 'new') {
      persist([...templates, { id: uid(), title: newTitle.trim() || 'Без названия', body: newBody, uses: 0 }])
    } else {
      persist(templates.map((t) => (t.id === editing.id ? { ...t, title: newTitle, body: newBody } : t)))
    }
    setEditing(null)
  }

  const startEdit = (t: PromptTemplate | null) => {
    setEditing(t ?? { id: 'new', title: '', body: '', uses: 0 })
    setNewTitle(t?.title ?? '')
    setNewBody(t?.body ?? '')
  }

  const remove = (id: string) => {
    persist(templates.filter((t) => t.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  return (
    <div className="screen">
      <h1>Запуск</h1>
      <p className="hint">Шаблоны промптов. Заполните поля — и копируйте в Claude.</p>

      {sorted.map((t) => (
        <div key={t.id} className={`card${t.id === selectedId ? ' card-selected' : ''}`}>
          <button
            className="card-main"
            onClick={() => {
              setSelectedId(t.id === selectedId ? null : t.id)
              setValues({})
              setCopied('')
            }}
          >
            <strong>{t.title}</strong>
            <span className="meta">использований: {t.uses}</span>
          </button>
          <p className="question">{t.body}</p>
          <div className="row">
            <button className="btn" onClick={() => startEdit(t)}>
              Изменить
            </button>
            <button className="btn btn-danger" onClick={() => remove(t.id)}>
              Удалить
            </button>
          </div>
        </div>
      ))}

      <button className="btn btn-primary btn-big" onClick={() => startEdit(null)}>
        + Новый шаблон
      </button>

      {selected && (
        <div className="card form">
          <h2>{selected.title}</h2>
          {vars.length === 0 && <p className="hint">Переменных нет — можно сразу копировать.</p>}
          {vars.map((v) => (
            <label key={v}>
              {v}
              <input
                value={values[v] ?? ''}
                onChange={(e) => setValues({ ...values, [v]: e.target.value })}
                placeholder={`{${v}}`}
              />
            </label>
          ))}
          <p className="preview">{filled}</p>
          <button className="btn btn-primary btn-big" onClick={() => void doCopy()}>
            📋 Скопировать
          </button>
          {copied && <p className="hint">{copied}</p>}
        </div>
      )}

      {editing && (
        <div className="card form">
          <h2>{editing.id === 'new' ? 'Новый шаблон' : 'Редактирование'}</h2>
          <label>
            Название
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          </label>
          <label>
            Текст (переменные в {'{фигурных скобках}'})
            <textarea value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={4} />
          </label>
          <div className="row">
            <button className="btn btn-primary grow" onClick={saveEdit}>
              Сохранить
            </button>
            <button className="btn grow" onClick={() => setEditing(null)}>
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
