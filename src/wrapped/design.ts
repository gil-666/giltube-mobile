// GilTube Wrapped: the standardized look and slide order.
//
// Wrapped has one fixed design on every platform; it ignores site themes.
// This file is plain TypeScript and is mirrored byte-for-byte in
// giltube-mobile/src/wrapped/design.ts (only this import line differs).
// Change both together.

import type { WrappedData, WrappedMedia, WrappedPersona } from './types'

export const WRAPPED_COLORS = {
  ink: '#140A33',
  night: '#0B0620',
  paper: '#FFF8EC',
  pink: '#FF3D7F',
  lemon: '#FFE24A',
  sky: '#45D4FF',
  mint: '#4BF0A6',
  violet: '#9B6BFF',
  orange: '#FF7A2F',
} as const

export type WrappedColor = keyof typeof WRAPPED_COLORS

// Each slide has a background, a text colour and an accent for the big
// numbers and decoration shapes.
export interface WrappedPalette { bg: WrappedColor, fg: WrappedColor, accent: WrappedColor }

export const WRAPPED_FONT = {
  // System UI faces at heavy weights so web and app render alike.
  family: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  display: 900,
  heading: 800,
  body: 500,
} as const

export const WRAPPED_SLIDE_MS = 7000

export type WrappedSlideKind =
  | 'intro' | 'minutes' | 'movies' | 'series' | 'genre' | 'channels' | 'month'
  | 'geels' | 'music' | 'community' | 'persona' | 'newcomer' | 'summary'

export interface WrappedSlide {
  kind: WrappedSlideKind
  palette: WrappedPalette
  // Decoration shape placement, fixed per slide so both platforms match.
  // Shapes keep clear of the text: top-right ones sit behind the header,
  // bottom ones below the content, and the burst in a band above it.
  shape: 'circle-tr' | 'ring-tr' | 'ring-bl' | 'stripes' | 'burst'
}

const SLIDE_STYLES: Record<WrappedSlideKind, Omit<WrappedSlide, 'kind'>> = {
  intro: { palette: { bg: 'ink', fg: 'paper', accent: 'pink' }, shape: 'burst' },
  minutes: { palette: { bg: 'pink', fg: 'ink', accent: 'lemon' }, shape: 'circle-tr' },
  movies: { palette: { bg: 'night', fg: 'paper', accent: 'sky' }, shape: 'ring-tr' },
  series: { palette: { bg: 'violet', fg: 'night', accent: 'paper' }, shape: 'ring-tr' },
  genre: { palette: { bg: 'lemon', fg: 'ink', accent: 'pink' }, shape: 'stripes' },
  channels: { palette: { bg: 'ink', fg: 'paper', accent: 'mint' }, shape: 'ring-tr' },
  month: { palette: { bg: 'sky', fg: 'night', accent: 'paper' }, shape: 'circle-tr' },
  geels: { palette: { bg: 'orange', fg: 'night', accent: 'lemon' }, shape: 'burst' },
  music: { palette: { bg: 'mint', fg: 'night', accent: 'violet' }, shape: 'ring-tr' },
  community: { palette: { bg: 'night', fg: 'paper', accent: 'lemon' }, shape: 'ring-bl' },
  persona: { palette: { bg: 'ink', fg: 'paper', accent: 'lemon' }, shape: 'burst' },
  newcomer: { palette: { bg: 'violet', fg: 'night', accent: 'paper' }, shape: 'circle-tr' },
  summary: { palette: { bg: 'ink', fg: 'paper', accent: 'pink' }, shape: 'circle-tr' },
}

export const PERSONA_ACCENT: Record<WrappedPersona, WrappedColor> = {
  newcomer: 'paper',
  scroller: 'orange',
  binger: 'violet',
  cinephile: 'sky',
  music_lover: 'mint',
  finisher: 'lemon',
  explorer: 'pink',
}

// Decoration geometry in container units (x/r/w/h/ring/corner in % of the
// slide width, y/b in % of its height). The app renders the same numbers.
export interface WrappedShapePiece {
  x?: number, r?: number, y?: number, b?: number
  w: number, h?: number
  round?: boolean, ring?: number, corner?: number
  opacity?: number, rotate?: number
}

export const WRAPPED_SHAPES: Record<WrappedSlide['shape'], WrappedShapePiece[]> = {
  'circle-tr': [{ r: -24, y: -8, w: 70, round: true }],
  'ring-tr': [{ r: -20, y: -7, w: 52, round: true, ring: 5 }],
  'ring-bl': [{ x: -26, b: -10, w: 70, round: true, ring: 5 }],
  stripes: [0, 1, 2, 3].map(index => ({ x: -20, b: 3 + index * 5, w: 140, h: 5, opacity: 1 - index * 0.22, rotate: -12 })),
  burst: [
    { x: 10, y: 13, w: 8, round: true },
    { x: 30, y: 19, w: 6, corner: 1.5, rotate: 20 },
    { x: 50, y: 12, w: 10, corner: 2, rotate: -12 },
    { x: 68, y: 21, w: 7, round: true },
    { x: 82, y: 14, w: 6, corner: 1.5, rotate: 35 },
    { x: 88, y: 26, w: 4, round: true, opacity: 0.8 },
  ],
}

const slide = (kind: WrappedSlideKind): WrappedSlide => ({ kind, ...SLIDE_STYLES[kind] })

// The slides someone sees, skipping anything they have no data for.
export const buildWrappedSlides = (data: WrappedData): WrappedSlide[] => {
  const slides: WrappedSlide[] = [slide('intro')]
  if (data.watch.minutes > 0) slides.push(slide('minutes'))
  if (data.top_movies.length) slides.push(slide('movies'))
  if (data.top_series.length) slides.push(slide('series'))
  if (data.top_genres.length && data.enough_data) slides.push(slide('genre'))
  if (data.top_channels.length) slides.push(slide('channels'))
  if (data.active_month) slides.push(slide('month'))
  if (data.geels.watched > 0) slides.push(slide('geels'))
  if (data.music && data.music.listens > 0) slides.push(slide('music'))
  const { likes, comments, subscriptions } = data.community
  if (likes + comments + subscriptions > 0) slides.push(slide('community'))
  if (!data.enough_data) {
    slides.push(slide('newcomer'))
    return slides
  }
  slides.push(slide('persona'))
  slides.push(slide('summary'))
  return slides
}

export const wrappedHours = (minutes: number) => Math.round(minutes / 6) / 10

// Short labels for the summary card.
export const topTitle = (items: WrappedMedia[]) => items[0]?.title || ''
