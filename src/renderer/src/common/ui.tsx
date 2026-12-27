import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Bookmark,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Copy,
  Gamepad2,
  GripVertical,
  Info,
  Keyboard,
  ListChecks,
  MessageSquareText,
  Minus,
  MousePointer2,
  Move,
  NotebookText,
  Palette,
  PanelRight,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  ShieldCheck,
  Square,
  SquareArrowOutUpRight,
  Star,
  Trash2,
  TriangleAlert,
  User,
  X,
  type LucideIcon
} from 'lucide-react'
import type { ReactNode } from 'react'
import { lawSource, type LawId } from '../../../shared/laws'
import emblemUrl from '../assets/emblem.svg'

const ICONS = {
  minus: Minus,
  close: X,
  chat: MessageSquareText,
  memo: NotebookText,
  law: Scale,
  book: BookOpen,
  sliders: Settings2,
  search: Search,
  plus: Plus,
  clock: Clock,
  up: ChevronUp,
  down: ChevronDown,
  back: ChevronLeft,
  warning: TriangleAlert,
  pencil: Pencil,
  upload: ArrowUpFromLine,
  download: ArrowDownToLine,
  trash: Trash2,
  refresh: RefreshCw,
  undo: RotateCcw,
  external: SquareArrowOutUpRight,
  copy: Copy,
  grip: GripVertical,
  calc: Calculator,
  checklist: ListChecks,
  maximize: Square,
  panel: PanelRight,
  keyboard: Keyboard,
  user: User,
  palette: Palette,
  bell: Bell,
  game: Gamepad2,
  info: Info,
  check: Check,
  cursor: MousePointer2,
  move: Move,
  admin: ShieldCheck,
  play: Play,
  star: Star,
  bookmark: Bookmark,
  stop: Square
} satisfies Record<string, LucideIcon>

export type IconName = keyof typeof ICONS

/** Эти значки всегда с заливкой — контуром они читаются хуже */
const SOLID = new Set<IconName>(['play', 'stop'])

export function Icon({ name, size = 16, filled }: { name: IconName; size?: number; filled?: boolean }) {
  const Glyph = ICONS[name]
  return <Glyph size={size} aria-hidden="true" fill={filled || SOLID.has(name) ? 'currentColor' : 'none'} />
}

/** Значок приложения — тот же рисунок, что у .exe и в трее (scripts/make-icon.cjs) */
export function Emblem({ size = 22 }: { size?: number }) {
  return <img src={emblemUrl} width={size} height={size} alt="" className="emblem" draggable={false} />
}

export function Kbd({ children, accent, className = '' }: { children: ReactNode; accent?: boolean; className?: string }) {
  return <kbd className={`${accent ? 'is-on ' : ''}${className}`}>{children}</kbd>
}

export function LawBadge({ law }: { law: LawId }) {
  return <span className={`law-badge ${law}`}>{lawSource(law).badge}</span>
}

export function Stars({ count }: { count?: number }) {
  if (!count) return null
  return (
    <span className="stars" data-tip={`Уровень розыска по СПРП: ${count}`} aria-label={`Розыск по СПРП: ${count}`}>
      СПРП
      <span className="stars-row" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <Star key={i} size={10} fill="currentColor" />
        ))}
      </span>
    </span>
  )
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="alert" role="alert">
      <Icon name="warning" size={15} />
      <div className="alert-body">{children}</div>
    </div>
  )
}

/** Пустое место с объяснением, что здесь будет и что нажать */
export function Empty({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={20} />
      </div>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Строка с переключателем: нажимается целиком */
export function SwitchRow({
  checked,
  onChange,
  icon,
  label,
  hint
}: {
  checked: boolean
  onChange: (v: boolean) => void
  icon?: IconName
  label: string
  hint?: ReactNode
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch-row" onClick={() => onChange(!checked)}>
      {icon && <Icon name={icon} />}
      <span className="switch-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  )
}

export function plural(n: number, one: string, few: string, many: string): string {
  const n10 = n % 10
  const n100 = n % 100
  if (n10 === 1 && n100 !== 11) return one
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few
  return many
}

export function formatDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function normalize(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е')
}
