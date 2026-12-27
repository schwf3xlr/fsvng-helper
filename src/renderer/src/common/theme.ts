import { luminance, onAccent } from '../../../shared/settings'

/** Фон панелей (--panel): на нём акцентный текст должен читаться */
const PANEL = '#111113'

/** Подмешать к цвету белый (t > 0) или чёрный (t < 0) */
function mix(hex: string, t: number): string {
  const n = parseInt(hex.replace('#', ''), 16)
  const target = t > 0 ? 255 : 0
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (target - c) * Math.abs(t)))
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Тёмный крап на почти чёрном фоне не читается как текст — осветляем, пока не станет видно */
function readable(accent: string): string {
  for (let t = 0; t < 0.7; t += 0.06) {
    const c = t === 0 ? accent : mix(accent, t)
    if (contrast(c, PANEL) >= 5) return c
  }
  return mix(accent, 0.7)
}

/** Акцентный цвет из настроек → CSS-переменные обоих окон */
export function applyAccent(accent: string): void {
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return
  const root = document.documentElement.style
  root.setProperty('--accent', accent)
  root.setProperty('--accent-hover', mix(accent, 0.16))
  root.setProperty('--accent-press', mix(accent, -0.1))
  root.setProperty('--accent-soft', `${accent}24`)
  root.setProperty('--accent-ring', `${accent}73`)
  root.setProperty('--accent-text', readable(accent))
  root.setProperty('--on-accent', onAccent(accent))
}
