// GilTube Wrapped: the standardized look and slide order.
//
// Wrapped has one fixed design on every platform; it ignores site themes.
// This file is plain TypeScript and is mirrored byte-for-byte in
// giltube-mobile/src/wrapped/design.ts (only this import line differs).
// Change both together.
import type { WrappedData, WrappedMedia, WrappedPersona } from './types'

// GilTube red, black and white. "red" is the site's primary (--gt-primary).
export const WRAPPED_COLORS = {
  void: '#0A0A0C',
  carbon: '#17171B',
  red: '#E5252A',
  blood: '#7A0C10',
  paper: '#F4F4F6',
  steel: '#8C8C98',
} as const

export type WrappedColor = keyof typeof WRAPPED_COLORS

export interface WrappedPalette { bg: WrappedColor, fg: WrappedColor, accent: WrappedColor }

// Font family names; web registers them with @font-face and the app with
// expo-font, from the same files (Rajdhani, JetBrains Mono; both OFL).
export const WRAPPED_FONTS = {
  display: 'WrappedDisplay', // Rajdhani Bold: big words and numbers
  displaySemi: 'WrappedDisplaySemi', // Rajdhani SemiBold: sentences
  mono: 'WrappedMono', // JetBrains Mono Medium: small print
  monoBold: 'WrappedMonoBold', // JetBrains Mono ExtraBold: labels, ranks
} as const

export const WRAPPED_FONT_FILES = {
  WrappedDisplay: 'Rajdhani-Bold.ttf',
  WrappedDisplaySemi: 'Rajdhani-SemiBold.ttf',
  WrappedMono: 'JetBrainsMono-Medium.ttf',
  WrappedMonoBold: 'JetBrainsMono-ExtraBold.ttf',
} as const

export const WRAPPED_SLIDE_MS = 7000

// Wide screens (desktop) put the text in a left column.
export const wrappedIsWide = (width: number, height: number) => width > height * 1.05

// The story unit: 1% of a 9:16 story that fits the screen (15% larger on
// wide screens, which have room). Every size is a multiple of it, so a phone
// and a full-screen desktop scale alike.
export const wrappedUnit = (width: number, height: number) =>
  (Math.min(width, height * 0.5625) / 100) * (wrappedIsWide(width, height) ? 1.15 : 1)

export type WrappedSlideKind =
  | 'intro' | 'minutes' | 'movies' | 'series' | 'genre' | 'channels' | 'month'
  | 'geels' | 'music' | 'community' | 'persona' | 'newcomer' | 'summary'

export type WrappedShape = 'play' | 'brackets' | 'scan' | 'bars' | 'blocks'

export interface WrappedSlide {
  kind: WrappedSlideKind
  palette: WrappedPalette
  shape: WrappedShape
  // Terminal-style tag shown before the kicker, e.g. "02".
  code: string
}

const SLIDE_STYLES: Record<WrappedSlideKind, Omit<WrappedSlide, 'kind' | 'code'>> = {
  intro: { palette: { bg: 'void', fg: 'paper', accent: 'red' }, shape: 'play' },
  minutes: { palette: { bg: 'red', fg: 'paper', accent: 'void' }, shape: 'scan' },
  movies: { palette: { bg: 'void', fg: 'paper', accent: 'red' }, shape: 'brackets' },
  series: { palette: { bg: 'carbon', fg: 'paper', accent: 'red' }, shape: 'blocks' },
  genre: { palette: { bg: 'paper', fg: 'void', accent: 'red' }, shape: 'play' },
  channels: { palette: { bg: 'void', fg: 'paper', accent: 'red' }, shape: 'bars' },
  month: { palette: { bg: 'red', fg: 'void', accent: 'paper' }, shape: 'blocks' },
  geels: { palette: { bg: 'void', fg: 'paper', accent: 'red' }, shape: 'scan' },
  music: { palette: { bg: 'carbon', fg: 'paper', accent: 'red' }, shape: 'bars' },
  community: { palette: { bg: 'paper', fg: 'void', accent: 'red' }, shape: 'brackets' },
  persona: { palette: { bg: 'red', fg: 'paper', accent: 'void' }, shape: 'play' },
  newcomer: { palette: { bg: 'void', fg: 'paper', accent: 'red' }, shape: 'brackets' },
  summary: { palette: { bg: 'void', fg: 'paper', accent: 'red' }, shape: 'scan' },
}

// A short code per viewer type, shown like a model number.
export const PERSONA_CODE: Record<WrappedPersona, string> = {
  newcomer: 'GT-000',
  scroller: 'GT-101',
  binger: 'GT-202',
  cinephile: 'GT-303',
  music_lover: 'GT-404',
  finisher: 'GT-505',
  explorer: 'GT-606',
}

// The slides someone sees, skipping anything they have no data for.
export const buildWrappedSlides = (data: WrappedData): WrappedSlide[] => {
  const kinds: WrappedSlideKind[] = ['intro']
  if (data.watch.minutes > 0) kinds.push('minutes')
  if (data.top_movies.length) kinds.push('movies')
  if (data.top_series.length) kinds.push('series')
  if (data.top_genres.length && data.enough_data) kinds.push('genre')
  if (data.top_channels.length) kinds.push('channels')
  if (data.active_month) kinds.push('month')
  if (data.geels.watched > 0) kinds.push('geels')
  if (data.music && data.music.listens > 0) kinds.push('music')
  const { likes, comments, subscriptions } = data.community
  if (likes + comments + subscriptions > 0) kinds.push('community')
  if (data.enough_data) kinds.push('persona', 'summary')
  else kinds.push('newcomer')
  return kinds.map((kind, index) => ({ kind, ...SLIDE_STYLES[kind], code: String(index + 1).padStart(2, '0') }))
}

