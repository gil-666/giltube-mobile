import { createContext } from 'react';

// Timestamps in comments and descriptions ("1:23", "12:05", "1:02:03") that
// seek the video when tapped. Same rules as the website.

// m:ss, mm:ss or h:mm:ss, not part of a longer number, time range or ratio
// such as "16:9" (seconds must be two digits) or "10:30:00:00".
const TIMESTAMP_SOURCE = String.raw`(?<![\w:.])(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?![\w:])`;

export interface TimestampPart { text: string; seconds?: number }

/**
 * Splits text into plain parts and timestamp parts. Timestamps past the end
 * of the video (when its duration is known) stay plain text.
 */
export function splitTimestamps(text: string, durationSeconds = 0): TimestampPart[] {
  const parts: TimestampPart[] = [];
  const pattern = new RegExp(TIMESTAMP_SOURCE, 'g');
  let lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    const hours = match[1] === undefined ? 0 : Number(match[1]);
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    if (seconds > 59 || (match[1] !== undefined && minutes > 59)) continue;
    const total = hours * 3600 + minutes * 60 + seconds;
    if (durationSeconds > 0 && total > durationSeconds) continue;
    const index = match.index ?? 0;
    if (index > lastIndex) parts.push({ text: text.slice(lastIndex, index) });
    parts.push({ text: match[0], seconds: total });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) parts.push({ text: text.slice(lastIndex) });
  return parts.length ? parts : [{ text }];
}

/** The watch screen's "seek to this timestamp" handler (null elsewhere). */
export const TimestampSeekContext = createContext<{ seek: (seconds: number) => void; duration: number } | null>(null);
