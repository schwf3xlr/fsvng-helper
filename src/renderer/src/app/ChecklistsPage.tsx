import { useState } from 'react'
import { isCheckable, panelChecklist, uid, visibleChecklists, type Checklist } from '../../../shared/settings'
import { ask } from '../common/popups'
import { api, useSettings, useStore } from '../common/store'
import { Empty, Icon, Kbd, Segmented, SwitchRow } from '../common/ui'

export function ChecklistsPage() {
  const settings = useSettings()
  const patchSettings = useStore((s) => s.patchSettings)
  const visible = visibleChecklists(settings)
  const inPanel = panelChecklist(settings)
  const [selected, setSelected] = useState<string | null>(inPanel?.id ?? null)
  const [editing, setEditing] = useState(false)

  const list = visible.find((c) => c.id === selected) ?? visible[0]

  const add = () => {
    const created: Checklist = { id: uid(), title: 'Новый алгоритм', steps: ['Первый шаг'], checkable: true }
    patchSettings((s) => ({ ...s, checklists: [...s.checklists, created] }))
    setSelected(created.id)
    setEditing(true)
  }

  return (
    <div className="workspace">
      <section className="panel" aria-label="Список алгоритмов">
        <header className="panel-head">
          <h3>Алгоритмы</h3>
          <span className="panel-count">{visible.length}</span>
          <span className="grow" />
          <button type="button" className="tool-btn" onClick={add}>
            <Icon name="plus" size={15} />
            Новый
          </button>
        </header>
        <div className="panel-scroll list">
          {visible.map((c) => {
            const done = c.steps.filter((_, i) => settings.checks[c.id]?.includes(i)).length
            return (
              <div key={c.id} className="list-item">
                <button
                  type="button"
                  className="list-open"
                  aria-current={c.id === list?.id}
                  onClick={() => {
                    setSelected(c.id)
                    setEditing(false)
                  }}
                >
                  <span className="grow">
                    <span className="list-name">{c.title}</span>
                    {c.source && <span className="list-sub">{c.source}</span>}
                  </span>
                  {isCheckable(c) && (
                    <span className="list-meta">
                      {done}/{c.steps.length}
                    </span>
                  )}
                  {c.id === inPanel?.id && (
                    <span className="list-flag" data-tip="Показывается в игровой панели">
                      <Icon name="panel" size={14} />
                    </span>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {!list ? (
        <section className="panel fill">
          <Empty
            icon="checklist"
            title="Алгоритмов нет"
            action={
              <button type="button" className="btn btn-primary" onClick={add}>
                <Icon name="plus" size={15} />
                Новый алгоритм
              </button>
            }
          >
            Добавьте порядок действий, который нужен под рукой: задержание, остановка транспорта, доклад.
          </Empty>
        </section>
      ) : (
        <>
          {editing ? (
            <ChecklistEditor key={list.id} list={list} onDone={() => setEditing(false)} />
          ) : (
            <ChecklistView list={list} onEdit={() => setEditing(true)} />
          )}
          <ChecklistSide list={list} inPanel={list.id === inPanel?.id} />
        </>
      )}
    </div>
  )
}

export function useChecklistToggle(list: Checklist) {
  const checks = useSettings().checks[list.id] ?? []
  const patchSettings = useStore((s) => s.patchSettings)
  const done = list.steps.filter((_, i) => checks.includes(i)).length
  const next = list.steps.findIndex((_, i) => !checks.includes(i))
  const toggle = (i: number) =>
    patchSettings((s) => {
      const cur = s.checks[list.id] ?? []
      return { ...s, checks: { ...s.checks, [list.id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] } }
    })
  const reset = () => patchSettings((s) => ({ ...s, checks: { ...s.checks, [list.id]: [] } }))
  return { checks, done, next, toggle, reset }
}

export function ChecklistSteps({ list }: { list: Checklist }) {
  const { checks, next, toggle } = useChecklistToggle(list)
  if (!isCheckable(list)) {
    return (
      <ol className="steps plain">
        {list.steps.map((step, i) => (
          <li key={i}>
            <span className="step-num">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    )
  }
  return (
    <ol className="steps">
      {list.steps.map((step, i) => {
        const checked = checks.includes(i)
        return (
          <li key={i}>
            <label className={checked ? 'done' : i === next ? 'next' : ''}>
              <input type="checkbox" checked={checked} onChange={() => toggle(i)} />
              <span>{step}</span>
            </label>
          </li>
        )
      })}
    </ol>
  )
}

function ChecklistView({ list, onEdit }: { list: Checklist; onEdit: () => void }) {
  const { done, next, reset } = useChecklistToggle(list)
  const checkable = isCheckable(list)
  const finished = done === list.steps.length

  return (
    <section className="panel" aria-label={list.title}>
      <header className="panel-head">
        <h3>{list.title}</h3>
        {list.source && <span className="head-sub">{list.source}</span>}
        <span className="grow" />
        <button type="button" className="tool-btn" onClick={onEdit}>
          <Icon name="pencil" size={13} />
          Изменить
        </button>
      </header>
      <div className="panel-scroll reading">
        <ChecklistSteps list={list} />
      </div>
      {checkable && (
        <footer className="panel-foot">
          <span className="save-state">{finished ? 'Готово' : `Шаг ${next + 1} из ${list.steps.length}`}</span>
          <div className={`progress grow${finished ? ' is-done' : ''}`} aria-hidden="true">
            <div style={{ width: `${(done / Math.max(1, list.steps.length)) * 100}%` }} />
          </div>
          <button type="button" className="btn btn-sm btn-ghost" disabled={done === 0} onClick={reset}>
            Сбросить
          </button>
        </footer>
      )}
    </section>
  )
}

/** Справа — всё, что меняется одним нажатием, без режима правки */
function ChecklistSide({ list, inPanel }: { list: Checklist; inPanel: boolean }) {
  const patchSettings = useStore((s) => s.patchSettings)
  const { step, stepBack, panel: panelKey } = useSettings().hotkeys
  const panel = useStore((s) => s.app!.panel)
  const checkable = isCheckable(list)

  return (
    <section className="panel side" aria-label="Свойства алгоритма">
      <header className="panel-head">
        <h3>Свойства</h3>
      </header>
      <div className="panel-scroll inspector">
        <section className="group">
          <h4>Вид</h4>
          <Segmented
            label="Вид алгоритма"
            value={checkable ? 'check' : 'plain'}
            options={[
              { value: 'check', label: 'С галочками' },
              { value: 'plain', label: 'Просто список' }
            ]}
            onChange={(v) =>
              patchSettings((s) => ({
                ...s,
                checklists: s.checklists.map((c) => (c.id === list.id ? { ...c, checkable: v === 'check' } : c))
              }))
            }
          />
          <p className="hint">
            {checkable ? 'Шаги отмечаются по ходу — мышью или клавишей в игре.' : 'Шпаргалка без отметок: шаги просто пронумерованы.'}
          </p>
          {list.minRank && <p className="hint">Виден только со звания «{list.minRank}» и выше.</p>}
        </section>

        <section className="group">
          <h4>В игре</h4>
          {inPanel ? (
            <div className="note-line">
              <Icon name="check" size={15} />
              Этот алгоритм открыт в панели
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-block"
              onClick={() => patchSettings((s) => ({ ...s, overlay: { ...s.overlay, checklistId: list.id } }))}
            >
              <Icon name="panel" size={15} />
              Показывать в игре
            </button>
          )}
          <SwitchRow label="Панель в игре" checked={panel !== 'hidden'} onChange={(on) => api.panelAction(on ? 'passive' : 'hidden')} />
          <div className="tips">
            {checkable && step && (
              <div className="tip">
                Отметить шаг <Kbd>{step}</Kbd>
              </div>
            )}
            {checkable && stepBack && (
              <div className="tip">
                Снять отметку <Kbd>{stepBack}</Kbd>
              </div>
            )}
            {panelKey && (
              <div className="tip">
                Показать или скрыть панель <Kbd>{panelKey}</Kbd>
              </div>
            )}
          </div>
        </section>
      </div>
    </section>
  )
}

function ChecklistEditor({ list, onDone }: { list: Checklist; onDone: () => void }) {
  const patchSettings = useStore((s) => s.patchSettings)
  const [title, setTitle] = useState(list.title)
  const [source, setSource] = useState(list.source ?? '')
  const [steps, setSteps] = useState(list.steps.join('\n'))

  const save = () => {
    const clean = steps
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    patchSettings((s) => ({
      ...s,
      checklists: s.checklists.map((c) =>
        c.id === list.id ? { ...c, title: title.trim() || 'Без названия', source: source.trim() || undefined, steps: clean } : c
      ),
      checks: { ...s.checks, [list.id]: [] }
    }))
    onDone()
  }

  const remove = async () => {
    if (!(await ask({ title: 'Удалить алгоритм?', text: `«${list.title}» исчезнет из списка и из панели в игре.`, ok: 'Удалить', danger: true }))) return
    patchSettings((s) => ({ ...s, checklists: s.checklists.filter((c) => c.id !== list.id) }))
    onDone()
  }

  return (
    <section className="panel" aria-label="Редактор алгоритма">
      <header className="panel-head">
        <h3>Правка алгоритма</h3>
        <span className="grow" />
        <button type="button" className="icon-btn danger" aria-label="Удалить алгоритм" data-tip="Удалить" onClick={remove}>
          <Icon name="trash" size={15} />
        </button>
      </header>
      <div className="panel-scroll editor form">
        <div className="field-grid">
          <label className="field">
            Название
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            Основание
            <input className="input" value={source} placeholder="ст. 10 ПК" onChange={(e) => setSource(e.target.value)} />
          </label>
        </div>
        <label className="field stretch">
          Шаги — по одному на строку
          <textarea className="input" rows={12} value={steps} onChange={(e) => setSteps(e.target.value)} />
        </label>
      </div>
      <footer className="panel-foot">
        <span className="grow" />
        <button type="button" className="btn btn-sm btn-ghost" onClick={onDone}>
          Отмена
        </button>
        <button type="button" className="btn btn-sm btn-primary" onClick={save}>
          Сохранить
        </button>
      </footer>
    </section>
  )
}
