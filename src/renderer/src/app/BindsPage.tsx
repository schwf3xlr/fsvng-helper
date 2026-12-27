import { useRef, useState, type DragEvent } from 'react'
import {
  activeProfile,
  CHAT_LINE_LIMIT,
  formatCalcArticles,
  renderLine,
  uid,
  usesArticles,
  VARIABLES,
  type Bind,
  type Profile,
  type Settings
} from '../../../shared/settings'
import { findOwner, HotkeyButton, HotkeyHelp } from '../common/hotkey'
import { ask } from '../common/popups'
import { api, useSettings, useStore } from '../common/store'
import { Alert, Empty, Icon, Kbd, normalize, plural, SwitchRow } from '../common/ui'

function estimateSeconds(bind: Bind, s: Settings): number {
  const ms = bind.lines.reduce((sum, l) => sum + (l.delayMs ?? s.chat.lineDelayMs), s.chat.openDelayMs)
  return Math.max(1, Math.round(ms / 1000))
}

const newBind = (): Bind => ({
  id: uid(),
  name: 'Новая отыгровка',
  hotkey: null,
  enterAfterEach: true,
  lines: [{ text: '', delayMs: null }]
})

export function BindsPage() {
  const settings = useSettings()
  const [selected, setSelected] = useState<string | null>(settings.binds[0]?.id ?? null)
  const [draftNew, setDraftNew] = useState<Bind | null>(null)

  const current = draftNew ?? settings.binds.find((b) => b.id === selected) ?? null
  const create = () => setDraftNew(newBind())

  return (
    <div className="workspace">
      <BindList
        settings={settings}
        selected={draftNew ? null : selected}
        onSelect={(id) => {
          setDraftNew(null)
          setSelected(id)
        }}
        onNew={create}
      />
      {current ? (
        <BindEditor
          key={current.id}
          initial={current}
          isNew={!!draftNew}
          onSaved={(id) => {
            setDraftNew(null)
            setSelected(id)
          }}
          onDeleted={() => {
            setDraftNew(null)
            setSelected(settings.binds.find((b) => b.id !== current.id)?.id ?? null)
          }}
          onCancelNew={() => setDraftNew(null)}
        />
      ) : (
        <section className="panel fill">
          <Empty
            icon="chat"
            title="Отыгровка не выбрана"
            action={
              <button type="button" className="btn btn-primary" onClick={create}>
                <Icon name="plus" size={15} />
                Новая отыгровка
              </button>
            }
          >
            Выберите её в списке слева или создайте новую.
          </Empty>
        </section>
      )}
    </div>
  )
}

