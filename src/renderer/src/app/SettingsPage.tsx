import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ACCENTS,
  badgeNumber,
  DEFAULT_BINDS,
  formatStatic,
  HOTKEY_ACTIONS,
  isFullStatic,
  RANKS,
  reservedKeyNote,
  SCALE_MAX,
  SCALE_MIN,
  TOAST_MODES,
  TOAST_PRESETS,
  toastAnchor,
  UNITS,
  uid,
  type HotkeyAction,
  type Profile,
  type Settings
} from '../../../shared/settings'
import { Combo, Select, Slider } from '../common/controls'
import { findOwner, HotkeyButton, HotkeyHelp } from '../common/hotkey'
import { ask } from '../common/popups'
import { api, useSettings, useStore, type SettingsSection } from '../common/store'
import { Alert, formatDate, Icon, Segmented, SwitchRow, type IconName } from '../common/ui'

const GROUPS: { title?: string; items: { id: SettingsSection; label: string; icon: IconName }[] }[] = [
  {
    items: [
      { id: 'profile', label: 'Профиль', icon: 'user' },
      { id: 'hotkeys', label: 'Клавиши', icon: 'keyboard' }
    ]
  },
  {
    title: 'В игре',
    items: [
      { id: 'panel', label: 'Панель', icon: 'panel' },
      { id: 'toasts', label: 'Уведомления', icon: 'bell' },
      { id: 'chat', label: 'Отправка в чат', icon: 'chat' },
      { id: 'game', label: 'Игра и проверка', icon: 'game' }
    ]
  },
  {
    title: 'Приложение',
    items: [
      { id: 'look', label: 'Вид', icon: 'palette' },
      { id: 'launch', label: 'Запуск и права', icon: 'admin' },
      { id: 'laws', label: 'Законы с форума', icon: 'law' },
      { id: 'data', label: 'Данные', icon: 'download' },
      { id: 'about', label: 'О программе', icon: 'info' }
    ]
  }
]

