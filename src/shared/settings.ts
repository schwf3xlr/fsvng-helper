// Настройки приложения и данные по умолчанию (УФСВНГ по Арбатскому ФО)

export type Gender = 'm' | 'f'

export interface Profile {
  id: string
  name: string
  surname: string
  rank: string
  unit: string
  /** Статический ID в игре: «748-161». Из него получается номер жетона */
  staticId: string
  /** Номер жетона из версий до 0.6: действует, пока не указан статик */
  badge: string
  callsign: string
  gender: Gender
}

export interface BindLine {
  text: string
  /** Пауза после строки, мс; null — общая из настроек */
  delayMs: number | null
}

export interface Bind {
  id: string
  name: string
  hotkey: string | null
  lines: BindLine[]
  /** Нажимать Enter после каждой строки (иначе текст остаётся в поле чата) */
  enterAfterEach: boolean
}

export interface Checklist {
  id: string
  title: string
  /** Откуда взято: «ст. 10 ПК» */
  source?: string
  steps: string[]
  /** false — просто список шагов, без галочек */
  checkable?: boolean
  /** С какого звания алгоритм виден: «Майор полиции». Не указано — всем */
  minRank?: string
}

export const isCheckable = (c: Checklist) => c.checkable !== false

export type HotkeyAction = 'window' | 'panel' | 'interact' | 'step' | 'stepBack' | 'stop'

export const HOTKEY_ACTIONS: { id: HotkeyAction; label: string; hint?: string }[] = [
  { id: 'window', label: 'Окно приложения', hint: 'открыть или спрятать' },
  { id: 'panel', label: 'Панель в игре', hint: 'показать или спрятать, мышь остаётся у игры' },
  { id: 'interact', label: 'Управлять панелью', hint: 'курсор, поиск, кнопки; Esc — назад в игру' },
  { id: 'step', label: 'Отметить шаг алгоритма', hint: 'следующий шаг в панели — без мыши' },
  { id: 'stepBack', label: 'Снять отметку шага', hint: 'вернуть последний отмеченный шаг' },
  { id: 'stop', label: 'Остановить отыгровку' }
]

/** Клавиши, которые занимает сама игра: хоткей сработает, но игра тоже отреагирует */
export const RESERVED_KEYS: Record<string, string> = {
  Home: 'в GTA V открывает оверлей Rockstar — с ним появляется курсор мыши',
  Escape: 'открывает меню игры',
  Tab: 'в игре — выбор оружия',
  T: 'открывает чат',
  Enter: 'отправляет сообщение в чат'
}

/** Чем клавиша без модификаторов мешает в игре; null — не мешает */
export function reservedKeyNote(hotkey: string | null): string | null {
  if (!hotkey || hotkey.includes('+')) return null
  return RESERVED_KEYS[hotkey] ?? null
}

export type PanelTab = 'memos' | 'search' | 'checklist' | 'binds'

/** Уведомления в игре: все, только предупреждения и ошибки, выключены */
export type ToastMode = 'all' | 'important' | 'off'

export const TOAST_MODES: { value: ToastMode; label: string; hint: string }[] = [
  { value: 'all', label: 'Все', hint: 'Ход отправки отыгровки, готово, предупреждения' },
  { value: 'important', label: 'Только важные', hint: 'Только когда что-то не так: отыгровка не ушла, игра не в фокусе' },
  { value: 'off', label: 'Выключены', hint: 'Ничего не всплывает поверх игры' }
]

/** Показывать ли уведомление такого вида при выбранном режиме */
export function toastAllowed(mode: ToastMode, kind: 'info' | 'run' | 'ok' | 'warn' | 'error'): boolean {
  if (mode === 'off') return false
  if (mode === 'important') return kind === 'warn' || kind === 'error'
  return true
}

export type InputMethod = 'keys' | 'paste'

