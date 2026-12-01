import { useEvent } from 'expo';
import { useEffect, useState } from 'react';

import type { useVideoPlayer } from 'expo-video';

import { findTrackRendition, loadSubtitleRenditions } from '@/player/subtitleBridge';

// Styled (ASS/SSA) subtitles: when the showing track has its original script
// (captions/<n>/captions.source.ass, kept by the worker), the native VideoView
// draws it with libass using the video's embedded fonts (<video>/fonts.json,
// files in the shared /videos/fonts/). Android's own fonts cover anything the
// file does not embed, as in a desktop player.

type Player = ReturnType<typeof useVideoPlayer>;

export interface StyledSubtitles {
  url: string;
  fonts: string[];
  delayMs: number;
}

interface FontEntry { file: string; names: string[] }

const DELAY_TAG = '#EXT-X-GILTUBE-SUBTITLE-DELAY-MS:';
const styledCache = new Map<string, Promise<StyledSubtitles | null>>();
const fontCache = new Map<string, Promise<FontEntry[]>>();

async function fetchText(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

const normalizeFontName = (name: string) => name.trim().replace(/^@/, '').toLowerCase();

/** Fonts an ASS script asks for: its styles' fonts and inline \fn overrides. */
export function scriptFontNames(content: string) {
  const names = new Set<string>();
  const format = content.match(/^\[V4\+? Styles\][\s\S]*?^Format:\s*(.+)$/m)?.[1]?.split(',').map((field) => field.trim().toLowerCase()) ?? [];
  const index = format.indexOf('fontname') > 0 ? format.indexOf('fontname') : 1;
  for (const match of content.matchAll(/^Style:\s*(.+)$/gm)) {
    const name = match[1]?.split(',')[index];
    if (name) names.add(normalizeFontName(name));
  }
  for (const match of content.matchAll(/\\fn([^\\}]+)/g)) if (match[1]) names.add(normalizeFontName(match[1]));
  names.delete('');
  return names;
}

function parseDelayMs(playlist: string) {
  for (const line of playlist.split('\n')) {
    const value = line.trim();
    if (value.startsWith(DELAY_TAG)) {
      const delay = Number.parseInt(value.slice(DELAY_TAG.length), 10);
      return Number.isFinite(delay) ? delay : 0;
    }
  }
  return 0;
}

function loadFonts(videoBase: string) {
  let fonts = fontCache.get(videoBase);
  if (!fonts) {
    fonts = fetchText(new URL('fonts.json', videoBase).toString())
      .then((text) => (JSON.parse(text)?.fonts ?? []) as FontEntry[])
      .catch(() => []);
    fontCache.set(videoBase, fonts);
  }
  return fonts;
}

/** The styled version of a subtitle rendition, or null when it has none. */
export function loadStyledSubtitles(playlistURL: string) {
  let styled = styledCache.get(playlistURL);
  if (!styled) {
    styled = (async () => {
      const url = styledURL(playlistURL);
      if (url === playlistURL) return null;
      const [script, playlist] = await Promise.all([fetchText(url).catch(() => ''), fetchText(playlistURL).catch(() => '')]);
      if (!/^\s*\[Script Info\]/im.test(script)) return null;
      const videoBase = playlistURL.replace(/captions\/[^/]+\/[^/]*$/, '');
      const fontsBase = new URL('../fonts/', videoBase).toString();
      const wanted = scriptFontNames(script);
      const fonts = (await loadFonts(videoBase))
        .filter((font) => font.names.some((name) => wanted.has(name)))
        .map((font) => new URL(font.file, fontsBase).toString());
      return { url, fonts: [...new Set(fonts)], delayMs: parseDelayMs(playlist) };
    })().catch(() => null);
    styledCache.set(playlistURL, styled);
  }
  return styled;
}

const styledURL = (playlistURL: string) => playlistURL.replace(/playlist\.m3u8(?:[?#].*)?$/, 'captions.source.ass');
const videoHasStyledCache = new Map<string, Promise<boolean>>();

/** Whether any subtitle track of a video has a styled version (HEAD checks, first hit wins). */
export function useVideoHasStyledSubtitles(masterURL: string, enabled: boolean) {
  const [result, setResult] = useState<{ url: string; value: boolean } | null>(null);
  const url = enabled && /^https?:/.test(masterURL) ? masterURL : '';
  useEffect(() => {
    if (!url) return;
    let pending = videoHasStyledCache.get(url);
    if (!pending) {
      pending = (async () => {
        for (const rendition of await loadSubtitleRenditions(url)) {
          const response = await fetch(styledURL(rendition.uri), { method: 'HEAD' }).catch(() => null);
          if (response?.ok) return true;
        }
        return false;
      })().catch(() => false);
      videoHasStyledCache.set(url, pending);
    }
    let cancelled = false;
    void pending.then((value) => { if (!cancelled) setResult({ url, value }); });
    return () => { cancelled = true; };
  }, [url]);
  return Boolean(url && result?.url === url && result.value);
}

/** Styled subtitles for the player's showing track (null: plain WebVTT). */
export function useStyledSubtitles(player: Player, masterURL: string, enabled: boolean) {
  const change = useEvent(player, 'subtitleTrackChange', { subtitleTrack: player.subtitleTrack, previousSubtitleTrack: null });
  const track = change?.subtitleTrack ?? null;
  const trackID = enabled && track && /^https?:/.test(masterURL) ? `${track.id}|${track.name ?? track.label}|${track.language}` : '';
  const [styled, setStyled] = useState<{ key: string; value: StyledSubtitles | null } | null>(null);
  const key = `${masterURL}|${trackID}`;
  useEffect(() => {
    if (!trackID || !track) return;
    let cancelled = false;
    findTrackRendition(masterURL, track)
      .then((rendition) => (rendition ? loadStyledSubtitles(rendition.uri) : null))
      .then((value) => { if (!cancelled) setStyled({ key, value }); })
      .catch(() => { if (!cancelled) setStyled({ key, value: null }); });
    return () => { cancelled = true; };
    // A track object is re-sent on unrelated selection changes; its identity is in trackID.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!trackID || !styled || styled.key !== key) return null;
  return styled.value;
}
