import { useEffect } from 'react'
import type { TabId } from '../../../shared/api'
import { activeProfile, badgeNumber, HOTKEY_ACTIONS, newsPending, reservedKeyNote } from '../../../shared/settings'
import { AskHost, Popover, Tooltips } from '../common/popups'
import { api, useStore } from '../common/store'
import { Alert, Emblem, Icon, Kbd, SwitchRow, type IconName } from '../common/ui'
import { BindsPage } from './BindsPage'
import { ChecklistsPage } from './ChecklistsPage'
import { LawsPage } from './LawsPage'
import { MemosPage } from './MemosPage'
import { News } from './News'
import { Onboarding } from './Onboarding'
import { SettingsPage } from './SettingsPage'

const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'binds', label: 'Отыгровки', icon: 'chat' },
  { id: 'memos', label: 'Памятки', icon: 'memo' },
  { id: 'laws', label: 'Законы', icon: 'law' },
  { id: 'checklists', label: 'Алгоритмы', icon: 'checklist' },
  { id: 'settings', label: 'Настройки', icon: 'sliders' }
]

export function App() {
  const app = useStore((s) => s.app)
  const tab = useStore((s) => s.tab)

  useEffect(() => {
    void useStore.getState().init()
  }, [])

  if (!app) return <div className="app" />

  return (
    <div className="app">
      <TitleBar />
      <Banners />
      {tab === 'binds' && <BindsPage />}
      {tab === 'memos' && <MemosPage />}
      {tab === 'laws' && <LawsPage />}
      {tab === 'checklists' && <ChecklistsPage />}
      {tab === 'settings' && <SettingsPage />}
      {!app.settings.onboarded && <Onboarding />}
      {newsPending(app.settings) && <News />}
      <AskHost />
      <Tooltips />
    </div>
  )
}

// ---------- Шапка: разделы, состояние игры, кнопки окна ----------

function TitleBar() {
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const running = useStore((s) => s.app!.runningBind)

  return (
    <header className="titlebar">
      <div className="brand">
        <Emblem size={22} />
        <span className="brand-name">ФСВНГ Helper</span>
      </div>
      <span className="tb-divider" />
      <nav className="tb-nav" aria-label="Разделы">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="tb-btn" aria-label={t.label} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={15} />
            <span className="tb-label">{t.label}</span>
          </button>
        ))}
      </nav>
      <div className="tb-right">
        {running && (
          <button type="button" className="btn btn-sm" onClick={() => api.stopBind()}>
            <Icon name="stop" size={11} />
            Остановить
          </button>
        )}
        <StatusMenu />
        <ProfileMenu />
      </div>
      <div className="win-buttons">
        <button type="button" aria-label="Свернуть" onClick={() => api.windowAction('minimize')}>
          <Icon name="minus" size={15} />
        </button>
        <button type="button" aria-label="Развернуть" onClick={() => api.windowAction('maximize')}>
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
            <rect x="0.6" y="0.6" width="9.8" height="9.8" rx="1.6" />
          </svg>
        </button>
        <button type="button" className="close" aria-label="Скрыть в трей" data-tip="Скрыть в трей — приложение продолжит работать" onClick={() => api.windowAction('hide')}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </header>
  )
}