export interface Settings {
  version: 1
  profiles: Profile[]
  activeProfileId: string
  binds: Bind[]
  hotkeys: Record<HotkeyAction, string | null>
  chat: {
    openKey: string
    method: InputMethod
    openDelayMs: number
    lineDelayMs: number
    closeWithEnter: boolean
  }
  ui: {
    accent: string
    /** Масштаб окна, % (SCALE_MIN–SCALE_MAX) */
    scale: number
    autostart: boolean
    lawFontSize: number
  }
  /** Панель поверх игры */
  overlay: {
    /** Положение левого верхнего угла в процентах экрана; null — справа по умолчанию */
    x: number | null
    y: number | null
    width: number
    /** Наибольшая высота, % высоты экрана */
    maxHeight: number
    opacity: number
    /** Масштаб панели, % (SCALE_MIN–SCALE_MAX) */
    scale: number
    tab: PanelTab
    checklistId: string | null
    /**
     * Уведомления: точка привязки в процентах экрана. Левая треть — стопка прижата
     * левым краем, правая — правым, середина — по центру; верхняя половина экрана —
     * растёт вниз, нижняя — вверх.
     */
    toastX: number
    toastY: number
    /** Какие уведомления показывать */
    toasts: ToastMode
  }
  game: {
    processNames: string[]
    classNames: string[]
  }
  /** Бинды и хоткеи работают в любом окне — для проверки без игры */
  testMode: boolean
  /** Мастер первого запуска пройден */
  onboarded: boolean
  /** Какое окно «Что нового» уже закрыто (см. NEWS_REV) */
  seenNews: number
  /** Избранные памятки: "uk:44", "koap:8.7", "pk:10" */
  favorites: string[]
  /** Закладки в тексте законов: "uk:44" */
  bookmarks: string[]
  checklists: Checklist[]
  /** Отметки в чек-листах: id → номера отмеченных шагов */
  checks: Record<string, number[]>
  /** Статьи в калькуляторе: "uk:37:2", "koap:8.7:" — общие для окна, панели и {статьи} */
  calc: string[]
  /**
   * Статьи калькулятора с другой мерой: по УК — штраф вместо срока (ч. 2 ст. 13 ПК),
   * по КоАП — арест вместо штрафа (ст. 4.6 КоАП)
   */
  calcAlt: string[]
  /** Версия настроек: до какой версии применены разовые обновления (см. main/settings.ts) */
  rev: number
}

/** Как прижата стопка уведомлений к точке привязки */
export function toastAnchor(x: number, y: number): { ax: 0 | 50 | 100; ay: 0 | 100 } {
  return { ax: x < 100 / 3 ? 0 : x > 200 / 3 ? 100 : 50, ay: y < 50 ? 0 : 100 }
}

/** Готовые места для уведомлений — 3 × 3 по экрану */
export const TOAST_PRESETS: { x: number; y: number; label: string }[] = [
  { x: 1.5, y: 3, label: 'Слева сверху' },
  { x: 50, y: 3, label: 'Сверху по центру' },
  { x: 98.5, y: 3, label: 'Справа сверху' },
  { x: 1.5, y: 34, label: 'Слева под чатом' },
  { x: 50, y: 30, label: 'По центру' },
  { x: 98.5, y: 34, label: 'Справа' },
  { x: 1.5, y: 97, label: 'Слева снизу' },
  { x: 50, y: 88, label: 'Снизу по центру' },
  { x: 98.5, y: 97, label: 'Справа снизу' }
]

export const SCALE_MIN = 60
export const SCALE_MAX = 160

/** Первый — цвет по умолчанию. Крап — цвет беретов и знамён Росгвардии */
export const ACCENTS = [
  { color: '#4C8DFF', label: 'Синий' },
  { color: '#B3243B', label: 'Крап' },
  { color: '#D63B3B', label: 'Алый' },
  { color: '#D4AF5A', label: 'Золото' },
  { color: '#7E9CB8', label: 'Сталь' }
]

/** Относительная яркость цвета по WCAG: 0 — чёрный, 1 — белый */
export function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Цвет текста на кнопке с акцентным фоном: тёмный на светлом, белый на тёмном */
export function onAccent(hex: string): string {
  return luminance(hex) > 0.35 ? '#111113' : '#ffffff'
}

export const RANKS = [
  'Рядовой полиции',
  'Младший сержант полиции',
  'Сержант полиции',
  'Старший сержант полиции',
  'Старшина полиции',
  'Прапорщик полиции',
  'Старший прапорщик полиции',
  'Младший лейтенант полиции',
  'Лейтенант полиции',
  'Старший лейтенант полиции',
  'Капитан полиции',
  'Майор полиции',
  'Подполковник полиции',
  'Полковник полиции',
  'Генерал-майор полиции',
  'Генерал-лейтенант полиции',
  'Генерал-полковник полиции',
  'Генерал полиции Российской Федерации'
]

