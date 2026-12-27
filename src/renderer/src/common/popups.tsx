// Всплывающие части окна: подсказки у курсора, меню под кнопкой и вопрос «точно удалить?»
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'

// ---------- Подсказки ----------

interface Tip {
  text: string
  x: number
  y: number
  below: boolean
}

/** Любой элемент с атрибутом data-tip получает подсказку при наведении */
export function Tooltips() {
  const [tip, setTip] = useState<Tip | null>(null)

  useEffect(() => {
    let timer: number | undefined
    let current: HTMLElement | null = null
    const hide = () => {
      window.clearTimeout(timer)
      current = null
      setTip(null)
    }
    const onOver = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]') ?? null
      if (el === current) return
      hide()
      if (!el || e.buttons) return
      current = el
      timer = window.setTimeout(() => {
        if (!current?.isConnected) return
        const r = current.getBoundingClientRect()
        const below = r.top < 60
        setTip({ text: current.dataset.tip ?? '', x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below })
      }, 450)
    }
    window.addEventListener('pointerover', onOver)
    window.addEventListener('pointerdown', hide, true)
    window.addEventListener('wheel', hide, { passive: true })
    window.addEventListener('blur', hide)
    return () => {
      window.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', hide, true)
      window.removeEventListener('wheel', hide)
      window.removeEventListener('blur', hide)
      window.clearTimeout(timer)
    }
  }, [])

  if (!tip?.text) return null
  return createPortal(<TipBox tip={tip} />, document.body)
}

/** Подсказка не вылезает за край окна, какой бы длинной ни была */
function TipBox({ tip }: { tip: Tip }) {
  const box = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(tip.x)
  useEffect(() => {
    const half = (box.current?.offsetWidth ?? 0) / 2 + 8
    setX(Math.min(Math.max(tip.x, half), window.innerWidth - half))
  }, [tip])
  return (
    <div ref={box} className={`tooltip${tip.below ? ' is-below' : ''}`} style={{ left: x, top: tip.y }}>
      {tip.text}
    </div>
  )
}

// ---------- Меню под кнопкой ----------

/** Кнопка с выпадающим окошком; закрывается по клику мимо и по Esc */
export function Popover({
  button,
  children,
  className = 'tb-btn',
  label
}: {
  button: ReactNode
  children: (close: () => void) => ReactNode
  className?: string
  label: string
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="popover-wrap" ref={box}>
      <button
        type="button"
        className={`${className}${open ? ' is-open' : ''}`}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {button}
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label={label}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

// ---------- Вопрос ----------

interface Question {
  title: string
  text?: string
  /** Подпись кнопки-действия: «Удалить», «Добавить» */
  ok: string
  danger?: boolean
  resolve: (yes: boolean) => void
}

const useQuestion = create<{ q: Question | null }>(() => ({ q: null }))

/** Спросить в окне приложения; true — подтвердили */
export function ask(q: Omit<Question, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    useQuestion.getState().q?.resolve(false)
    useQuestion.setState({ q: { ...q, resolve } })
  })
}

export function AskHost() {
  const q = useQuestion((s) => s.q)

  useEffect(() => {
    if (!q) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      answer(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [q])

  const answer = (yes: boolean) => {
    useQuestion.getState().q?.resolve(yes)
    useQuestion.setState({ q: null })
  }

  if (!q) return null
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && answer(false)}>
      <section className="modal modal-ask" role="alertdialog" aria-label={q.title}>
        <h2 className="modal-title">{q.title}</h2>
        {q.text && <p className="modal-text">{q.text}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => answer(false)}>
            Отмена
          </button>
          <button type="button" className={`btn ${q.danger ? 'btn-danger' : 'btn-primary'}`} autoFocus onClick={() => answer(true)}>
            {q.ok}
          </button>
        </div>
      </section>
    </div>
  )
}