export function SettingsPage() {
  const saved = useSettings()
  const section = useStore((s) => s.settingsSection)
  const openSettings = useStore((s) => s.openSettings)
  const updateReady = useStore((s) => s.app!.update.state === 'ready')
  const [draft, setDraft] = useState<Settings>(saved)
  const [errors, setErrors] = useState<string[]>([])
  const [savedFlash, setSavedFlash] = useState(false)
  const saveSettings = useStore((s) => s.saveSettings)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  // Настройки поменялись снаружи (трей, избранное, панель) — подхватываем, если своих правок нет
  const [base, setBase] = useState(saved)
  useEffect(() => {
    if (saved === base) return
    if (JSON.stringify(draft) === JSON.stringify(base)) setDraft(saved)
    setBase(saved)
  }, [saved, base, draft])

  const save = async () => {
    // Сохраняем только то, что правится здесь: панель, калькулятор, избранное и места
    // на экране меняются в других окнах — их не откатываем старой копией
    const next: Settings = {
      ...saved,
      profiles: draft.profiles,
      activeProfileId: draft.activeProfileId,
      hotkeys: draft.hotkeys,
      chat: draft.chat,
      ui: draft.ui,
      game: draft.game,
      testMode: draft.testMode,
      binds: JSON.stringify(draft.binds) !== JSON.stringify(base.binds) ? draft.binds : saved.binds,
      overlay: {
        ...saved.overlay,
        width: draft.overlay.width,
        maxHeight: draft.overlay.maxHeight,
        opacity: draft.overlay.opacity,
        scale: draft.overlay.scale
      }
    }
    const errs = await saveSettings(next)
    setErrors(errs)
    if (errs.length === 0) {
      setSavedFlash(true)
      setTimeout(() => setSavedFlash(false), 1500)
    }
  }

  const title = GROUPS.flatMap((g) => g.items).find((i) => i.id === section)!.label

  return (
    <div className="workspace narrow-left two">
      <section className="panel" aria-label="Разделы настроек">
        <header className="panel-head">
          <h3>Настройки</h3>
        </header>
        <nav className="panel-scroll nav-list" aria-label="Разделы настроек">
          {GROUPS.map((g, i) => (
            <div key={i} className="nav-group">
              {g.title && <h4>{g.title}</h4>}
              {g.items.map((it) => (
                <button key={it.id} type="button" aria-pressed={section === it.id} onClick={() => openSettings(it.id)}>
                  <Icon name={it.icon} size={15} />
                  <span className="grow">{it.label}</span>
                  {it.id === 'about' && updateReady && <span className="dot ok" />}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </section>

      <section className="panel" aria-label={title}>
        <div className="panel-scroll">
          <div className="settings-body" key={section}>
            <h2>{title}</h2>
            {section === 'profile' && <ProfileSection draft={draft} setDraft={setDraft} />}
            {section === 'hotkeys' && <HotkeysSection draft={draft} setDraft={setDraft} />}
            {section === 'panel' && <PanelSection draft={draft} setDraft={setDraft} />}
            {section === 'toasts' && <ToastSection />}
            {section === 'chat' && <ChatSection draft={draft} setDraft={setDraft} />}
            {section === 'game' && <GameSection draft={draft} setDraft={setDraft} />}
            {section === 'look' && <LookSection draft={draft} setDraft={setDraft} />}
            {section === 'launch' && <LaunchSection draft={draft} setDraft={setDraft} />}
            {section === 'laws' && <LawsSection />}
            {section === 'data' && <DataSection draft={draft} setDraft={setDraft} />}
            {section === 'about' && <AboutSection />}
          </div>
        </div>
        {errors.length > 0 && (
          <div className="foot-errors">
            {errors.map((e) => (
              <Alert key={e}>{e}</Alert>
            ))}
          </div>
        )}
        <footer className="panel-foot">
          <span className={`save-state${dirty ? ' is-dirty' : ''}`}>
            {dirty ? 'Есть несохранённые изменения' : savedFlash ? 'Сохранено' : 'Изменений нет'}
          </span>
          <span className="grow" />
          <button type="button" className="btn btn-sm btn-ghost" disabled={!dirty} onClick={() => setDraft(saved)}>
            Сбросить
          </button>
          <button type="button" className="btn btn-sm btn-primary" disabled={!dirty} onClick={save}>
            Сохранить
          </button>
        </footer>
      </section>
    </div>
  )
}

interface SectionProps {
  draft: Settings
  setDraft: (fn: (s: Settings) => Settings) => void
}

/** Строка настроек: подпись слева, поле или кнопка справа */
function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="set-row">
      <span className="set-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </div>
  )
}

// ---------- Профиль ----------

function ProfileSection({ draft, setDraft }: SectionProps) {
  const profile = draft.profiles.find((p) => p.id === draft.activeProfileId) ?? draft.profiles[0]
  const set = (patch: Partial<Profile>) =>
    setDraft((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === profile.id ? { ...p, ...patch } : p)) }))

  const addProfile = () =>
    setDraft((s) => {
      const p: Profile = { ...profile, id: uid(), name: '', surname: '', staticId: '', badge: '', callsign: '' }
      return { ...s, profiles: [...s.profiles, p], activeProfileId: p.id }
    })

  const removeProfile = () => {
    if (draft.profiles.length < 2) return
    setDraft((s) => {
      const profiles = s.profiles.filter((p) => p.id !== profile.id)
      return { ...s, profiles, activeProfileId: profiles[0].id }
    })
  }

  const label = (p: Profile) => [p.name, p.surname].filter(Boolean).join(' ') || 'Без имени'

  return (
    <>
      <div className="input-row">
        <Select
          label="Профиль"
          className="grow"
          value={profile.id}
          options={draft.profiles.map((p) => ({ value: p.id, label: label(p), hint: [p.rank, p.unit].filter(Boolean).join(', ') }))}
          onChange={(id) => setDraft((s) => ({ ...s, activeProfileId: id }))}
        />
        <button type="button" className="btn" onClick={addProfile}>
          <Icon name="plus" size={15} />
          Добавить
        </button>
        <button type="button" className="icon-btn danger" data-tip="Удалить профиль" aria-label="Удалить профиль" disabled={draft.profiles.length < 2} onClick={removeProfile}>
          <Icon name="trash" size={15} />
        </button>
      </div>
      <ProfileFields profile={profile} onChange={set} />
      <p className="hint">
        Эти данные подставляются в отыгровки вместо {'{имя}'}, {'{фамилия}'}, {'{звание}'}, {'{подразделение}'}, {'{жетон}'} и {'{позывной}'}.
      </p>
    </>
  )
}

/** Поля профиля — и в настройках, и в мастере первого запуска */
export function ProfileFields({ profile, onChange }: { profile: Profile; onChange: (patch: Partial<Profile>) => void }) {
  // Пока статик не введён, показываем на примере 748-161
  const badgeExample = (gender: Profile['gender']) =>
    badgeNumber({ staticId: isFullStatic(profile.staticId) ? profile.staticId : '748-161', badge: '', gender })
  return (
    <div className="field-grid">
      <label className="field">
        Имя
        <input className="input" value={profile.name} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <label className="field">
        Фамилия
        <input className="input" value={profile.surname} onChange={(e) => onChange({ surname: e.target.value })} />
      </label>
      <div className="field">
        Звание
        <Combo label="Звание" value={profile.rank} options={RANKS} onChange={(rank) => onChange({ rank })} />
      </div>
      <div className="field">
        Подразделение
        <Combo label="Подразделение" value={profile.unit} options={UNITS} onChange={(unit) => onChange({ unit })} />
      </div>
      <StaticField profile={profile} onChange={onChange} />
      <label className="field">
        Позывной
        <input className="input" value={profile.callsign} onChange={(e) => onChange({ callsign: e.target.value })} />
      </label>
      <div className="field span-all">
        Пол — для форм «снял / сняла» и номера на жетоне: «{badgeExample('m')}» или «{badgeExample('f')}»
        <Segmented
          label="Пол персонажа"
          value={profile.gender}
          options={[
            { value: 'm', label: 'Мужской' },
            { value: 'f', label: 'Женский' }
          ]}
          onChange={(gender) => onChange({ gender })}
        />
      </div>
    </div>
  )
}

/** Статический ID из игры: дефис ставится сам, под полем видно, что будет на жетоне */
export function StaticField({ profile, onChange }: { profile: Profile; onChange: (patch: Partial<Profile>) => void }) {
  const input = (el: HTMLInputElement) => {
    // Дефис добавляется на лету — держим курсор у той же цифры
    const before = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, '').length
    const staticId = formatStatic(el.value)
    onChange({ staticId })
    requestAnimationFrame(() => {
      const caret = Math.min(before > 3 ? before + 1 : before, staticId.length)
      if (document.activeElement === el) el.setSelectionRange(caret, caret)
    })
  }
  const badge = badgeNumber(profile)
  let hint: ReactNode = 'Шесть цифр из игры. Две последние станут номером жетона.'
  if (isFullStatic(profile.staticId)) hint = `На жетоне будет «${badge}»`
  else if (profile.staticId) hint = 'Нужно шесть цифр, например 748-161'
  else if (badge) hint = `Пока не указан, на жетоне остаётся «${badge}»`
  return (
    <label className="field">
      Статический ID
      <input
        className="input mono"
        inputMode="numeric"
        placeholder="748-161"
        aria-describedby="static-hint"
        value={profile.staticId}
        onChange={(e) => input(e.target)}
      />
      <span className="hint" id="static-hint">
        {hint}
      </span>
    </label>
  )
}