/** «Майор полиции», «майор», «Майор Росгвардии» → 11; незнакомое звание → -1 */
export function rankIndex(rank: string): number {
  const base = (s: string) =>
    s
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+(полиции|росгвардии|войск|внутренней службы|юстиции)(\s.*)?$/, '')
      .trim()
  const wanted = base(rank)
  return RANKS.findIndex((r) => base(r) === wanted)
}

/** Звания, с которого сотрудник выдаёт и изымает лицензии на оружие */
export const LICENSE_RANK = 'Майор полиции'

export const UNITS = ['ОМОН', 'СОБР', 'УСБ', 'ЦПП', 'АВНГ', 'ВБП', 'Руководство']

/** Переменные для строк отыгровок */
export const VARIABLES: { token: string; label: string }[] = [
  { token: '{имя}', label: 'Имя' },
  { token: '{фамилия}', label: 'Фамилия' },
  { token: '{звание}', label: 'Звание' },
  { token: '{подразделение}', label: 'Подразделение' },
  { token: '{жетон}', label: 'Номер жетона' },
  { token: '{позывной}', label: 'Позывной' },
  { token: '{время}', label: 'Время ЧЧ:ММ' },
  { token: '{дата}', label: 'Дата' },
  { token: '{статьи}', label: 'Статьи из калькулятора' }
]

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Номер окна «Что нового». 1 — версия 0.6.0: законы, лицензии, статик */
export const NEWS_REV = 1

/** Окно «Что нового» ждёт того, кто обновился; новичкам всё показывает мастер первого запуска */
export const newsPending = (s: Pick<Settings, 'onboarded' | 'seenNews'>): boolean => s.onboarded && s.seenNews < NEWS_REV

/** Ввод статика: «748161», «#748-161» → «748-161» */
export function formatStatic(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 6)
  return digits.length > 3 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : digits
}

export const isFullStatic = (staticId: string) => /^\d{3}-\d{3}$/.test(staticId)

/**
 * Номер на жетоне — две последние цифры статика с окончанием по полу: «61-й», «61-я».
 * Других окончаний в именительном падеже не бывает: первый, второй, третий, сороковой —
 * все на «-й», первая, вторая, третья, сороковая — все на «-я».
 */
export function badgeNumber(p: Pick<Profile, 'staticId' | 'badge' | 'gender'>): string {
  if (!isFullStatic(p.staticId)) return p.badge
  return `${p.staticId.slice(-2)}-${p.gender === 'f' ? 'я' : 'й'}`
}

const CALC_LAW_NAMES: Record<string, string> = { uk: 'УК РФ', koap: 'КоАП РФ' }

/** Ключи калькулятора → «УК РФ ст. 44, ст. 46 ч. 2; КоАП РФ ст. 8.7» */
export function formatCalcArticles(keys: string[]): string {
  const byLaw = new Map<string, string[]>()
  for (const key of keys) {
    const [law, number, part] = key.split(':')
    const list = byLaw.get(law) ?? []
    list.push(`ст. ${number}${part ? ` ч. ${part}` : ''}`)
    byLaw.set(law, list)
  }
  return [...byLaw.entries()].map(([law, list]) => `${CALC_LAW_NAMES[law] ?? law} ${list.join(', ')}`).join('; ')
}

/** Отыгровка использует статьи из калькулятора */
export function usesArticles(text: string): boolean {
  return /\{статьи\}/i.test(text)
}

/**
 * Подставляет профиль в строку отыгровки.
 *   {фамилия}, {жетон}… — значения профиля
 *   {статьи}            — статьи, отмеченные в калькуляторе
 *   {снял|сняла}        — форма по полу
 */