function BindList({
  settings,
  selected,
  onSelect,
  onNew
}: {
  settings: Settings
  selected: string | null
  onSelect: (id: string) => void
  onNew: () => void
}) {
  const running = useStore((s) => s.app!.runningBind)
  const patchSettings = useStore((s) => s.patchSettings)
  const [query, setQuery] = useState('')
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)

  const q = normalize(query.trim())
  const binds = settings.binds
    .map((b, index) => ({ b, index }))
    .filter(({ b }) => !q || normalize(`${b.name} ${b.hotkey ?? ''} ${b.lines.map((l) => l.text).join(' ')}`).includes(q))

  const drop = (to: number) => {
    if (dragFrom === null || dragFrom === to) return
    patchSettings((s) => {
      const list = [...s.binds]
      const [moved] = list.splice(dragFrom, 1)
      list.splice(to, 0, moved)
      return { ...s, binds: list }
    })
  }

  return (
    <section className="panel" aria-label="Список отыгровок">
      <header className="panel-head">
        <h3>Отыгровки</h3>
        <span className="panel-count">{settings.binds.length}</span>
        <span className="grow" />
        <button type="button" className="tool-btn" onClick={onNew}>
          <Icon name="plus" size={15} />
          Новая
        </button>
      </header>
      <div className="panel-search">
        <label className="search">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Найти отыгровку" aria-label="Найти отыгровку" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <div className="panel-scroll list">
        {binds.length === 0 && <div className="empty-line">Ничего не нашлось</div>}
        {binds.map(({ b, index }) => (
          <div
            key={b.id}
            className={['list-item', dragOver === index && dragFrom !== index && 'is-drop'].filter(Boolean).join(' ')}
            draggable={!q}
            onDragStart={() => setDragFrom(index)}
            onDragOver={(e: DragEvent) => {
              e.preventDefault()
              setDragOver(index)
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={() => {
              drop(index)
              setDragFrom(null)
              setDragOver(null)
            }}
            onDragEnd={() => {
              setDragFrom(null)
              setDragOver(null)
            }}
          >
            <button type="button" className="list-open" aria-current={selected === b.id} aria-label={`Изменить «${b.name}»`} onClick={() => onSelect(b.id)}>
              <span className="grow">
                <span className="list-name">{b.name}</span>
                <span className="list-sub">
                  {b.lines.length} {plural(b.lines.length, 'строка', 'строки', 'строк')}, около {estimateSeconds(b, settings)} с
                </span>
              </span>
              <Kbd accent={running === b.id} className={b.hotkey ? '' : 'none'}>
                {b.hotkey ?? '—'}
              </Kbd>
            </button>
            <button
              type="button"
              className="icon-btn small list-action"
              aria-label={`Запустить «${b.name}»`}
              data-tip="Запустить: окно спрячется, строки уйдут в чат игры"
              onClick={() => api.runBind(b.id)}
            >
              <Icon name="play" size={11} />
            </button>
          </div>
        ))}
      </div>
      <div className="panel-note">Перетащите, чтобы поменять порядок</div>
    </section>
  )
}

// ---------- Редактор ----------

function previewLine(text: string, profile: Profile): { cls: string; text: string } {
  const who = `${profile.name} ${profile.surname}`.trim() || 'Персонаж'
  const m = /^\/(\w+)\s*(.*)$/s.exec(text)
  if (!m) return { cls: 'say', text: `${who} говорит: ${text}` }
  const [, cmd, rest] = m
  if (cmd === 'me') return { cls: 'me', text: `${who} ${rest}` }
  if (cmd === 'do') return { cls: 'do', text: `${rest} (( ${who} ))` }
  if (cmd === 'try') return { cls: 'me', text: `${who} ${rest} | Удачно` }
  return { cls: 'say', text }
}

function BindEditor({
  initial,
  isNew,
  onSaved,
  onDeleted,
  onCancelNew
}: {
  initial: Bind
  isNew: boolean
  onSaved: (id: string) => void
  onDeleted: () => void
  onCancelNew: () => void
}) {
  const settings = useSettings()
  const saveSettings = useStore((s) => s.saveSettings)
  const [draft, setDraft] = useState<Bind>(() => structuredClone(initial))
  const [focused, setFocused] = useState(0)
  const [errors, setErrors] = useState<string[]>([])
  const areas = useRef<(HTMLTextAreaElement | null)[]>([])
  const profile = activeProfile(settings)
  const owner = findOwner(settings, draft.hotkey, { kind: 'bind', id: draft.id })
  const dirty = isNew || JSON.stringify(draft) !== JSON.stringify(initial)
  const needsArticles = usesArticles(draft.lines.map((l) => l.text).join(' '))

  const setLine = (i: number, patch: Partial<Bind['lines'][number]>) =>
    setDraft((d) => ({ ...d, lines: d.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }))

  const insertVar = (token: string) => {
    const el = areas.current[focused]
    const line = draft.lines[focused]
    if (!line) return
    const start = el?.selectionStart ?? line.text.length
    const end = el?.selectionEnd ?? start
    setLine(focused, { text: line.text.slice(0, start) + token + line.text.slice(end) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const save = async (takeHotkey = false) => {
    let binds = isNew ? [...settings.binds, draft] : settings.binds.map((b) => (b.id === draft.id ? draft : b))
    let hotkeys = settings.hotkeys
    if (takeHotkey && owner) {
      if (owner.kind === 'bind') binds = binds.map((b) => (b.id === owner.id ? { ...b, hotkey: null } : b))
      else hotkeys = { ...hotkeys, [owner.id]: null }
    }
    const errs = await saveSettings({ ...settings, binds, hotkeys })
    setErrors(errs)
    if (errs.length === 0) onSaved(draft.id)
  }

  const remove = async () => {
    if (isNew) return onCancelNew()
    const yes = await ask({ title: 'Удалить отыгровку?', text: `«${initial.name}» и её клавиша исчезнут из списка.`, ok: 'Удалить', danger: true })
    if (!yes) return
    await saveSettings({ ...settings, binds: settings.binds.filter((b) => b.id !== initial.id) })
    onDeleted()
  }

  const rendered = draft.lines.map((l) => renderLine(l.text, profile, settings.calc))
  const line = Math.min(focused, draft.lines.length - 1)

  return (
    <>
      <section className="panel" aria-label="Редактор отыгровки">
        <header className="panel-head">
          <input className="title-input" aria-label="Название отыгровки" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          {!isNew && (
            <button
              type="button"
              className="tool-btn"
              disabled={dirty}
              data-tip={dirty ? 'Сначала сохраните изменения' : 'Окно спрячется, строки уйдут в чат игры'}
              onClick={() => api.runBind(draft.id)}
            >
              <Icon name="play" size={11} />
              Запустить
            </button>
          )}
          <button type="button" className="icon-btn danger" aria-label={isNew ? 'Отменить создание' : 'Удалить отыгровку'} data-tip={isNew ? 'Отменить создание' : 'Удалить'} onClick={remove}>
            <Icon name={isNew ? 'close' : 'trash'} size={15} />
          </button>
        </header>

        <div className="panel-scroll editor">
          <ol className="lines">
            {draft.lines.map((l, i) => (
              <li key={i} className={line === i ? 'is-focused' : undefined}>
                <span className="line-num" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="grow">
                  <textarea
                    ref={(el) => {
                      areas.current[i] = el
                    }}
                    className="input mono"
                    rows={1}
                    aria-label={`Строка ${i + 1}`}
                    placeholder="/me достал жетон"
                    value={l.text}
                    onFocus={() => setFocused(i)}
                    onChange={(e) => setLine(i, { text: e.target.value.replace(/\n/g, ' ') })}
                  />
                  {rendered[i].length > CHAT_LINE_LIMIT && (
                    <div className="line-warn">
                      {rendered[i].length} символов — чат может обрезать строку длиннее {CHAT_LINE_LIMIT}
                    </div>
                  )}
                </div>
                <label className="pause" data-tip="Пауза после строки, секунд">
                  <Icon name="clock" size={13} />
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    aria-label={`Пауза после строки ${i + 1}, секунд`}
                    placeholder={(settings.chat.lineDelayMs / 1000).toFixed(1)}
                    value={l.delayMs === null ? '' : l.delayMs / 1000}
                    onChange={(e) => setLine(i, { delayMs: e.target.value === '' ? null : Math.round(Number(e.target.value) * 1000) })}
                  />
                  с
                </label>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Удалить строку ${i + 1}`}
                  disabled={draft.lines.length === 1}
                  onClick={() => setDraft((d) => ({ ...d, lines: d.lines.filter((_, j) => j !== i) }))}
                >
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="tool-btn add-line"
            onClick={() => {
              setDraft((d) => ({ ...d, lines: [...d.lines, { text: '', delayMs: null }] }))
              setFocused(draft.lines.length)
              requestAnimationFrame(() => areas.current[draft.lines.length]?.focus())
            }}
          >
            <Icon name="plus" size={15} />
            Добавить строку
          </button>

          <section className="chat" aria-label="Предпросмотр">
            <h4>Так это увидят в чате</h4>
            <div className="chat-preview">
              {rendered.every((t) => !t.trim()) && <span className="hint">Напишите первую строку: /me — действие, /do — обстановка, без команды — речь</span>}
              {rendered.map((t, i) => {
                if (!t.trim()) return null
                const p = previewLine(t, profile)
                return (
                  <span key={i} className={p.cls}>
                    {p.text}
                  </span>
                )
              })}
            </div>
          </section>

          {errors.map((e) => (
            <Alert key={e}>{e}</Alert>
          ))}
        </div>

        <footer className="panel-foot">
          <span className={`save-state${dirty ? ' is-dirty' : ''}`}>{isNew ? 'Ещё не сохранена' : dirty ? 'Изменена' : 'Сохранена'}</span>
          <span className="grow" />
          {!isNew && (
            <button type="button" className="btn btn-sm btn-ghost" disabled={!dirty} onClick={() => setDraft(structuredClone(initial))}>
              Сбросить
            </button>
          )}
          <button type="button" className="btn btn-sm btn-primary" disabled={!dirty} onClick={() => save()}>
            Сохранить
          </button>
        </footer>
      </section>

      <section className="panel side" aria-label="Свойства отыгровки">
        <header className="panel-head">
          <h3>Свойства</h3>
        </header>
        <div className="panel-scroll inspector">
          <section className="group">
            <div className="kv">
              <span>Клавиша в игре</span>
              <HotkeyButton label="Клавиша отыгровки" value={draft.hotkey} conflict={!!owner} onChange={(hotkey) => setDraft((d) => ({ ...d, hotkey }))} />
            </div>
            <HotkeyHelp />
            {owner && (
              <Alert>
                <span>
                  {draft.hotkey} уже занята {owner.kind === 'bind' ? owner.label : `действием «${owner.label}»`}.
                </span>
                <div className="alert-actions">
                  <button type="button" className="btn btn-sm" onClick={() => save(true)}>
                    Переназначить
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDraft({ ...draft, hotkey: null })}>
                    Убрать
                  </button>
                </div>
              </Alert>
            )}
            <SwitchRow
              label="Enter после каждой строки"
              checked={draft.enterAfterEach}
              onChange={(enterAfterEach) => setDraft({ ...draft, enterAfterEach })}
            />
          </section>

          <section className="group" aria-label="Переменные">
            <h4>Вставить в строку {line + 1}</h4>
            <div className="vars">
              {VARIABLES.map((v) => {
                const value = renderLine(v.token, profile, settings.calc)
                return (
                  <button key={v.token} type="button" data-tip={v.label} onClick={() => insertVar(v.token)}>
                    <span className="mono">{v.token}</span>
                    <span className="value">{value && value !== v.token ? value : 'пусто'}</span>
                  </button>
                )
              })}
              <button type="button" data-tip="Форма по полу из профиля" onClick={() => insertVar('{снял|сняла}')}>
                <span className="mono">{'{м|ж}'}</span>
                <span className="value">{renderLine('{снял|сняла}', profile, [])}</span>
              </button>
            </div>
            {needsArticles && (
              <p className="hint">
                {'{статьи}'} берёт статьи из калькулятора в «Памятках»
                {settings.calc.length ? `: ${formatCalcArticles(settings.calc)}` : ' — сейчас там пусто'}.
              </p>
            )}
          </section>
        </div>
      </section>
    </>
  )
}
