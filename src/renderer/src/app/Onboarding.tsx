// Первая настройка за минуту: профиль, режим экрана игры, главные клавиши
import { useState } from 'react'
import { activeProfile, type Profile } from '../../../shared/settings'
import { api, useSettings, useStore } from '../common/store'
import { Alert, Emblem, Kbd } from '../common/ui'
import { ProfileFields } from './SettingsPage'

const STEPS = ['Профиль', 'Игра', 'Клавиши']

export function Onboarding() {
  const settings = useSettings()
  const game = useStore((s) => s.app!.game)
  const elevated = useStore((s) => s.app!.elevated)
  const patchSettings = useStore((s) => s.patchSettings)
  const [step, setStep] = useState(0)
  const [profile, setProfile] = useState<Profile>(() => activeProfile(settings))

  const finish = () =>
    patchSettings((s) => ({
      ...s,
      profiles: s.profiles.map((p) => (p.id === profile.id ? profile : p)),
      onboarded: true
    }))

  const binds = settings.binds.filter((b) => b.hotkey).slice(0, 10)
  const hk = settings.hotkeys

  return (
    <div className="modal-backdrop">
      <section className="modal modal-onb" role="dialog" aria-label="Первая настройка">
        <header className="onb-head">
          <Emblem size={40} />
          <div>
            <h2 className="modal-title">Настроим хелпер</h2>
            <span className="hint">
              Шаг {step + 1} из {STEPS.length}: {STEPS[step].toLowerCase()}
            </span>
          </div>
        </header>
        <div className="onb-steps" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={i <= step ? 'is-on' : ''} />
          ))}
        </div>

        {step === 0 && (
          <>
            <p className="modal-text">
              Эти данные подставляются в отыгровки: жетон, представление, удостоверение. Изменить можно в настройках.
            </p>
            <ProfileFields profile={profile} onChange={(patch) => setProfile((p) => ({ ...p, ...patch }))} />
          </>
        )}

        {step === 1 && (
          <>
            <p className="modal-text">
              В GTA V откройте «Настройки → Графика → Режим экрана» и поставьте <b>«Оконный без рамки»</b>. Поверх
              полноэкранного режима никакие окна не видны — ни панель, ни уведомления.
            </p>
            <div className="set-group">
              <div className="set-row">
                <span className={`dot${elevated ? ' ok' : ' warn'}`} />
                <span className="set-label">{elevated ? 'Права администратора есть' : 'Нет прав администратора'}</span>
                {!elevated && (
                  <button type="button" className="btn btn-sm" onClick={() => api.restartAsAdmin()}>
                    Перезапустить с правами
                  </button>
                )}
              </div>
              <div className="set-row">
                <span className={`dot${game.active ? ' ok' : ''}`} />
                <span className="set-label">
                  {game.active ? 'GTA найдена — всё готово' : 'Запустите GTA и переключитесь на неё — точка станет зелёной'}
                  {!game.active && game.foregroundExe && (
                    <small>Сейчас активно: {game.foregroundExe}. Если это игра — впишите имя в «Настройки → Игра».</small>
                  )}
                </span>
              </div>
            </div>
            {game.fullscreenSeen && <Alert>Игра сейчас в полноэкранном режиме — переключите на «Оконный без рамки».</Alert>}
          </>
        )}

        {step === 2 && (
          <>
            <div className="key-table">
              {hk.panel && (
                <>
                  <Kbd>{hk.panel}</Kbd>
                  <span>Панель в игре: избранные памятки, поиск статьи, алгоритм. Клики идут в игру.</span>
                </>
              )}
              {hk.interact && (
                <>
                  <Kbd>{hk.interact}</Kbd>
                  <span>Управлять панелью мышью и клавиатурой. Esc — обратно в игру.</span>
                </>
              )}
              {hk.window && (
                <>
                  <Kbd>{hk.window}</Kbd>
                  <span>Это большое окно — настройки, законы, редактор отыгровок.</span>
                </>
              )}
              {hk.stop && (
                <>
                  <Kbd>{hk.stop}</Kbd>
                  <span>Остановить отыгровку на полпути.</span>
                </>
              )}
              {binds.map((b) => (
                <span key={b.id} style={{ display: 'contents' }}>
                  <Kbd>{b.hotkey}</Kbd>
                  <span>{b.name}</span>
                </span>
              ))}
            </div>
            <p className="hint">
              Все клавиши меняются в «Настройках» и в редакторе отыгровок. Проверить отыгровки без игры можно в тестовом режиме
              — они напечатаются, например, в Блокнот.
            </p>
          </>
        )}

        <footer className="modal-foot">
          {step > 0 && (
            <button type="button" className="btn" onClick={() => setStep((s) => s - 1)}>
              Назад
            </button>
          )}
          <span className="grow" />
          {step === 0 && (
            <button type="button" className="btn btn-ghost" onClick={finish}>
              Пропустить
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>
              Далее
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={finish}>
              Готово
            </button>
          )}
        </footer>
      </section>
    </div>
  )
}
