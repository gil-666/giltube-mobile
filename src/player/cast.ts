import { useEvent } from 'expo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaPlayerState, MediaStreamType, useCastDevice, useMediaStatus, useRemoteMediaClient, useStreamPosition } from 'react-native-google-cast';

import type { useVideoPlayer } from 'expo-video';

// Google Cast for the watch screen: when a cast session is (or becomes)
// connected, the video's HLS master goes to the Default Media Receiver from
// the local playhead, the phone's player pauses, and the screen's controls
// drive the receiver instead. The receiver reads the master's subtitle
// renditions itself; the track chosen on the phone is mirrored onto it.
// Ending the session leaves the phone paused where the TV stopped.

type Player = ReturnType<typeof useVideoPlayer>;

export interface CastMedia {
  /** Absolute http(s) master playlist URL; anything else is not castable. */
  url: string;
  title: string;
  subtitle?: string;
  poster?: string;
  startAt: number;
}

export function isCastableURL(url: string) {
  return /^https?:\/\//i.test(url);
}

const sameTrack = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

export function useVideoCast(player: Player, media: CastMedia | null) {
  const client = useRemoteMediaClient();
  const device = useCastDevice();
  const status = useMediaStatus();
  const position = useStreamPosition(1);
  const subtitleChange = useEvent(player, 'subtitleTrackChange', { subtitleTrack: player.subtitleTrack, previousSubtitleTrack: null });
  const [failed, setFailed] = useState<{ client: unknown; url: string } | null>(null);
  const lastPositionRef = useRef(0);
  const url = media && isCastableURL(media.url) ? media.url : '';
  // A connected session always gets this screen's video (below), unless the
  // receiver refused it.
  const casting = !!client && !!url && !(failed?.client === client && failed.url === url);

  // Start (or take over) the receiver for this video.
  const mediaRef = useRef(media);
  const statusRef = useRef(status);
  useEffect(() => { mediaRef.current = media; statusRef.current = status; });
  useEffect(() => {
    if (!client || !url) return;
    const remote = statusRef.current?.mediaInfo;
    if ((remote?.contentUrl || remote?.contentId) === url) return;
    const current = mediaRef.current;
    if (!current) return;
    let cancelled = false;
    player.pause();
    client.loadMedia({
      autoplay: true,
      startTime: Math.max(0, current.startAt),
      mediaInfo: {
        contentUrl: url,
        contentId: url,
        contentType: 'application/x-mpegURL',
        streamType: MediaStreamType.BUFFERED,
        metadata: { type: 'movie', title: current.title, subtitle: current.subtitle, images: current.poster ? [{ url: current.poster }] : undefined },
      },
    }).catch(() => { if (!cancelled) setFailed({ client, url }); });
    return () => { cancelled = true; };
  }, [client, player, url]);

  // The phone stays quiet while the TV plays.
  const localPlaying = useEvent(player, 'playingChange', { isPlaying: player.playing })?.isPlaying;
  useEffect(() => { if (casting && localPlaying) player.pause(); }, [casting, localPlaying, player]);

  useEffect(() => { if (casting && position != null) lastPositionRef.current = position; }, [casting, position]);

  // Session over: continue on the phone from where the TV was, paused.
  const wasCastingRef = useRef(false);
  useEffect(() => {
    if (casting) { wasCastingRef.current = true; return; }
    if (!wasCastingRef.current) return;
    wasCastingRef.current = false;
    if (lastPositionRef.current > 0) player.currentTime = lastPositionRef.current;
  }, [casting, player]);

  // Mirror the phone's subtitle choice onto the receiver's tracks.
  const localTrack = subtitleChange?.subtitleTrack ?? null;
  const remoteTracks = status?.mediaInfo?.mediaTracks?.filter((track) => track.type === 'text');
  const remoteActive = status?.activeTrackIds?.join(',') ?? '';
  useEffect(() => {
    if (!casting || !client || !remoteTracks?.length) return;
    const textIDs = new Set(remoteTracks.map((track) => track.id));
    const keep = (status?.activeTrackIds ?? []).filter((trackID) => !textIDs.has(trackID));
    const match = localTrack ? remoteTracks.find((track) => sameTrack(track.name, localTrack.name || localTrack.label) && sameTrack(track.language, localTrack.language))
      ?? remoteTracks.find((track) => sameTrack(track.name, localTrack.name || localTrack.label))
      ?? remoteTracks.find((track) => sameTrack(track.language, localTrack.language)) : undefined;
    const next = match ? [...keep, match.id] : keep;
    if (next.slice().sort().join(',') === (status?.activeTrackIds ?? []).slice().sort().join(',')) return;
    void client.setActiveTrackIds(next).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casting, client, localTrack?.id, remoteActive, remoteTracks?.length]);

  const remotePlaying = status?.playerState === MediaPlayerState.PLAYING || status?.playerState === MediaPlayerState.BUFFERING || status?.playerState === MediaPlayerState.LOADING;
  const togglePlayback = useCallback(() => { if (!client) return; void (remotePlaying ? client.pause() : client.play()).catch(() => undefined); }, [client, remotePlaying]);
  const seek = useCallback((seconds: number) => { if (!client) return; lastPositionRef.current = Math.max(0, seconds); void client.seek({ position: Math.max(0, seconds) }).catch(() => undefined); }, [client]);
  const seekBy = useCallback((seconds: number) => seek(lastPositionRef.current + seconds), [seek]);

  return {
    casting,
    deviceName: device?.friendlyName ?? '',
    position: position ?? 0,
    duration: status?.mediaInfo?.streamDuration ?? 0,
    playing: remotePlaying,
    buffering: status?.playerState === MediaPlayerState.BUFFERING || status?.playerState === MediaPlayerState.LOADING,
    togglePlayback,
    seek,
    seekBy,
  };
}
