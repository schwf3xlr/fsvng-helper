// Один раз после обновления: что изменилось и поле для статика, которого раньше не было
import { useState } from 'react'
import { activeProfile, isFullStatic, NEWS_REV, type Profile } from '../../../shared/settings'
import { useSettings, useStore } from '../common/store'
import { Emblem } from '../common/ui'
import { StaticField } from './SettingsPage'

export function News() {
  const settings = useSettings()
  const version = useStore((s) => s.app!.version)
  const patchSettings = useStore((s) => s.patchSettings)
  const [profile, setProfile] = useState<Profile>(() => activeProfile(settings))
  // Если настройки не сохранятся, окно всё равно закроется и вернётся при следующем запуске
  const [closed, setClosed] = useState(false)
  const [askStatic] = useState(() => !isFullStatic(profile.staticId))
  if (closed) return null

  const ready = isFullStatic(profile.staticId)
  const others = settings.profiles.filter((p) => p.id !== profile.id && !isFullStatic(p.staticId)).length

  const close = (save: boolean) => {
    setClosed(true)
    patchSettings((s) => ({
      ...s,
      profiles: save ? s.profiles.map((p) => (p.id === profile.id ? { ...p, staticId: profile.staticId } : p)) : s.profiles,
      seenNews: NEWS_REV
    }))
  }

  return (
    <div className="modal-backdrop">
      <section className="modal modal-onb" role="dialog" aria-label="Что нового">
        <header className="onb-head">
          <Emblem size={40} />
          <div>
            <h2 className="modal-title">Хелпер обновился</h2>
            <span className="hint">Версия {version}</span>
          </div>
        </header>

        <ul className="news-list">
          <li>
            <b>Новый вид</b>
            Разделы теперь в верхней строке, цвет меняется в «Настройки → Вид».
          </li>
          <li>
            <b>Законы на 27.12.2026</b>
            Памятки, алгоритмы и «Права задержанного» исправлены по действующим законам. То, что вы меняли сами, осталось как было.
          </li>
          <li>
            <b>Лицензии на оружие</b>
            Алгоритмы выдачи и изъятия видны со звания «Майор полиции».
          </li>
        </ul>

        {askStatic && (
          <div>
            <p className="modal-text" style={{ marginBottom: 12 }}>
              <b>Укажите свой статический ID.</b> Номер жетона в отыгровках теперь берётся из него.
              {others > 0 && ' Для остальных профилей он указывается в «Настройки → Профиль».'}
            </p>
            <StaticField profile={profile} onChange={(patch) => setProfile((p) => ({ ...p, ...patch }))} />
          </div>
        )}

        <footer className="modal-foot">
          <span className="grow" />
          {askStatic && (
            <button type="button" className="btn btn-ghost" onClick={() => close(false)}>
              Указать позже
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={askStatic && !ready} onClick={() => close(askStatic)}>
            {askStatic ? 'Сохранить' : 'Понятно'}
          </button>
        </footer>
      </section>
    </div>
  )
}