// ---------- Горячие клавиши ----------

function HotkeysSection({ draft, setDraft }: SectionProps) {
  const [conflict, setConflict] = useState<{ action: HotkeyAction; value: string } | null>(null)

  const assign = (action: HotkeyAction, value: string | null) => setDraft((s) => ({ ...s, hotkeys: { ...s.hotkeys, [action]: value } }))

  const take = () => {
    if (!conflict) return
    const owner = findOwner(draft, conflict.value, { kind: 'action', id: conflict.action })
    setDraft((s) => {
      let next = { ...s, hotkeys: { ...s.hotkeys, [conflict.action]: conflict.value } }
      if (owner?.kind === 'bind') next = { ...next, binds: next.binds.map((b) => (b.id === owner.id ? { ...b, hotkey: null } : b)) }
      if (owner?.kind === 'action') next = { ...next, hotkeys: { ...next.hotkeys, [owner.id]: null } }
      return next
    })
    setConflict(null)
  }

  const conflictOwner = conflict ? findOwner(draft, conflict.value, { kind: 'action', id: conflict.action }) : null

  return (
    <>
      <p className="hint">Нажмите на клавишу справа, затем — новую на клавиатуре. Пока поле ждёт нажатия:</p>
      <HotkeyHelp />
      <div className="set-group">
        {HOTKEY_ACTIONS.map((a) => {
          const owner = findOwner(draft, draft.hotkeys[a.id], { kind: 'action', id: a.id })
          return (
            <Row key={a.id} label={a.label} hint={a.hint}>
              <HotkeyButton
                label={a.label}
                value={conflict?.action === a.id ? conflict.value : draft.hotkeys[a.id]}
                conflict={!!owner || conflict?.action === a.id}
                onChange={(v) => {
                  const o = findOwner(draft, v, { kind: 'action', id: a.id })
                  if (v && o) setConflict({ action: a.id, value: v })
                  else {
                    setConflict(null)
                    assign(a.id, v)
                  }
                }}
              />
            </Row>
          )
        })}
      </div>
      {HOTKEY_ACTIONS.map((a) => {
        const note = reservedKeyNote(draft.hotkeys[a.id])
        return note ? (
          <Alert key={a.id}>
            <span>
              «{a.label}» на {draft.hotkeys[a.id]}: {note}. Лучше выбрать другую клавишу.
            </span>
          </Alert>
        ) : null
      })}
      {conflict && conflictOwner && (
        <Alert>
          <span>
            {conflict.value} уже занята {conflictOwner.kind === 'bind' ? conflictOwner.label : `действием «${conflictOwner.label}»`}.
          </span>
          <div className="alert-actions">
            <button type="button" className="btn btn-sm" onClick={take}>
              Переназначить
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConflict(null)}>
              Выбрать другую
            </button>
          </div>
        </Alert>
      )}
      <p className="hint">
        Клавиши отыгровок задаются на странице «Отыгровки». Всё срабатывает, только когда GTA на переднем плане.
      </p>
    </>
  )
}

