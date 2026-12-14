import { useCallback, useEffect, useRef, useState } from 'react'
import type { BranchInfo, Settings } from '../types'
import { loadBranchCache, saveBranchCache } from '../store'
import { fetchAllBranches } from '../github'

interface Props {
  settings: Settings
  onSettings: (s: Settings) => void
}

export default function Branches({ settings, onSettings }: Props) {
  const [branches, setBranches] = useState<BranchInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [mediaOnly, setMediaOnly] = useState(false)
  const [cacheAt, setCacheAt] = useState<number | null>(null)
  const [pull, setPull] = useState(0)
  const touchY = useRef<number | null>(null)

  useEffect(() => {
    loadBranchCache().then((c) => {
      if (c) {
        setBranches(c.data)
        setCacheAt(c.at)
      }
    })
  }, [])

  const refresh = useCallback(async () => {
    if (loading) return
    setLoading(true)
    setErrors([])
    const errs: string[] = []
    const data = await fetchAllBranches(settings.repos, settings.token, (repo, msg) =>
      errs.push(`${repo}: ${msg}`),
    )
    setErrors(errs)
    if (data.length > 0 || errs.length === 0) {
      setBranches(data)
      const at = Date.now()
      setCacheAt(at)
      await saveBranchCache({ at, data })
    }
    setLoading(false)
  }, [loading, settings.repos, settings.token])

  const key = (b: BranchInfo) => `${b.repo}@${b.name}`
  const hide = (b: BranchInfo) =>
    onSettings({ ...settings, hiddenBranches: [...settings.hiddenBranches, key(b)] })
  const unhideAll = () => onSettings({ ...settings, hiddenBranches: [] })

  const visible = branches.filter(
    (b) => !settings.hiddenBranches.includes(key(b)) && (!mediaOnly || b.media),
  )

  const onTouchStart = (e: React.TouchEvent) => {
    touchY.current = window.scrollY <= 0 ? e.touches[0].clientY : null
  }
  const onTouchMove = (e: React.TouchEvent) => {
    if (touchY.current === null) return
    setPull(Math.max(0, Math.min(90, e.touches[0].clientY - touchY.current)))
  }
  const onTouchEnd = () => {
    if (pull > 65) void refresh()
    setPull(0)
    touchY.current = null
  }

  return (
    <div
      className="screen"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <h1>Ветки</h1>
      <p className="hint">
        Несмерженные ветки <code>claude/*</code> в отслеживаемых репозиториях.
        {cacheAt
          ? ` Данные от ${new Date(cacheAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (кэш для офлайна).`
          : ''}
      </p>
      {pull > 10 && <p className="pull-hint">{pull > 65 ? 'Отпустите, чтобы обновить' : 'Потяните вниз, чтобы обновить'} ↓</p>}

      <div className="row">
        <button className="btn btn-primary grow" onClick={() => void refresh()} disabled={loading}>
          {loading ? 'Обновляю…' : '↻ Обновить'}
        </button>
        <button
          className={`btn grow${mediaOnly ? ' btn-active' : ''}`}
          onClick={() => setMediaOnly(!mediaOnly)}
        >
          🎬 Медиа
        </button>
      </div>
      {!settings.token && (
        <p className="warn">Токен не задан: GitHub ограничивает анонимные запросы. Добавьте токен в «Настройках».</p>
      )}
      {errors.map((e, i) => (
        <p key={i} className="error">
          {e}
        </p>
      ))}

      {visible.length === 0 && !loading && (
        <p className="empty">
          {branches.length === 0
            ? 'Пока нет данных. Нажмите «Обновить».'
            : 'Веток по фильтру нет.'}
        </p>
      )}
      {visible.map((b) => (
        <div key={key(b)} className="card">
          <div className="card-head">
            <strong>{b.repo.split('/')[1] ?? b.repo}</strong>
            {b.media && <span className="badge badge-media">медиа</span>}
          </div>
          <p className="branch-name">{b.name}</p>
          <p className="question">{b.message || '—'}</p>
          <p className="meta">
            {b.date
              ? new Date(b.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
              : 'дата неизвестна'}{' '}
            · коммитов впереди основной ветки: {b.ahead}
          </p>
          <div className="row">
            <a className="btn btn-link grow" href={b.url} target="_blank" rel="noreferrer">
              Открыть на GitHub
            </a>
            <a
              className="btn btn-link grow"
              href={`https://github.com/${b.repo}/compare/main...${encodeURIComponent(b.name)}?expand=1`}
              target="_blank"
              rel="noreferrer"
            >
              Создать PR
            </a>
            <button className="btn" onClick={() => hide(b)}>
              Скрыть
            </button>
          </div>
        </div>
      ))}
      {settings.hiddenBranches.length > 0 && (
        <button className="btn btn-ghost" onClick={unhideAll}>
          Показать скрытые ({settings.hiddenBranches.length})
        </button>
      )}
    </div>
  )
}