export function renderLine(text: string, profile: Profile, calc: string[] = [], now = new Date()): string {
  const values: Record<string, string> = {
    имя: profile.name,
    фамилия: profile.surname,
    звание: profile.rank,
    подразделение: profile.unit,
    жетон: badgeNumber(profile),
    позывной: profile.callsign,
    время: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    дата: `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`,
    статьи: formatCalcArticles(calc)
  }
  return text
    .replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, male: string, female: string) =>
      profile.gender === 'f' ? female : male
    )
    .replace(/\{([\p{L}\p{N}_]+)\}/gu, (whole, key: string) => values[key.toLowerCase()] ?? whole)
}

/** Длинные сообщения чат RMRP принимает — предупреждаем только о совсем огромных */
export const CHAT_LINE_LIMIT = 500

export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

const line = (text: string): BindLine => ({ text, delayMs: null })

/**
 * Версия настроек для разовых обновлений:
 *   2 — новый набор стандартных отыгровок (0.4.0);
 *   3 — ввод текста вставкой из буфера по умолчанию (0.5.0);
 *   4 — алгоритм «Изъятие лицензии» в наборе по умолчанию (0.5.1);
 *   5 — «Задержание» и «Арест» объединены в «Задержание и Арест» (0.5.3);
 *   6 — убран шаг про адвоката в «Задержание и Арест», остальные алгоритмы — списком (0.5.4);
 *   7 — новый вид: цвет по умолчанию синий вместо крапового;
 *   8 — «Права задержанного», алгоритмы и избранное по законам на 27.12.2026,
 *       алгоритм «Выдача лицензии», алгоритмы о лицензиях — с майора.
 */
export const SETTINGS_REV = 8

export const DEFAULT_BINDS: Bind[] = [
  {
    id: 'badge',
    name: 'Показать жетон',
    hotkey: 'Alt+1',
    enterAfterEach: true,
    lines: [line('/do На груди закреплён жетон «Жетон МВД | «{позывной}» | «{подразделение}» | {жетон}».')]
  },
  {
    id: 'rights',
    name: 'Права задержанного',
    hotkey: 'Alt+2',
    enterAfterEach: true,
    // ст. 8 и 9 ПК — одним сообщением. Адвоката задержанный вызывает сам (ч. 2 ст. 9),
    // все права, кроме молчания, действуют в СИЗО, КПЗ и исправительном учреждении (ч. 1 ст. 9)
    lines: [
      line(
        'Вы задержаны. Ваши права по ст. 8 ПК: не свидетельствовать против себя — в любой момент. ' +
          'В СИЗО, КПЗ и исправительном учреждении: самостоятельно вызвать адвоката и требовать его присутствия рядом; ' +
          'конфиденциальная беседа с адвокатом до 5 минут; один телефонный звонок любому лицу до 2 минут. ' +
          'Права предоставляются по очереди, по вашей просьбе.'
      )
    ]
  }
]

/**
 * Стандартные отыгровки версии 1 (0.2–0.3) — id и первая строка. Нетронутые
 * заменяются новым набором, изменённые пользователем остаются как есть.
 */
export const DEFAULT_BINDS_V1: Record<string, string> = {
  badge: '/do На бронежилете висит жетон «УФСВНГ | {подразделение} | {фамилия} | {жетон}».',
  wanted: '/do КПК на поясе.',
  car: '/do {Осмотрел|Осмотрела} транспортное средство.',
  flat: '/do {Осмотрел|Осмотрела} дверь.',
  intro: 'Здравствуйте! Росгвардия, {звание} {фамилия}.',
  'mask-badge': '/me {указал|указала} на специальный жетон на бронежилете',
  rights: 'Вы задержаны. Вы вправе не свидетельствовать против себя.',
  cuffs: '/me {снял|сняла} наручники с пояса и {застегнул|застегнула} их на запястьях задержанного',
  search: '/me {надел|надела} перчатки и {начал|начала} личный обыск задержанного',
  articles: 'Вы задерживаетесь по статьям: {статьи}.'
}

/** «Права задержанного» до версии настроек 8 — по нему узнаём нетронутую отыгровку */
export const OLD_RIGHTS_TEXT =
  'Вы задержаны. Ваши права по ст. 8 ПК: не свидетельствовать против себя; требовать государственного адвоката, если он на рабочем месте; ' +
  'требовать присутствия адвоката в СИЗО, КПЗ и исправительном учреждении; конфиденциальная беседа с адвокатом до 5 минут; ' +
  'один телефонный звонок любому лицу до 2 минут. Будете пользоваться правом на государственного адвоката?'