// ---------- Панель в игре ----------

function PanelSection({ draft, setDraft }: SectionProps) {
  const o = draft.overlay
  const set = (patch: Partial<Settings['overlay']>) => setDraft((s) => ({ ...s, overlay: { ...s.overlay, ...patch } }))
  const panel = useStore((s) => s.app!.panel)
  return (
    <>
      <div className="set-group">
        <SwitchRow
          label="Показывать панель"
          hint="Меняется сразу, без «Сохранить»"
          checked={panel !== 'hidden'}
          onChange={(on) => api.panelAction(on ? 'passive' : 'hidden')}
        />
        <Row label="Место на экране" hint="Панель и уведомления перетаскиваются мышью">
          <button type="button" className="btn btn-sm" onClick={() => api.panelAction('layout')}>
            <Icon name="move" size={14} />
            Расставить
          </button>
        </Row>
      </div>
      <div className="set-group">
        <Slider label="Масштаб" value={o.scale} min={SCALE_MIN} max={SCALE_MAX} step={5} marks={[SCALE_MIN, 100, SCALE_MAX]} resetTo={100} format={(v) => `${v}%`} onChange={(scale) => set({ scale })} />
        <Slider label="Ширина" value={o.width} min={320} max={560} step={10} resetTo={400} format={(v) => `${v} px`} onChange={(width) => set({ width })} />
        <Slider label="Наибольшая высота" value={o.maxHeight} min={35} max={95} step={5} resetTo={70} format={(v) => `${v}%`} onChange={(maxHeight) => set({ maxHeight })} />
        <Slider label="Непрозрачность фона" value={o.opacity} min={55} max={100} step={5} resetTo={94} format={(v) => `${v}%`} onChange={(opacity) => set({ opacity })} />
      </div>
      <p className="hint">
        Компактная панель поверх GTA: избранные памятки, поиск статьи, алгоритм, отыгровки. Когда она активна (
        {draft.hotkeys.interact ?? 'клавиша не назначена'}), её можно тащить за заголовок.
      </p>
    </>
  )
}

// ---------- Уведомления ----------