/** Видит ли приложение игру, есть ли права и показана ли панель */
function StatusMenu() {
  const game = useStore((s) => s.app!.game)
  const elevated = useStore((s) => s.app!.elevated)
  const panel = useStore((s) => s.app!.panel)
  const hotkeys = useStore((s) => s.app!.settings.hotkeys)
  const shown = panel !== 'hidden'

  return (
    <Popover
      label="Игра и панель"
      button={
        <>
          <span className={`dot${!elevated ? ' warn' : game.active ? ' ok' : ''}`} />
          <span className="tb-label">{!elevated ? 'Нет прав' : game.active ? 'GTA активна' : 'GTA не активна'}</span>
          <Icon name="down" size={14} />
        </>
      }
    >
      {(close) => (
        <>
          <div className="status-line">
            <span className={`dot${game.active ? ' ok' : ''}`} />
            <span className="grow">
              {game.active ? 'GTA на переднем плане' : 'GTA не на переднем плане'}
              <small>{game.active ? 'Клавиши отыгровок работают' : 'Клавиши заработают, когда вернётесь в игру'}</small>
            </span>
          </div>
          <div className="status-line">
            <span className={`dot${elevated ? ' ok' : ' warn'}`} />
            <span className="grow">
              {elevated ? 'Права администратора есть' : 'Нет прав администратора'}
              {!elevated && <small>Если игра запущена от администратора, клавиши в ней не сработают</small>}
            </span>
            {!elevated && (
              <button type="button" className="btn btn-sm" onClick={() => api.restartAsAdmin()}>
                Дать права
              </button>
            )}
          </div>
          <SwitchRow icon="panel" label="Панель в игре" checked={shown} onChange={(on) => api.panelAction(on ? 'passive' : 'hidden')} />
          <div className="tips">
            {hotkeys.panel && (
              <div className="tip">
                Показать или скрыть панель <Kbd>{hotkeys.panel}</Kbd>
              </div>
            )}
            {hotkeys.interact && (
              <div className="tip">
                Управлять панелью мышью <Kbd>{hotkeys.interact}</Kbd>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-sm btn-block"
            onClick={() => {
              close()
              api.panelAction('layout')
            }}
          >
            <Icon name="move" size={14} />
            Расставить на экране
          </button>
        </>
      )}
    </Popover>
  )
}

function ProfileMenu() {
  const settings = useStore((s) => s.app!.settings)
  const openSettings = useStore((s) => s.openSettings)
  const p = activeProfile(settings)
  const name = [p.name, p.surname].filter(Boolean).join(' ')
  const letter = (p.surname || p.name).slice(0, 1).toUpperCase()
  const avatar = <span className={`avatar${letter ? '' : ' is-empty'}`}>{letter || <Icon name="user" size={14} />}</span>
  const details: [string, string][] = [
    ['Подразделение', p.unit],
    ['Статик', p.staticId],
    ['Жетон', badgeNumber(p)],
    ['Позывной', p.callsign]
  ]

  return (
    <Popover label={name ? `Профиль: ${name}` : 'Профиль не заполнен'} className="avatar-btn" button={avatar}>
      {(close) => (
        <>
          <div className="profile-head">
            {avatar}
            <span className="grow">
              <b>{name || 'Профиль не заполнен'}</b>
              <small>{name ? p.rank : 'Без него в отыгровках не будет имени и жетона'}</small>
            </span>
          </div>
          {name && (
            <div className="kv-list">
              {details
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="kv">
                    <span>{label}</span>
                    <span>{value}</span>
                  </div>
                ))}
            </div>
          )}
          <button
            type="button"
            className="btn btn-sm btn-block"
            onClick={() => {
              close()
              openSettings('profile')
            }}
          >
            {name ? 'Изменить профиль' : 'Заполнить профиль'}
          </button>
        </>
      )}
    </Popover>
  )
}

// ---------- Предупреждения под шапкой ----------

function Banners() {
  const game = useStore((s) => s.app!.game)
  const errors = useStore((s) => s.app!.settingsErrors)
  const testMode = useStore((s) => s.app!.settings.testMode)
  const elevated = useStore((s) => s.app!.elevated)
  const hotkeys = useStore((s) => s.app!.settings.hotkeys)
  const patchSettings = useStore((s) => s.patchSettings)
  const openSettings = useStore((s) => s.openSettings)
  // Клавиша, на которую реагирует и сама игра (Home — оверлей Rockstar с курсором)
  const reserved = HOTKEY_ACTIONS.map((a) => ({ a, note: reservedKeyNote(hotkeys[a.id]) })).find((r) => r.note)
  if (!game.fullscreenSeen && errors.length === 0 && !testMode && elevated && !reserved) return null
  return (
    <div className="banners">
      {game.fullscreenSeen && (
        <Alert>
          <span>
            GTA запущена в полноэкранном режиме — поверх неё окна не видны. Поставьте в настройках графики игры режим
            «Оконный без рамки».
          </span>
        </Alert>
      )}
      {!elevated && (
        <Alert>
          <span>
            Приложение запущено без прав администратора. Если RMRP запущен от администратора, клавиши и панель в игре
            работать не будут.
          </span>
          <button type="button" className="btn btn-sm" onClick={() => api.restartAsAdmin()}>
            Перезапустить с правами
          </button>
        </Alert>
      )}
      {errors.map((e) => (
        <Alert key={e}>
          <span>{e}</span>
        </Alert>
      ))}
      {reserved && (
        <Alert>
          <span>
            «{reserved.a.label}» на {hotkeys[reserved.a.id]}: {reserved.note}. Поставьте другую клавишу.
          </span>
          <button type="button" className="btn btn-sm" onClick={() => openSettings('hotkeys')}>
            Сменить
          </button>
        </Alert>
      )}
      {testMode && (
        <Alert>
          <span>Включён тестовый режим: отыгровки печатаются в любое активное окно.</span>
          <button type="button" className="btn btn-sm" onClick={() => patchSettings((s) => ({ ...s, testMode: false }))}>
            Выключить
          </button>
        </Alert>
      )}
    </div>
  )
}