export const DEFAULT_CHECKLISTS: Checklist[] = [
  {
    id: 'detention',
    title: 'Задержание и Арест',
    source: 'ст. 6–10, 18 ПК',
    steps: [
      'Есть основание по ст. 7 ПК: застигнут, 3+ очевидца, следы, видео, розыск или ориентировка',
      'Спецсредства при необходимости: наручники, дубинка, ЭШУ',
      'Представиться: удостоверение, должность, звание, фамилия (в маске — жетон, номер, позывной)',
      'Огласить статьи, которые вменяются',
      'Личный обыск (ст. 19 ПК)',
      'Доставить в отдел — на всё задержание не больше 60 минут',
      'Сообщить об аресте, назвать статьи и кратко их описать',
      'Личный обыск, изъять нелегальное в зиплок',
      'Заполнить личное дело: статьи или части статей с указанием кодекса',
      'Сохранить видеозапись 72 часа (ч. 4 ст. 15 ПК)'
    ]
  },
  {
    id: 'official',
    title: 'Задержание госслужащего',
    source: 'ч. 3 ст. 10, ст. 12 ПК',
    checkable: false,
    steps: [
      'Статья есть в перечне ч. 2 ст. 12 ПК — иначе только рапорт прокурору или в СК',
      'При исполнении — по решению прокурора. Без него — если открыл огонь без причины, незаконно применил спецсредства или это ст. 37, 55, 78 УК (ч. 3 ст. 12)',
      'Вызвать СК, прокуратуру и руководство задержанного — ответ ждать 5 минут',
      'Прибытия ждать до 10 минут, прибывшим передать материалы дела',
      'Никто не прибыл — продолжить и передать дело в СК'
    ]
  },
  {
    id: 'vehicle',
    title: 'Остановка транспорта',
    source: 'ст. 57, ч. 4 ст. 25 ПК',
    checkable: false,
    steps: [
      'Включить проблесковые маячки и следовать за ТС',
      'Потребовать остановиться через рупор',
      'После трёх проигнорированных требований — разрешённые законом силы и средства',
      'Оружие и ЭШУ — чтобы повредить машину, если после трёх требований водитель едет дальше (ч. 4 ст. 25 ПК)'
    ]
  },
  {
    id: 'weapon',
    title: 'Применение оружия',
    source: 'ст. 25 ПК',
    checkable: false,
    steps: [
      'Невооружённый — только если остальные средства не помогли: предупредить и дать время выполнить требование',
      'Вооружённый — предупредить и сделать выстрел в воздух',
      'Явная угроза жизни или здоровью — можно без предупреждения',
      'Тайзер — после одного предупреждения',
      'После выстрела вызвать скорую или оказать помощь самому'
    ]
  },
  {
    id: 'license-issue',
    title: 'Выдача лицензии',
    source: 'ст. 8–10, 13 34-ФЗ',
    checkable: false,
    minRank: LICENSE_RANK,
    steps: [
      'Проверить паспорт, медкарту и военный билет. Сотруднику силовой структуры вместо них — удостоверение и справка от нарколога (ст. 13)',
      'Провести краткий экзамен с вопросами об обращении с оружием',
      'Если верно ответил на вопросы — выдать лицензию'
    ]
  },
  {
    id: 'license',
    title: 'Изъятие лицензии',
    source: 'п. 3 ч. 1 ст. 11 34-ФЗ',
    checkable: false,
    minRank: LICENSE_RANK,
    steps: [
      'Принимаете вызов, выезжаете, представляетесь',
      'Выясняете, в чём выразилось нарушение',
      'Факт нарушения должен быть установлен (п. 3 ч. 1 ст. 11): вы видели его сами или вам показали видеофиксацию',
      'Аннулируете лицензию'
    ]
  }
]

/**
 * Стандартные «Задержание» и «Арест» до 0.5.3 — шаги для сравнения: нетронутые
 * объединяются в «Задержание и Арест», изменённые пользователем остаются как есть
 */