function ToastSection() {
  const o = useSettings().overlay
  const patchSettings = useStore((s) => s.patchSettings)
  const current = TOAST_PRESETS.find((p) => Math.abs(p.x - o.toastX) < 0.6 && Math.abs(p.y - o.toastY) < 0.6)
  const mode = TOAST_MODES.find((m) => m.value === o.toasts) ?? TOAST_MODES[0]
  return (
    <>
      <div className="field">
        Какие показывать
        <Segmented
          label="Какие уведомления показывать"
          value={o.toasts}
          options={TOAST_MODES.map((m) => ({ value: m.value, label: m.label }))}
          onChange={(toasts) => patchSettings((s) => ({ ...s, overlay: { ...s.overlay, toasts } }))}
        />
        <span className="hint">{mode.hint}.</span>
      </div>
      <div className="field">
        Где появляются
        <div className="screen-map" role="group" aria-label="Место уведомлений на экране">
          {TOAST_PRESETS.map((p) => {
            const { ax, ay } = toastAnchor(p.x, p.y)
            return (
              <button
                key={p.label}
                type="button"
                data-tip={p.label}
                aria-label={p.label}
                aria-pressed={current === p}
                style={{ left: `${p.x}%`, top: `${p.y}%`, '--ax': ax, '--ay': ay } as CSSProperties}
                onClick={() => patchSettings((s) => ({ ...s, overlay: { ...s.overlay, toastX: p.x, toastY: p.y } }))}
              />
            )
          })}
        </div>
      </div>
      <div className="set-group">
        <Row label={current ? current.label : 'Своё место'} hint={current ? 'Или поставьте мышью прямо поверх игры' : 'Выбрано мышью поверх игры'}>
          <button type="button" className="btn btn-sm" onClick={() => api.panelAction('layout')}>
            <Icon name="move" size={14} />
            Расставить
          </button>
        </Row>
      </div>
      <p className="hint">Здесь всё меняется сразу, без «Сохранить». Быстро выключить уведомления можно в меню значка в трее.</p>
    </>
  )
}

// ---------- Чат ----------

function ChatSection({ draft, setDraft }: SectionProps) {
  const chat = draft.chat
  const set = (patch: Partial<Settings['chat']>) => setDraft((s) => ({ ...s, chat: { ...s.chat, ...patch } }))
  return (
    <>
      <div className="field">
        Как вводить текст
        <Segmented
          label="Способ ввода текста"
          value={chat.method}
          options={[
            { value: 'paste', label: 'Вставка из буфера' },
            { value: 'keys', label: 'Эмуляция клавиш' }
          ]}
          onChange={(method) => set({ method })}
        />
        <span className="hint">
          {chat.method === 'keys'
            ? 'Печатает текст символами, как старый AHK. Раскладка не важна. Если буквы теряются — выберите вставку.'
            : 'Вставляет строку целиком через Ctrl+V — буквы не теряются.'}
        </span>
      </div>
      <div className="set-group">
        <Row label="Клавиша открытия чата">
          <HotkeyButton label="Клавиша чата" allowModifiers={false} value={chat.openKey} onChange={(v) => v && set({ openKey: v })} />
        </Row>
        <Slider label="Пауза между строками" value={chat.lineDelayMs} min={0} max={3000} step={100} resetTo={200} format={(v) => `${(v / 1000).toFixed(1)} с`} onChange={(lineDelayMs) => set({ lineDelayMs })} />
        <Slider label="Пауза после открытия чата" value={chat.openDelayMs} min={100} max={1500} step={50} resetTo={200} format={(v) => `${(v / 1000).toFixed(2)} с`} onChange={(openDelayMs) => set({ openDelayMs })} />
        <SwitchRow label="Закрывать чат клавишей Enter после отыгровки" checked={chat.closeWithEnter} onChange={(closeWithEnter) => set({ closeWithEnter })} />
      </div>
    </>
  )
}

// ---------- Вид ----------

function LookSection({ draft, setDraft }: SectionProps) {
  const ui = draft.ui
  const set = (patch: Partial<Settings['ui']>) => setDraft((s) => ({ ...s, ui: { ...s.ui, ...patch } }))
  const current = ACCENTS.find((a) => a.color.toLowerCase() === ui.accent.toLowerCase())
  return (
    <>
      <div className="set-group">
        <Row label="Акцентный цвет" hint={current?.label}>
          <div className="swatches" role="group" aria-label="Акцентный цвет">
            {ACCENTS.map((a) => (
              <button
                key={a.color}
                type="button"
                aria-label={a.label}
                aria-pressed={a === current}
                data-tip={a.label}
                style={{ '--c': a.color } as CSSProperties}
                onClick={() => set({ accent: a.color })}
              />
            ))}
          </div>
        </Row>
        <Slider
          label="Масштаб окна"
          value={ui.scale}
          min={SCALE_MIN}
          max={SCALE_MAX}
          step={5}
          marks={[SCALE_MIN, 100, SCALE_MAX]}
          resetTo={100}
          format={(v) => `${v}%`}
          onChange={(scale) => set({ scale })}
        />
      </div>
      <p className="hint">
        Окно приложения обычное: уходит назад, когда переключаетесь в игру или другую программу. Поверх игры остаётся только
        панель.
      </p>
    </>
  )
}