export const wrappedHours = (minutes: number) => Math.round(minutes / 6) / 10

// Minutes as a video timecode, e.g. 1665 -> "27:45:00".
export const wrappedTimecode = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}:00`
}

export const topTitle = (items: WrappedMedia[]) => items[0]?.title || ''

// ---------- decoration ----------

// One drawn box, in pixels. "tri" is a right-pointing play triangle filling
// the box; "frame" is an outline of `border` px. Colors are palette roles.
export interface WrappedDecorPiece {
  kind: 'rect' | 'frame' | 'tri'
  left: number
  top: number
  width: number
  height: number
  color: 'fg' | 'accent'
  opacity: number
  border?: number
}

// Every slide has a faint grid (a video editor's canvas) plus its feature
// shape. Pieces keep clear of the text column: on a phone they sit above
// or below it; on a wide screen, to the right.
export const wrappedDecor = (shape: WrappedShape, width: number, height: number): WrappedDecorPiece[] => {
  const u = wrappedUnit(width, height)
  const wide = wrappedIsWide(width, height)
  const pieces: WrappedDecorPiece[] = []
  const cell = 12 * u
  const line = Math.max(1, 0.18 * u)
  for (let x = cell; x < width; x += cell) pieces.push({ kind: 'rect', left: Math.round(x), top: 0, width: line, height, color: 'fg', opacity: 0.06 })
  for (let y = cell; y < height; y += cell) pieces.push({ kind: 'rect', left: 0, top: Math.round(y), width, height: line, color: 'fg', opacity: 0.06 })

  // The feature shape's anchor: top band on phones, right half on wide screens.
  const ax = wide ? width * 0.7 : width * 0.62
  const ay = wide ? height * 0.5 : Math.max(30 * u, height * 0.2)
  switch (shape) {
    case 'play': {
      const size = wide ? 64 * u : 30 * u
      pieces.push({ kind: 'tri', left: ax - size * 0.3, top: ay - size / 2, width: size * 0.87, height: size, color: 'accent', opacity: 1 })
      pieces.push({ kind: 'tri', left: ax - size * 0.3 - 3 * u, top: ay - size / 2 - 3 * u, width: size * 0.87, height: size, color: 'fg', opacity: 0.14 })
      break
    }
    case 'brackets': {
      const inset = 4 * u
      const arm = 10 * u
      const thick = 1.1 * u
      const top = 21 * u
      const bottom = height - 5 * u
      const left = inset
      const right = width - inset
      for (const [x, y, dx, dy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]] as const) {
        pieces.push({ kind: 'rect', left: dx > 0 ? x : x - arm, top: dy > 0 ? y : y - thick, width: arm, height: thick, color: 'accent', opacity: 1 })
        pieces.push({ kind: 'rect', left: dx > 0 ? x : x - thick, top: dy > 0 ? y : y - arm, width: thick, height: arm, color: 'accent', opacity: 1 })
      }
      // A recording dot in the top-right corner.
      pieces.push({ kind: 'frame', left: right - 7 * u, top: top + 3 * u, width: 3.2 * u, height: 3.2 * u, color: 'accent', opacity: 1, border: 1.6 * u })
      break
    }
    case 'scan': {
      const count = wide ? 14 : 7
      const top = wide ? height / 2 - count * 1.2 * u : 22 * u
      const left = wide ? width * 0.56 : width * 0.3
      const right = width - (wide ? width * 0.06 : 6 * u)
      for (let i = 0; i < count; i++) {
        const span = (right - left) * (0.35 + ((i * 37) % 60) / 100)
        pieces.push({ kind: 'rect', left: right - span, top: top + i * 2.4 * u, width: span, height: 0.9 * u, color: i % 3 === 0 ? 'accent' : 'fg', opacity: i % 3 === 0 ? 1 : 0.2 })
      }
      break
    }
    case 'bars': {
      // An equalizer / timeline strip along the bottom (right on wide).
      const count = wide ? 28 : 18
      const left = wide ? width * 0.55 : 6 * u
      const right = width - (wide ? width * 0.06 : 6 * u)
      const base = wide ? height * 0.78 : height - 4 * u
      const gap = (right - left) / count
      for (let i = 0; i < count; i++) {
        const h = (wide ? 40 : 10) * u * (0.25 + (((i * 53) % 71) / 71) * 0.75)
        pieces.push({ kind: 'rect', left: left + i * gap, top: base - h, width: gap * 0.55, height: h, color: i % 4 === 1 ? 'accent' : 'fg', opacity: i % 4 === 1 ? 1 : 0.18 })
      }
      break
    }
    case 'blocks': {
      // Pixel blocks, like a buffering stream.
      const size = (wide ? 9 : 5) * u
      const originX = wide ? width * 0.6 : width - 44 * u
      const originY = wide ? height * 0.3 : 22 * u
      const filled = [[0, 0], [1, 0], [3, 0], [1, 1], [2, 1], [4, 1], [0, 2], [2, 2], [3, 2], [5, 2], [3, 3], [4, 3]]
      filled.forEach(([cx, cy], index) => pieces.push({
        kind: 'rect', left: originX + cx! * (size + u), top: originY + cy! * (size + u), width: size, height: size,
        color: index % 3 === 0 ? 'fg' : 'accent', opacity: index % 3 === 0 ? 0.25 : 1,
      }))
      break
    }
  }
  return pieces
}
