export interface WrappedStatus {
  year: number
  open: boolean
  preview: boolean
  starts_at: string
  ends_at: string
}

export interface WrappedMedia {
  id: string
  video_id?: string
  title: string
  image_url: string
  subtitle?: string
  minutes: number
  count: number
  finished?: boolean
  release_year?: number
}

export interface WrappedData {
  year: number
  open: boolean
  preview: boolean
  starts_at: string
  ends_at: string
  user: { name: string, avatar_url: string, joined_at: string, new_this_year: boolean }
  enough_data: boolean
  persona: WrappedPersona
  watch: {
    minutes: number
    titles_started: number
    titles_finished: number
    by_kind: Record<string, { titles: number, minutes: number }>
    estimated: boolean
  }
  top_movies: WrappedMedia[]
  top_series: WrappedMedia[]
  top_channels: WrappedMedia[]
  top_genres: WrappedMedia[]
  active_month: { month: number, titles: number } | null
  geels: { watched: number, rewatches: number, top: WrappedMedia | null }
  community: { likes: number, comments: number, subscriptions: number }
  music: { listens: number, minutes: number, top_tracks: WrappedMedia[], top_artists: WrappedMedia[] } | null
}

export type WrappedPersona = 'newcomer' | 'scroller' | 'binger' | 'cinephile' | 'music_lover' | 'finisher' | 'explorer'