// ---------- Запуск и права ----------

function LaunchSection({ draft, setDraft }: SectionProps) {
  const elevated = useStore((s) => s.app!.elevated)
  const launchNote = useStore((s) => s.app!.launchNote)
  return (
    <>
      <div className="set-group">
        <div className="set-row">
          <span className={`dot${elevated ? ' ok' : ' warn'}`} aria-hidden="true" />
          <span className="set-label">
            {elevated ? 'Запущено с правами администратора' : 'Запущено без прав администратора'}
            <small>
              {elevated
                ? 'Клавиши и панель работают, даже если RMRP запущен от администратора'
                : 'Если игра запущена от администратора, клавиши в ней не сработают'}
            </small>
          </span>
          {!elevated && (
            <button type="button" className="btn btn-sm" onClick={() => api.restartAsAdmin()}>
              Перезапустить
            </button>
          )}
        </div>
        <SwitchRow
          label="Запускать вместе с Windows"
          hint="В трее, с правами администратора"
          checked={draft.ui.autostart}
          onChange={(autostart) => setDraft((s) => ({ ...s, ui: { ...s.ui, autostart } }))}
        />
      </div>
      {launchNote ? (
        <Alert>
          <span>
            Windows будет спрашивать права при каждом запуске: папку программы могут изменить без прав администратора
            ({launchNote}). Переустановите программу в Program Files или в папку прямо в корне диска, например
            D:\fsvng-helper.
          </span>
        </Alert>
      ) : (
        <p className="hint">Права приложение просит само. Окно Windows с вопросом появится один раз — дальше запуск идёт без него.</p>
      )}
    </>
  )
}

// ---------- Игра ----------

function GameSection({ draft, setDraft }: SectionProps) {
  const game = useStore((s) => s.app!.game)
  const patchSettings = useStore((s) => s.patchSettings)
  const [names, setNames] = useState(draft.game.processNames.join(', '))
  useEffect(() => setNames(draft.game.processNames.join(', ')), [draft.game.processNames])

  return (
    <>
      {game.fullscreenSeen && <Alert>Windows сообщила о полноэкранном режиме игры. Поверх него окна не видны — нужен «Оконный без рамки».</Alert>}
      <div className="set-group">
        <div className="set-row">
          <span className={`dot${game.active ? ' ok' : ''}`} aria-hidden="true" />
          <span className="set-label">
            {game.active ? 'GTA на переднем плане' : 'GTA не на переднем плане'}
            <small>Последнее активное окно: {game.foregroundExe || '—'}</small>
          </span>
        </div>
        <SwitchRow
          label="Тестовый режим"
          hint="Отыгровки печатаются в любое окно, например в Блокнот"
          checked={draft.testMode}
          onChange={(testMode) => setDraft((s) => ({ ...s, testMode }))}
        />
      </div>
      <label className="field">
        Файл игры (.exe), через запятую
        <input
          className="input mono"
          value={names}
          onChange={(e) => setNames(e.target.value)}
          onBlur={() =>
            setDraft((s) => ({
              ...s,
              game: {
                ...s.game,
                processNames: names
                  .split(',')
                  .map((n) => n.trim())
                  .filter(Boolean)
              }
            }))
          }
        />
        <span className="hint">Если отыгровки пишут «окно не GTA», впишите сюда имя из строки «Последнее активное окно», пока игра открыта.</span>
      </label>
      <div className="set-group">
        <Row label="Первая настройка" hint="Профиль, режим экрана и главные клавиши по шагам">
          <button type="button" className="btn btn-sm" onClick={() => patchSettings((s) => ({ ...s, onboarded: false }))}>
            Пройти заново
          </button>
        </Row>
      </div>
    </>
  )
}

// ---------- Законы ----------

