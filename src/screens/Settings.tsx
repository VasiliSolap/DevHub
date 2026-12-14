import { useRef, useState } from 'react'
import type { Settings as SettingsType } from '../types'
import { saveSettings, exportAll, importAll, type ExportData } from '../store'
import { checkToken } from '../github'

interface Props {
  settings: SettingsType
  onSettings: (s: SettingsType) => void
  onImported: () => void
}

export default function SettingsScreen({ settings, onSettings, onImported }: Props) {
  const [tokenMsg, setTokenMsg] = useState('')
  const [checking, setChecking] = useState(false)
  const [newRepo, setNewRepo] = useState('')
  const [ioMsg, setIoMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const persist = (next: SettingsType) => {
    onSettings(next)
    void saveSettings(next)
  }

  const verify = async () => {
    setChecking(true)
    setTokenMsg('')
    try {
      const login = await checkToken(settings.token)
      setTokenMsg(`✅ Токен работает. Аккаунт: ${login}`)
    } catch (e) {
      setTokenMsg(`❌ ${e instanceof Error ? e.message : 'Ошибка проверки'}`)
    }
    setChecking(false)
  }

  const addRepo = () => {
    const r = newRepo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '')
    if (!r || settings.repos.includes(r)) return
    persist({ ...settings, repos: [...settings.repos, r] })
    setNewRepo('')
  }
  const removeRepo = (r: string) =>
    persist({ ...settings, repos: settings.repos.filter((x) => x !== r) })

  const doExport = async () => {
    const data = await exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `devhub-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setIoMsg('Файл экспорта скачан.')
  }

  const doImport = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as ExportData
      await importAll(data)
      setIoMsg('✅ Данные импортированы.')
      onImported()
    } catch (e) {
      setIoMsg(`❌ Не удалось импортировать: ${e instanceof Error ? e.message : 'ошибка файла'}`)
    }
  }

  return (
    <div className="screen">
      <h1>Настройки</h1>

      <div className="card form">
        <h2>GitHub-токен</h2>
        <p className="hint">
          Fine-grained personal access token, только чтение (Contents и Metadata) для нужных
          репозиториев. Хранится только на этом устройстве и отправляется только на
          api.github.com.
        </p>
        <label>
          Токен
          <input
            type="password"
            value={settings.token}
            onChange={(e) => persist({ ...settings, token: e.target.value })}
            placeholder="github_pat_…"
            autoComplete="off"
          />
        </label>
        <button className="btn btn-primary" onClick={() => void verify()} disabled={checking || !settings.token}>
          {checking ? 'Проверяю…' : 'Проверить'}
        </button>
        {tokenMsg && <p className="hint">{tokenMsg}</p>}
      </div>

      <div className="card form">
        <h2>Отслеживаемые репозитории</h2>
        {settings.repos.map((r) => (
          <div key={r} className="repo-row">
            <span>{r}</span>
            <button className="btn btn-danger btn-small" onClick={() => removeRepo(r)}>
              Убрать
            </button>
          </div>
        ))}
        <label>
          Добавить (owner/repo)
          <input
            value={newRepo}
            onChange={(e) => setNewRepo(e.target.value)}
            placeholder="VasiliSolap/мой-репо"
          />
        </label>
        <button className="btn btn-primary" onClick={addRepo}>
          Добавить репозиторий
        </button>
      </div>

      <div className="card form">
        <h2>Экспорт и импорт</h2>
        <p className="hint">Все данные DevHub (включая токен) одним JSON-файлом.</p>
        <div className="row">
          <button className="btn btn-primary grow" onClick={() => void doExport()}>
            ⬇ Экспорт в JSON
          </button>
          <button className="btn grow" onClick={() => fileRef.current?.click()}>
            ⬆ Импорт из JSON
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void doImport(f)
            e.target.value = ''
          }}
        />
        {ioMsg && <p className="hint">{ioMsg}</p>}
      </div>
    </div>
  )
}
