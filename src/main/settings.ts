// Хранение настроек: %APPDATA%\fsvng-helper\settings.json
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  ACCENTS,
  DEFAULT_BINDS,
  DEFAULT_BINDS_V1,
  DEFAULT_CHECKLISTS,
  DEFAULT_CHECKLISTS_V1,
  DEFAULT_FAVORITES,
  DEFAULT_FAVORITES_V7,
  defaultProfile,
  defaultSettings,
  LICENSE_RANK,
  OLD_RIGHTS_TEXT,
  SCALE_MAX,
  SCALE_MIN,
  SETTINGS_REV,
  type Bind,
  type Settings
} from '../shared/settings'

export function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

const clamp = (v: unknown, min: number, max: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def

const sameKey = (a: string | null, b: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

/**
 * Стандартные отыгровки 0.2–0.3 → новый набор (версия настроек 2). Нетронутые старые убираются или
 * заменяются новыми, свои и изменённые остаются на месте.
 */
function migrateBinds(binds: Bind[], hotkeys: Settings['hotkeys']): Bind[] {
  const isOldDefault = (b: Bind) => DEFAULT_BINDS_V1[b.id] !== undefined && b.lines[0]?.text === DEFAULT_BINDS_V1[b.id]
  const kept = binds.filter((b) => !isOldDefault(b))
  const taken = [...Object.values(hotkeys), ...kept.map((b) => b.hotkey)]
  const free = (key: string | null) => (key && !taken.some((t) => sameKey(t, key)) ? key : null)

  const out: Bind[] = []
  for (const b of binds) {
    if (!isOldDefault(b)) {
      out.push(b)
      continue
    }
    const next = DEFAULT_BINDS.find((d) => d.id === b.id)
    if (!next) continue
    const hotkey = free(next.hotkey) ?? free(b.hotkey)
    taken.push(hotkey)
    out.push({ ...structuredClone(next), hotkey })
  }
  return out
}

/**
 * Стандартные «Задержание» и «Арест» → один «Задержание и Арест». Трогаем только
 * нетронутые: изменённые пользователем алгоритмы остаются как есть.
 */
function mergeDetentionAndArrest(s: Settings): Settings {
  const untouched = (id: 'detention' | 'arrest') =>
    s.checklists.find((c) => c.id === id && JSON.stringify(c.steps) === JSON.stringify(DEFAULT_CHECKLISTS_V1[id]))
  const detention = untouched('detention')
  const arrest = untouched('arrest')
  if (!detention) return s
  const merged = structuredClone(DEFAULT_CHECKLISTS.find((c) => c.id === 'detention')!)
  const checklists = s.checklists
    .filter((c) => c !== arrest)
    .map((c) => (c === detention ? merged : c))
  // Номера шагов поменялись — старые отметки больше не подходят
  const checks = { ...s.checks }
  delete checks.detention
  if (arrest) delete checks.arrest
  const checklistId = arrest && s.overlay.checklistId === 'arrest' ? 'detention' : s.overlay.checklistId
  return { ...s, checklists, checks, overlay: { ...s.overlay, checklistId } }
}

/**
 * Стандартный «Задержание и Арест» до 0.5.4 — 11 шагов, среди них «Предложить
 * государственного адвоката». По этим шагам узнаём нетронутый алгоритм: у кого
 * пользователь ничего не менял, тому заменяем на новую версию без адвоката.
 */
const OLD_DETENTION_STEPS = [
  'Есть основание по ст. 7 ПК: застигнут, 3+ очевидца, следы, видео, розыск или ориентировка',
  'Спецсредства при необходимости: наручники, дубинка, ЭШУ',
  'Представиться: удостоверение, должность, звание, фамилия (в маске — жетон, номер, позывной)',
  'Огласить статьи, которые вменяются',
  'Предложить государственного адвоката (ст. 8.3 ПК)',
  'Личный обыск (ст. 19 ПК)',
  'Доставить в отдел — на всё задержание не больше 60 минут',
  'Сообщить об аресте, назвать статьи и кратко их описать',
  'Личный обыск, изъять нелегальное в зиплок',
  'Заполнить личное дело: статьи или части статей с указанием кодекса',
  'Сохранить видеозапись 72 часа (ст. 10.4 ПК)'
]

/** Шаги стандартных алгоритмов до версии настроек 8 — по ним узнаём нетронутые */
const CHECKLIST_STEPS_V7: Record<string, string[]> = {
  detention: OLD_DETENTION_STEPS.filter((s) => !s.includes('адвоката')),
  official: [
    'Статья есть в перечне ч. 2 ст. 12 ПК — иначе только рапорт прокурору',
    'Вызвать СК, прокуратуру и руководство задержанного — ответ ждать 5 минут',
    'Прибытия ждать до 10 минут',
    'Никто не прибыл — продолжить и передать дело в СК'
  ],
  vehicle: [
    'Включить проблесковые маячки и следовать за ТС',
    'Потребовать остановиться через рупор',
    'После трёх проигнорированных требований — разрешённые законом силы и средства',
    'Огонь на поражение — только если иначе не остановить (ст. 57.2 ПК)'
  ],
  weapon: [
    'Невооружённый — только после двух предупреждений о применении оружия',
    'Вооружённый — предупредить и сделать выстрел в воздух',
    'Явная угроза жизни — можно без предупреждения',
    'Тайзер — после одного предупреждения',
    'После выстрела вызвать скорую или оказать помощь самому'
  ]
}

const sameSteps = (a: string[], b: string[] | undefined) => JSON.stringify(a) === JSON.stringify(b)

/**
 * 0.5.4: у «Задержание и Арест» убран шаг про адвоката, остальные стандартные
 * алгоритмы (госслужащий, транспорт, оружие, лицензия) — «просто список» без галочек.
 * Трогаем только нетронутые: изменённые пользователем остаются как есть.
 */
function dropAdvocateAndSimplifyLists(s: Settings): Settings {
  const plain = new Set(['official', 'vehicle', 'weapon', 'license'])
  let detentionChanged = false
  const checklists = s.checklists.map((c) => {
    if (c.id === 'detention' && JSON.stringify(c.steps) === JSON.stringify(OLD_DETENTION_STEPS)) {
      detentionChanged = true
      return structuredClone(DEFAULT_CHECKLISTS.find((d) => d.id === 'detention')!)
    }
    if (plain.has(c.id) && c.checkable !== false) {
      const steps = CHECKLIST_STEPS_V7[c.id] ?? DEFAULT_CHECKLISTS.find((d) => d.id === c.id)?.steps
      if (sameSteps(c.steps, steps)) return { ...c, checkable: false }
    }
    return c
  })
  if (!detentionChanged) return { ...s, checklists }
  // Был шаг 4 «адвокат», шаги ниже сдвинулись на один — пересчитываем отметки
  const checks = { ...s.checks }
  if (checks.detention) {
    checks.detention = checks.detention.filter((i) => i !== 4).map((i) => (i > 4 ? i - 1 : i))
    if (checks.detention.length === 0) delete checks.detention
  }
  return { ...s, checklists, checks }
}

/**
 * Версия 8: законы на 27.12.2026. Нетронутые «Права задержанного», алгоритмы и избранное
 * получают новый текст, добавляется «Выдача лицензии», алгоритмы о лицензиях видны с майора.
 * Своё и изменённое остаётся как есть; «Осмотреть квартиру на взлом» у прежних
 * пользователей не удаляем — в новый набор она просто не входит.
 */
function updateToCurrentLaws(s: Settings, raw: Partial<Settings>): void {
  if (raw.binds) {
    const rights = DEFAULT_BINDS.find((b) => b.id === 'rights')!
    s.binds = s.binds.map((b) =>
      b.lines.length === 1 && b.lines[0].text === OLD_RIGHTS_TEXT ? { ...b, lines: structuredClone(rights.lines) } : b
    )
  }
  if (raw.favorites && [...raw.favorites].sort().join() === [...DEFAULT_FAVORITES_V7].sort().join()) {
    s.favorites = [...DEFAULT_FAVORITES]
  }
  if (raw.checklists) {
    const checklists = s.checklists.map((c) => {
      const fresh = DEFAULT_CHECKLISTS.find((d) => d.id === c.id)
      if (c.id === 'license') return { ...c, minRank: LICENSE_RANK }
      return fresh && sameSteps(c.steps, CHECKLIST_STEPS_V7[c.id]) ? { ...c, source: fresh.source, steps: [...fresh.steps] } : c
    })
    if (!checklists.some((c) => c.id === 'license-issue')) {
      const at = checklists.findIndex((c) => c.id === 'license')
      const issue = structuredClone(DEFAULT_CHECKLISTS.find((c) => c.id === 'license-issue')!)
      checklists.splice(at < 0 ? checklists.length : at, 0, issue)
    }
    s.checklists = checklists
  }
}

/** Достраивает настройки из файла значениями по умолчанию (новые поля в новых версиях) */
export function normalizeSettings(raw: Partial<Settings>): Settings {
  const def = defaultSettings()
  // В 0.2.0 были клавиши «стекло» и «памятки» — панель заняла их место
  const oldKeys = (raw.hotkeys ?? {}) as Record<string, string | null | undefined>
  const hotkey = (key: keyof Settings['hotkeys'], legacy?: string) =>
    oldKeys[key] !== undefined ? (oldKeys[key] ?? null) : legacy && oldKeys[legacy] !== undefined ? (oldKeys[legacy] ?? null) : def.hotkeys[key]

  const s: Settings = {
    ...def,
    ...raw,
    version: 1,
    hotkeys: {
      window: hotkey('window'),
      panel: hotkey('panel', 'memos'),
      interact: hotkey('interact'),
      step: hotkey('step'),
      stepBack: hotkey('stepBack'),
      stop: hotkey('stop')
    },
    chat: { ...def.chat, ...raw.chat },
    ui: { ...def.ui, ...raw.ui },
    overlay: { ...def.overlay, ...raw.overlay },
    game: { ...def.game, ...raw.game },
    checks: { ...raw.checks }
  }
  // Пользователи 0.2.0 уже настроились — мастер им не нужен
  if (raw.onboarded === undefined && raw.version !== undefined) s.onboarded = true
  // Цвета 0.2.0 убраны из палитры — переходим на цвет Росгвардии
  if (!ACCENTS.some((a) => a.color.toLowerCase() === s.ui.accent?.toLowerCase())) s.ui.accent = def.ui.accent
  // Поля прошлых версий: «всегда поверх» (поверх игры теперь только панель) и «стекло»
  for (const old of ['alwaysOnTop', 'glassOpacity']) delete (s.ui as Partial<Record<string, unknown>>)[old]
  s.ui.scale = clamp(s.ui.scale, SCALE_MIN, SCALE_MAX, def.ui.scale)
  s.overlay.scale = clamp(s.overlay.scale, SCALE_MIN, SCALE_MAX, def.overlay.scale)
  if (!Array.isArray(s.profiles) || s.profiles.length === 0) s.profiles = def.profiles
  s.profiles = s.profiles.map((p) => ({ ...defaultProfile(), ...p }))
  if (!s.profiles.some((p) => p.id === s.activeProfileId)) s.activeProfileId = s.profiles[0].id
  for (const key of ['binds', 'favorites', 'bookmarks', 'checklists', 'calc', 'calcAlt'] as const) {
    if (!Array.isArray(s[key])) (s as unknown as Record<string, unknown>)[key] = def[key]
  }
  s.calcAlt = s.calcAlt.filter((k) => s.calc.includes(k))

  // Новые клавиши шагов не должны отнять клавишу у своих отыгровок
  for (const key of ['step', 'stepBack'] as const) {
    if (oldKeys[key] !== undefined) continue
    const others = [...Object.entries(s.hotkeys).filter(([k]) => k !== key).map(([, v]) => v), ...s.binds.map((b) => b.hotkey)]
    if (others.some((o) => sameKey(o, s.hotkeys[key]))) s.hotkeys[key] = null
  }

  // Разовые обновления для файлов прошлых версий (у новых настроек всё уже по умолчанию)
  const old = raw as Partial<Settings> & { bindsRev?: number }
  const rev = old.rev ?? old.bindsRev ?? 1
  if (raw.binds && rev < 2) s.binds = migrateBinds(s.binds, s.hotkeys)
  if (raw.chat && rev < 3) s.chat.method = 'paste'
  // Новые стандартные алгоритмы добавляются к своим, ничего не удаляя
  if (raw.checklists && rev < 4 && !s.checklists.some((c) => c.id === 'license')) {
    s.checklists = [...s.checklists, structuredClone(DEFAULT_CHECKLISTS.find((c) => c.id === 'license')!)]
  }
  if (raw.checklists && rev < 5) Object.assign(s, mergeDetentionAndArrest(s))
  if (raw.checklists && rev < 6) Object.assign(s, dropAdvocateAndSimplifyLists(s))
  // Краповый был цветом по умолчанию у прошлого вида. Кто выбрал другой — у того он и останется
  if (raw.ui && rev < 7 && s.ui.accent.toLowerCase() === '#b3243b') s.ui.accent = def.ui.accent
  if (rev < 8) {
    updateToCurrentLaws(s, raw)
    if (s.onboarded) s.seenNews = 0
  }
  if (!['all', 'important', 'off'].includes(s.overlay.toasts)) s.overlay.toasts = 'all'
  delete (s as Partial<Settings> & { bindsRev?: number }).bindsRev
  s.rev = SETTINGS_REV
  return s
}

export function loadSettings(): { settings: Settings; error?: string } {
  const path = settingsPath()
  if (!existsSync(path)) return { settings: defaultSettings() }
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')) as Partial<Settings>
    return { settings: normalizeSettings(raw) }
  } catch (e) {
    return { settings: defaultSettings(), error: `Настройки не прочитаны (${(e as Error).message}), загружены стандартные` }
  }
}

/** Пишем через временный файл, чтобы не испортить настройки при сбое */
export function writeSettings(settings: Settings): void {
  const path = settingsPath()
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp`
  writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8')
  renameSync(tmp, path)
}