function LawsSection() {
  const laws = useStore((s) => s.app!.laws)
  const loading = useStore((s) => s.app!.lawsLoading)
  return (
    <>
      <div className="set-group">
        {laws.map((l) => (
          <Row
            key={l.id}
            label={l.title}
            hint={
              l.error ? (
                <span className="is-warn">Ошибка: {l.error}</span>
              ) : l.fetchedAt ? (
                `Загружено ${formatDate(l.fetchedAt)}`
              ) : (
                'Не загружен'
              )
            }
          >
            {l.articles > 0 && <span className="set-value">{l.articles} ст.</span>}
          </Row>
        ))}
      </div>
      <div>
        <button type="button" className="btn" disabled={loading} onClick={() => api.refreshLaws()}>
          <Icon name="refresh" size={14} />
          {loading ? 'Загружаю…' : 'Проверить обновления законов'}
        </button>
      </div>
      <p className="hint">
        Законы берутся из тем на forum.rmrp.ru и обновляются сами раз в 12 часов. Памятки по УК и КоАП собираются из свежего
        текста.
      </p>
    </>
  )
}

// ---------- Данные ----------

function DataSection({ draft, setDraft }: SectionProps) {
  const [message, setMessage] = useState('')
  const restore = async () => {
    const yes = await ask({
      title: 'Вернуть стандартные отыгровки?',
      text: 'Добавятся те, которых у вас нет. Ваши останутся как есть.',
      ok: 'Вернуть'
    })
    if (!yes) return
    setDraft((s) => {
      const have = new Set(s.binds.map((b) => b.name))
      const extra = DEFAULT_BINDS.filter((b) => !have.has(b.name)).map((b) => ({ ...structuredClone(b), id: uid(), hotkey: null }))
      return { ...s, binds: [...s.binds, ...extra] }
    })
  }
  return (
    <>
      <div className="set-group">
        <Row label="Экспорт пака" hint="Один файл с отыгровками и алгоритмами">
          <button type="button" className="btn btn-sm" onClick={async () => setMessage((await api.exportPack()) ? 'Пак сохранён.' : '')}>
            <Icon name="upload" size={14} />
            Сохранить файл
          </button>
        </Row>
        <Row label="Импорт пака" hint="Добавится к своим, ничего не заменит">
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              try {
                const r = await api.importPack()
                if (r) setMessage(`Добавлено отыгровок: ${r.binds}, алгоритмов: ${r.checklists}.`)
              } catch (e) {
                setMessage((e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
              }
            }}
          >
            <Icon name="download" size={14} />
            Выбрать файл
          </button>
        </Row>
        <Row label="Стандартные отыгровки" hint={`Сейчас отыгровок: ${draft.binds.length}`}>
          <button type="button" className="btn btn-sm" onClick={restore}>
            Вернуть
          </button>
        </Row>
      </div>
      {message && <p className="hint">{message}</p>}
      <p className="hint">Пак можно скинуть всему отделу — у каждого отыгровки добавятся к своим.</p>
    </>
  )
}

// ---------- О программе ----------

function AboutSection() {
  const version = useStore((s) => s.app!.version)
  const update = useStore((s) => s.app!.update)
  const text: Record<string, string> = {
    idle: 'Обновления проверяются автоматически',
    checking: 'Проверяю обновления…',
    available: `Найдена версия ${update.version}, скачиваю…`,
    downloading: `Скачиваю ${update.version}: ${Math.round((update.progress ?? 0) * 100)}%`,
    ready: `Версия ${update.version} готова к установке`,
    none: 'Установлена последняя версия',
    error: `Не удалось проверить: ${update.message ?? ''}`,
    unsupported: 'Автообновление работает в установленной версии'
  }
  return (
    <div className="set-group">
      <Row label={`ФСВНГ Helper ${version}`} hint={text[update.state]}>
        {update.state === 'ready' ? (
          <button type="button" className="btn btn-sm btn-primary" onClick={() => api.installUpdate()}>
            Перезапустить
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm"
            disabled={update.state === 'unsupported' || update.state === 'checking' || update.state === 'downloading'}
            onClick={() => api.checkUpdates()}
          >
            Проверить
          </button>
        )}
      </Row>
      <Row label="Все версии" hint="Список изменений и установщики на GitHub">
        <button type="button" className="btn btn-sm" onClick={() => api.openExternal('https://github.com/schwf3xlr/fsvng-helper/releases')}>
          <Icon name="external" size={14} />
          Открыть
        </button>
      </Row>
    </div>
  )
}
