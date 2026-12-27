import { Fragment, useMemo, useState } from 'react'
import { LAW_SOURCES } from '../../../shared/laws'
import { CopyButton, MeasureSwitch } from '../common/calc'
import { Masonry } from '../common/Masonry'
import {
  buildMemos,
  calculate,
  filterMemos,
  formatFineRange,
  formatYears,
  partLabel,
  type MemoItem
} from '../common/memos'
import { api, useSettings, useStore, type MemoFilter } from '../common/store'
import { Empty, Icon, LawBadge, plural, Stars } from '../common/ui'

/** Сколько карточек рисовать сразу — остальные по кнопке */
const PAGE = 80

export function MemosPage() {
  const settings = useSettings()
  const docs = useStore((s) => s.docs)
  const lawsLoading = useStore((s) => s.app!.lawsLoading)
  const query = useStore((s) => s.memoQuery)
  const filter = useStore((s) => s.memoFilter)
  const setQuery = useStore((s) => s.setMemoQuery)
  const setFilter = useStore((s) => s.setMemoFilter)
  const [limit, setLimit] = useState(PAGE)
  const [calcOpen, setCalcOpen] = useState(true)

  const memos = useMemo(() => buildMemos(docs), [docs])
  const list = filterMemos(memos, query, filter, settings.favorites)
  const noLaws = !docs.uk && !docs.koap
  // «Все» без поиска — разбиваем по законам
  const grouped = filter === 'all' && !query.trim()

  const count = (f: MemoFilter) =>
    f === 'all' ? memos.length : f === 'fav' ? memos.filter((m) => settings.favorites.includes(m.key)).length : memos.filter((m) => m.law === f).length
  const pick = (f: MemoFilter) => {
    setFilter(f)
    setLimit(PAGE)
  }
  const title = filter === 'fav' ? 'Избранное' : filter === 'all' ? 'Все памятки' : LAW_SOURCES.find((s) => s.id === filter)!.title

  return (
    <div className={`workspace narrow-left${calcOpen ? '' : ' no-side'}`}>
      <section className="panel" aria-label="Разделы памяток">
        <header className="panel-head">
          <h3>Памятки</h3>
        </header>
        <div className="panel-scroll nav-list" role="group" aria-label="Раздел">
          <button type="button" aria-pressed={filter === 'fav'} onClick={() => pick('fav')}>
            <Icon name="star" size={15} />
            <span className="grow">Избранное</span>
            <span className="n">{count('fav')}</span>
          </button>
          <button type="button" aria-pressed={filter === 'all'} onClick={() => pick('all')}>
            <Icon name="memo" size={15} />
            <span className="grow">Все</span>
            <span className="n">{count('all')}</span>
          </button>
          <div className="nav-sep" />
          {LAW_SOURCES.map((s) => (
            <button key={s.id} type="button" aria-pressed={filter === s.id} data-tip={s.title} onClick={() => pick(s.id)}>
              <LawBadge law={s.id} />
              <span className="grow">{s.short}</span>
              <span className="n">{count(s.id)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel" aria-label={title}>
        <header className="panel-head">
          <label className="search grow">
            <Icon name="search" size={15} />
            <input
              type="search"
              placeholder="Номер или слово: 44, 8.7, кража, бронежилет"
              aria-label="Поиск по памяткам"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setLimit(PAGE)
              }}
            />
            {query && (
              <button type="button" className="icon-btn small" aria-label="Очистить поиск" onClick={() => setQuery('')}>
                <Icon name="close" size={13} />
              </button>
            )}
          </label>
          <button
            type="button"
            className={`icon-btn${calcOpen ? ' is-on' : ''}`}
            aria-label="Калькулятор"
            aria-pressed={calcOpen}
            data-tip={calcOpen ? 'Спрятать калькулятор' : 'Показать калькулятор'}
            onClick={() => setCalcOpen((v) => !v)}
          >
            <Icon name="calc" />
          </button>
        </header>
        <div className="panel-scroll cards">
          {noLaws && (
            <Empty
              icon="law"
              title={lawsLoading ? 'Загружаю законы с форума…' : 'Законы ещё не загружены'}
              action={
                !lawsLoading && (
                  <button type="button" className="btn" onClick={() => api.refreshLaws()}>
                    <Icon name="refresh" size={15} />
                    Загрузить с форума
                  </button>
                )
              }
            >
              Памятки собираются из текста законов на форуме RMRP.
            </Empty>
          )}
          {list.length === 0 &&
            !noLaws &&
            (filter === 'fav' && !query ? (
              <Empty icon="star" title="В избранном пусто">
                Откройте «Все» и отметьте звёздочкой нужные статьи — они появятся здесь и в панели поверх игры.
              </Empty>
            ) : (
              <Empty icon="search" title="Ничего не нашлось">
                Попробуйте номер статьи или другое слово.
              </Empty>
            ))}

          {grouped ? (
            LAW_SOURCES.map((src) => {
              const items = list.filter((i) => i.law === src.id)
              if (!items.length) return null
              return (
                <Fragment key={src.id}>
                  <h4 className="cards-title">{src.title}</h4>
                  <Masonry items={items} keyOf={memoKey} render={renderMemo} minColumn={290} gap={8} />
                </Fragment>
              )
            })
          ) : (
            <Masonry items={list.slice(0, limit)} keyOf={memoKey} render={renderMemo} minColumn={290} gap={8} />
          )}
          {!grouped && list.length > limit && (
            <button type="button" className="btn more" onClick={() => setLimit((l) => l + PAGE)}>
              Показать ещё
            </button>
          )}
        </div>
      </section>

      {calcOpen && <CalcPanel memos={memos} />}
    </div>
  )
}

const memoKey = (item: MemoItem) => item.key
const renderMemo = (item: MemoItem) => <MemoCard item={item} />

export function MemoCard({ item }: { item: MemoItem }) {
  const settings = useSettings()
  const patchSettings = useStore((s) => s.patchSettings)
  const toggleCalc = useStore((s) => s.toggleCalc)
  const openLaw = useStore((s) => s.openLaw)
  const fav = settings.favorites.includes(item.key)
  const single = item.parts.length === 1

  const toggleFav = () =>
    patchSettings((s) => ({
      ...s,
      favorites: fav ? s.favorites.filter((k) => k !== item.key) : [...s.favorites, item.key]
    }))

  return (
    <article className="memo">
      <header className="memo-head">
        <LawBadge law={item.law} />
        <span className="memo-num">ст. {item.number}</span>
        <span className="grow" />
        <button type="button" className="icon-btn small" aria-label={`Полный текст ст. ${item.number}`} data-tip="Полный текст" onClick={() => openLaw(item.law, item.number)}>
          <Icon name="book" size={14} />
        </button>
        <button
          type="button"
          className={`icon-btn small star${fav ? ' is-on' : ''}`}
          aria-label={fav ? 'Убрать из избранного' : 'В избранное'}
          data-tip={fav ? 'Убрать из избранного' : 'В избранное'}
          aria-pressed={fav}
          onClick={toggleFav}
        >
          <Icon name="star" size={14} filled={fav} />
        </button>
      </header>
      <h3>{item.title}</h3>

      {item.points.length > 0 && (
        <ul>
          {item.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {item.parts.length > 0 && (
        <div className="memo-parts">
          {item.parts.map((part) => (
            <label key={part.key} data-tip={settings.calc.includes(part.key) ? 'Убрать из калькулятора' : 'Добавить в калькулятор'}>
              <input
                type="checkbox"
                checked={settings.calc.includes(part.key)}
                onChange={() => toggleCalc(part.key)}
                aria-label={`В калькулятор: ${partLabel(item, part)}`}
              />
              <span className="grow">
                <span className="memo-penalty">
                  {!single && <b>ч. {part.part} — </b>}
                  {part.summary} <Stars count={part.penalty.stars} />
                </span>
                {single
                  ? item.court && <span className="memo-text">Определяет суд</span>
                  : part.text && <span className="memo-text">{part.text}</span>}
              </span>
            </label>
          ))}
        </div>
      )}
    </article>
  )
}

// ---------- Калькулятор ----------

function CalcPanel({ memos }: { memos: MemoItem[] }) {
  const settings = useSettings()
  const toggleCalc = useStore((s) => s.toggleCalc)
  const clearCalc = useStore((s) => s.clearCalc)
  const r = calculate(settings.calc, settings.calcAlt, memos)
  const articlesBind = settings.binds.find((b) => /\{статьи\}/i.test(b.lines.map((l) => l.text).join(' ')))
  const hasFine = !!(r.ukFine || r.koapFine)
  const hasJail = r.prisonYears > 0 || r.koapArrestDays > 0

  return (
    <aside className="panel side" aria-label="Калькулятор наказания">
      <header className="panel-head">
        <h3>Калькулятор</h3>
        {settings.calc.length > 0 && (
          <>
            <span className="panel-count">{settings.calc.length}</span>
            <span className="grow" />
            <button type="button" className="tool-btn" onClick={clearCalc}>
              Очистить
            </button>
          </>
        )}
      </header>

      {settings.calc.length === 0 ? (
        <Empty icon="calc" title="Статей пока нет">
          Отметьте статью галочкой — здесь сложатся срок, штраф и розыск.
        </Empty>
      ) : (
        <div className="panel-scroll inspector">
          <div className="picks">
            {r.picks.map((pick) => (
              <div key={pick.part.key} className="pick">
                <span className="grow">
                  <span className="pick-num">
                    {pick.item.law === 'uk' ? 'УК' : 'КоАП'} {partLabel(pick.item, pick.part)}
                  </span>
                  <span className="pick-title" title={pick.item.title}>
                    {pick.item.title}
                  </span>
                </span>
                <MeasureSwitch pick={pick} />
                <button type="button" className="icon-btn small" aria-label={`Убрать ${partLabel(pick.item, pick.part)}`} onClick={() => toggleCalc(pick.part.key)}>
                  <Icon name="close" size={13} />
                </button>
              </div>
            ))}
          </div>

          <section className="group">
            {r.prisonYears > 0 && (
              <Total
                label="Лишение свободы"
                value={formatYears(r.prisonYears)}
                note={`Сроки складываются, но не больше 15 лет (ч. 2 ст. 30 УК)${r.prisonCapped ? ' — упёрлись в предел' : ''}.${
                  r.arrestToPrison ? ' Арест по КоАП заменён одним годом (ч. 4 ст. 30 УК).' : ''
                }`}
              />
            )}
            {r.ukFine && (
              <Total
                label="Уголовный штраф вместо срока"
                value={formatFineRange(r.ukFine)}
                note="Решается по каждой статье отдельно, на усмотрение сотрудника (ч. 2 ст. 13 ПК). Отказ платить — срок по этой же статье (ч. 7 ст. 4 ПК)."
              />
            )}
            {r.koapFine && (
              <Total
                label="Штрафы КоАП"
                value={formatFineRange(r.koapFine)}
                note="Одну статью дважды подряд не штрафуют (ст. 4.5 КоАП). Отказ платить — арест, если он есть в статье (ст. 4.6)."
              />
            )}
            {r.koapArrestDays > 0 && (
              <Total label="Административный арест" value={`${r.koapArrestDays} ${plural(r.koapArrestDays, 'сутки', 'суток', 'суток')}`} />
            )}
            {r.stars > 0 && (
              <div className="kv">
                <span>Розыск</span>
                <Stars count={r.stars} />
              </div>
            )}
          </section>

          {hasJail && (
            <section className="group">
              <h4>В личное дело — за что лишают свободы</h4>
              <p className="articles">{r.jailText}</p>
              <CopyButton text={r.jailText} label="Копировать" className="btn btn-sm btn-primary" />
            </section>
          )}
          {hasFine && (
            <section className="group">
              <h4>В протокол — за что штраф</h4>
              <p className="articles">{r.fineText}</p>
              <CopyButton text={r.fineText} label="Копировать" className={`btn btn-sm${hasJail ? '' : ' btn-primary'}`} />
            </section>
          )}

          <p className="hint">
            {articlesBind
              ? `Отыгровка «${articlesBind.name}»${articlesBind.hotkey ? ` (${articlesBind.hotkey})` : ''} огласит все статьи в чат.`
              : 'Переменная {статьи} в отыгровке подставит все отмеченные статьи в чат.'}{' '}
            Итог ориентировочный — решение за сотрудником.
          </p>
        </div>
      )}
    </aside>
  )
}

function Total({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="total">
      <span className="total-label">{label}</span>
      <span className="total-value">{value}</span>
      {note && <span className="hint">{note}</span>}
    </div>
  )
}