export const DEFAULT_CHECKLISTS_V1: Record<'detention' | 'arrest', string[]> = {
  detention: [
    'Есть основание по ст. 7 ПК: застигнут, 3+ очевидца, следы, видео, розыск или ориентировка',
    'Спецсредства при необходимости: наручники, дубинка, ЭШУ',
    'Представиться: удостоверение, должность, звание, фамилия (в маске — жетон, номер, позывной)',
    'Огласить статьи, которые вменяются',
    'Предложить государственного адвоката (ст. 8.3 ПК)',
    'Личный обыск (ст. 19 ПК)',
    'Доставить в отдел — на всё задержание не больше 60 минут',
    'Сохранить видеозапись 72 часа (ст. 10.4 ПК)'
  ],
  arrest: [
    'Сообщить об аресте, назвать статьи и кратко их описать',
    'Личный обыск, изъять нелегальное в зиплок',
    'Заполнить личное дело: статьи или части статей с указанием кодекса'
  ]
}

const refs = (law: string, numbers: string[]) => numbers.map((n) => `${law}:${n}`)

/** Статьи, которые сразу лежат в «Избранном» */
export const DEFAULT_FAVORITES = [
  ...refs('uk', ['37', '38', '39', '44', '46', '49', '62', '63', '64', '67', '79', '89', '91', '93']),
  ...refs('koap', ['5.2', '7.3', '8.7', '8.11', '8.12', '8.13', '8.15']),
  ...refs('pk', ['6', '7', '8', '10'])
]

/** Избранное по умолчанию до версии настроек 8 */
export const DEFAULT_FAVORITES_V7 = [
  ...refs('koap', ['7.2', '8.1', '8.7', '8.12', '8.13']),
  ...refs('uk', ['44', '46', '63', '90', '91', '93']),
  ...refs('pk', ['7', '10']),
  'fz34:7',
  'fz86:1'
]

export function defaultProfile(): Profile {
  return {
    id: 'main',
    name: '',
    surname: '',
    rank: 'Рядовой полиции',
    unit: 'АВНГ',
    staticId: '',
    badge: '',
    callsign: '',
    gender: 'm'
  }
}

export function defaultSettings(): Settings {
  const profile = defaultProfile()
  return {
    version: 1,
    profiles: [profile],
    activeProfileId: profile.id,
    binds: structuredClone(DEFAULT_BINDS),
    hotkeys: { window: 'F1', panel: 'F3', interact: 'F4', step: 'F6', stepBack: 'Shift+F6', stop: 'End' },
    // Паузы как в старом AHK — с ними сервер не кикает за флуд
    // Вставка из буфера надёжнее посимвольной печати: буквы не теряются
    chat: { openKey: 'T', method: 'paste', openDelayMs: 200, lineDelayMs: 200, closeWithEnter: true },
    ui: { accent: ACCENTS[0].color, scale: 100, autostart: false, lawFontSize: 15 },
    overlay: {
      x: null,
      y: null,
      width: 400,
      maxHeight: 70,
      opacity: 94,
      scale: 100,
      tab: 'memos',
      checklistId: 'detention',
      toastX: 1.5,
      toastY: 34,
      toasts: 'all'
    },
    game: { processNames: ['GTA5.exe', 'GTA5_Enhanced.exe'], classNames: ['grcWindow'] },
    testMode: false,
    onboarded: false,
    seenNews: NEWS_REV,
    favorites: [...DEFAULT_FAVORITES],
    bookmarks: [],
    checklists: structuredClone(DEFAULT_CHECKLISTS),
    checks: {},
    calc: [],
    calcAlt: [],
    rev: SETTINGS_REV
  }
}

export function activeProfile(s: Settings): Profile {
  return s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0] ?? defaultProfile()
}

/** Алгоритмы, доступные по званию активного профиля: о лицензиях — с майора */
export function visibleChecklists(s: Settings): Checklist[] {
  const rank = rankIndex(activeProfile(s).rank)
  return s.checklists.filter((c) => !c.minRank || rank >= rankIndex(c.minRank))
}

/** Алгоритм, открытый в панели; если он скрыт по званию — первый из доступных */
export function panelChecklist(s: Settings): Checklist | undefined {
  const visible = visibleChecklists(s)
  return visible.find((c) => c.id === s.overlay.checklistId) ?? visible[0]
}
