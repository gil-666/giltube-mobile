import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APIError } from '@/api/client';
import { giltubeAPI } from '@/api/giltube';
import { PressableScale } from '@/components/PressableScale';
import { useI18n } from '@/i18n';
import { actionLabels, categoryLabels, formatTimestamp, originLabels, stateLabels } from '@/moderation/format';
import { musicImage } from '@/music/quality';
import { openVideo } from '@/player/navigation';
import { colors, makeStyles, radii, withAlpha } from '@/theme/tokens';
import type { ContentDetection, ModerationCase, MusicCredit, MusicDetection } from '@/types/api';
import { resolveMediaURL } from '@/utils/media';

function explanation(item: ModerationCase) {
  if (item.kind === 'music_notice') return item.state === 'active' ? 'This video uses music from GilTube Music. This is only a notice: nothing happens to your video or your channel. A “Music in this video” credit is shown under it.' : 'This music notice was withdrawn.';
  switch (item.state) {
    case 'under_review': return 'This video is hidden from the public while a moderator reviews it. No warning has been issued. You will be notified of the result.';
    case 'reversed': return 'This warning was reversed and no longer counts against your channel.';
    case 'dismissed': return 'A moderator reviewed this video and found no problem.';
    case 'expired': return 'This warning has expired and no longer counts against your channel.';
    default: return 'This video breaks the GilTube community guidelines. Warnings count against your channel until they expire.';
  }
}

// One warning or music notice: opened from the list, a moderation
// notification, or a giltube.gilservers.com/warnings/<id> link.
export default function WarningScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const { t, dateTime } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const caseID = String(id || '');
  const query = useQuery({
    queryKey: ['moderation-case', caseID],
    queryFn: () => giltubeAPI.moderationCase(caseID),
    enabled: !!caseID,
    retry: (count, error) => !(error instanceof APIError && (error.status === 404 || error.status === 401)) && count < 1,
  });
  const [appeal, setAppeal] = useState('');
  const [appealError, setAppealError] = useState('');
  const appealMutation = useMutation({
    mutationFn: (text: string) => giltubeAPI.appealModerationCase(caseID, text),
    onSuccess: () => { setAppeal(''); void client.invalidateQueries({ queryKey: ['moderation-case', caseID] }); void client.invalidateQueries({ queryKey: ['moderation-overview'] }); },
    onError: (error) => setAppealError(error instanceof Error && error.message ? error.message : t('Could not send the appeal.')),
  });
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/warnings'));
  const date = (value?: string) => value ? dateTime(value, { dateStyle: 'medium' }) : '';
  const data = query.data;
  const item = data?.case;
  const music = item?.kind === 'music_notice';
  const submitAppeal = () => {
    const text = appeal.trim();
    if (text.length < 10) { setAppealError(t('Write at least 10 characters.')); return; }
    setAppealError('');
    appealMutation.mutate(text);
  };

  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <View style={[styles.header, { marginTop: insets.top + 8 }]}>
      <PressableScale accessibilityLabel={t('Back')} onPress={goBack} style={styles.back}><Ionicons name="chevron-back" size={25} color={colors.text} /></PressableScale>
      <PressableScale onPress={() => router.replace('/warnings')}><Text style={styles.allLink}>{t('All warnings & notices')}</Text></PressableScale>
    </View>
    {query.isLoading ? <ActivityIndicator style={styles.loader} color={colors.accentBright} />
      : !item ? <View style={styles.missing}><Ionicons name="shield-outline" size={34} color={colors.textMuted} /><Text style={styles.missingText}>{t(query.error instanceof APIError && query.error.status !== 404 && query.error.status !== 401 ? 'Could not load warnings. Try again.' : 'This warning was not found.')}</Text></View>
      : <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 48 }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} tintColor={colors.accentBright} />}>
        <View style={styles.kindRow}>
          <View style={[styles.kindIcon, music ? styles.kindMusic : styles.kindWarning]}><Ionicons name={music ? 'musical-notes' : 'warning'} size={16} color={colors.white} /></View>
          <Text style={styles.kind}>{t(music ? 'Music notice' : 'Community guidelines warning')}</Text>
          <Text style={[styles.chip, music ? styles.chipMusic : item.state === 'active' ? styles.chipActive : item.state === 'under_review' ? styles.chipReview : styles.chipMuted]}>{t(stateLabels[item.state])}</Text>
        </View>
        <Text style={styles.explanation}>{t(explanation(item))}</Text>

        {!music && <View style={styles.card}>
          <View style={styles.meter}>{Array.from({ length: data.strikes_to_ban || 3 }, (_, index) => <View key={index} style={[styles.meterCell, index < data.active_strikes && styles.meterCellOn]} />)}</View>
          <Text style={styles.meta}>{t('{count} of {max} warnings', { count: data.active_strikes, max: data.strikes_to_ban || 3 })} · {item.channel_name}</Text>
          <Text style={styles.dim}>{t('Warnings expire after {days} days. A channel with {max} active warnings is banned.', { days: data.strike_days || 90, max: data.strikes_to_ban || 3 })}</Text>
        </View>}

        <Text style={styles.section}>{t('Video')}</Text>
        <View style={styles.videoCard}>
          <Image source={resolveMediaURL(item.video_thumbnail || '')} style={styles.thumb} contentFit="cover" blurRadius={music ? 0 : 18} />
          <View style={styles.videoCopy}>
            <Text numberOfLines={2} style={styles.videoTitle}>{item.video_title || t('The video was deleted.')}</Text>
            {!music && item.action !== 'none' && <Text style={styles.meta}>{t(actionLabels[item.action])}</Text>}
            {!item.video_available ? <Text style={styles.dim}>{t('The video was deleted.')}</Text>
              : <>
                {(item.action === 'removed' || item.action === 'held') && !music && <Text style={styles.dim}>{t('Only you can see this video.')}</Text>}
                {!!item.video_id && <PressableScale onPress={() => openVideo(item.video_id!)} style={styles.openVideo}><Ionicons name="play" size={13} color={colors.onAccent} /><Text style={styles.openVideoText}>{t('Open video')}</Text></PressableScale>}
              </>}
          </View>
        </View>

        <Text style={styles.section}>{t('Detected content')}</Text>
        {music
          ? (item.detections as MusicDetection[] | null || []).map((detection, index) => <MusicRow key={`${detection.track_id}-${index}`} detection={detection} link={data.music_tracks?.[detection.track_id]} videoID={item.video_available ? item.video_id : undefined} />)
          : (item.detections as ContentDetection[] | null || []).map((detection) => <ContentRow key={detection.category} detection={detection} duration={item.video_duration} videoID={item.video_available ? item.video_id : undefined} />)}
        {!item.detections?.length && !music && !!item.categories.length && <Text style={styles.meta}>{item.categories.map((category) => t(categoryLabels[category])).join(' · ')}</Text>}

        <View style={styles.facts}>
          {!!originLabels[item.origin] && <Text style={styles.fact}>{t(originLabels[item.origin])}</Text>}
          <Text style={styles.fact}>{t('Detected {date}', { date: date(item.created_at) })}</Text>
          {!!item.issued_at && !music && <Text style={styles.fact}>{t('Issued {date}', { date: date(item.issued_at) })}</Text>}
          {!!item.expires_at && !music && (item.state === 'active' || item.state === 'expired') && <Text style={styles.fact}>{t(item.state === 'expired' ? 'Expired {date}' : 'Expires {date}', { date: date(item.expires_at) })}</Text>}
        </View>

        {!!item.note && <View style={styles.note}><Text style={styles.noteTitle}>{t('Message from the moderator')}</Text><Text style={styles.noteText}>{item.note}</Text></View>}

        {!music && (item.appeal_status !== 'none' || item.can_appeal) && <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('Appeal')}</Text>
          {item.appeal_status !== 'none' ? <>
            <Text style={styles.dim}>{t('Your appeal')}</Text>
            <Text style={styles.appealText}>{item.appeal_text}</Text>
            <Text style={[styles.appealStatus, item.appeal_status === 'approved' ? { color: colors.success } : item.appeal_status === 'denied' ? { color: colors.danger } : { color: colors.warning }]}>{t(item.appeal_status === 'approved' ? 'Your appeal was approved and the warning was removed.' : item.appeal_status === 'denied' ? 'Your appeal was denied. The warning stays.' : 'Your appeal is waiting for a moderator.')}</Text>
            {!!item.appeal_response && <><Text style={[styles.dim, { marginTop: 10 }]}>{t('Moderator response')}</Text><Text style={styles.appealText}>{item.appeal_response}</Text></>}
          </> : <>
            <Text style={styles.dim}>{t('If you think this is a mistake, tell us why. You can appeal each warning once.')}</Text>
            <TextInput value={appeal} onChangeText={setAppeal} multiline maxLength={2000} placeholder={t('Explain why this video does not break the guidelines…')} placeholderTextColor={colors.textDim} style={styles.input} />
            {!!appealError && <Text style={styles.error}>{appealError}</Text>}
            <PressableScale disabled={appealMutation.isPending} onPress={submitAppeal} style={[styles.submit, appealMutation.isPending && { opacity: .6 }]}><Text style={styles.submitText}>{t(appealMutation.isPending ? 'Sending…' : 'Send appeal')}</Text></PressableScale>
          </>}
        </View>}
      </ScrollView>}
  </KeyboardAvoidingView>;
}

function ContentRow({ detection, duration, videoID }: { detection: ContentDetection; duration: number; videoID?: string }) {
  const styles = useStyles();
  const { t } = useI18n();
  const segments = detection.segments || [];
  return <View style={styles.card}>
    <Text style={styles.cardTitle}>{t(categoryLabels[detection.category] || detection.category)}</Text>
    {detection.whole_video ? <Text style={styles.meta}>{t('Throughout the video')}</Text> : <>
      {duration > 0 && <View style={styles.timeline}>{segments.map((segment, index) => <View key={index} style={[styles.timelineMark, { left: `${Math.min(100, (segment.start / duration) * 100)}%`, width: `${Math.max(1.2, ((segment.end - segment.start) / duration) * 100)}%` }]} />)}</View>}
      <Text style={styles.dim}>{t('Where it appears')}</Text>
      <View style={styles.segments}>{segments.map((segment, index) => <PressableScale key={index} disabled={!videoID} onPress={() => videoID && openVideo(videoID, { startAt: segment.start })} style={styles.segment}>
        {!!videoID && <Ionicons name="play" size={10} color={colors.accentBright} />}
        <Text style={styles.segmentText}>{segment.end - segment.start >= 1 ? t('{start} – {end}', { start: formatTimestamp(segment.start), end: formatTimestamp(segment.end) }) : formatTimestamp(segment.start)}</Text>
      </PressableScale>)}</View>
    </>}
  </View>;
}

function MusicRow({ detection, link, videoID }: { detection: MusicDetection; link?: MusicCredit; videoID?: string }) {
  const styles = useStyles();
  const { t } = useI18n();
  return <View style={[styles.card, styles.musicRow]}>
    <Image source={musicImage(link?.cover_url || detection.cover_url, 'sm')} style={styles.cover} contentFit="cover" />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text numberOfLines={1} style={styles.cardTitle}>{link?.title || detection.title}</Text>
      <Text numberOfLines={1} style={styles.meta}>{link?.artist_name || detection.artist}</Text>
      <PressableScale disabled={!videoID} onPress={() => videoID && openVideo(videoID, { startAt: detection.start })}><Text style={styles.segmentText}>{t('Plays {start} – {end}', { start: formatTimestamp(detection.start), end: formatTimestamp(detection.end) })}</Text></PressableScale>
      <Text style={styles.dim}>{t('from {time} into the song', { time: formatTimestamp(detection.track_start) })}</Text>
      {link?.slug ? <PressableScale onPress={() => router.push(`/music/tracks/${link.slug}`)} style={styles.trackLink}><Ionicons name="musical-notes" size={12} color={colors.accentBright} /><Text style={styles.trackLinkText}>{t('Open in GilTube Music')}</Text></PressableScale>
        : <Text style={styles.dim}>{t('Not published on GilTube Music')}</Text>}
    </View>
  </View>;
}

const useStyles = makeStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  header: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  allLink: { color: colors.accentBright, fontSize: 12, fontWeight: '800', paddingHorizontal: 8 },
  loader: { marginTop: 80 },
  missing: { alignItems: 'center', gap: 12, marginTop: 90, paddingHorizontal: 30 },
  missingText: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  kindIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  kindWarning: { backgroundColor: '#dc2626' },
  kindMusic: { backgroundColor: '#0284c7' },
  kind: { flex: 1, color: colors.text, fontSize: 19, fontWeight: '900' },
  chip: { overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 4, borderRadius: radii.pill, fontSize: 10, fontWeight: '900' },
  chipActive: { color: '#fecaca', backgroundColor: withAlpha('#ef4444', .22) },
  chipReview: { color: '#fde68a', backgroundColor: withAlpha('#f59e0b', .22) },
  chipMusic: { color: '#bae6fd', backgroundColor: withAlpha('#0ea5e9', .22) },
  chipMuted: { color: colors.textMuted, backgroundColor: colors.surfaceStrong },
  explanation: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 12 },
  section: { color: colors.text, fontSize: 16, fontWeight: '900', marginTop: 22, marginBottom: 10 },
  card: { padding: 14, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginTop: 12, gap: 4 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '900' },
  meta: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  dim: { color: colors.textDim, fontSize: 11, lineHeight: 16 },
  meter: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  meterCell: { flex: 1, height: 7, borderRadius: 4, backgroundColor: colors.surfaceStrong },
  meterCellOn: { backgroundColor: '#ef4444' },
  videoCard: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumb: { width: 132, aspectRatio: 16 / 9, borderRadius: radii.md, backgroundColor: colors.surfaceStrong },
  videoCopy: { flex: 1, minWidth: 0, gap: 4 },
  videoTitle: { color: colors.text, fontSize: 13, lineHeight: 17, fontWeight: '800' },
  openVideo: { alignSelf: 'flex-start', height: 30, paddingHorizontal: 12, marginTop: 4, borderRadius: radii.pill, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', gap: 6 },
  openVideoText: { color: colors.onAccent, fontSize: 11, fontWeight: '900' },
  timeline: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceStrong, overflow: 'hidden', marginVertical: 8 },
  timelineMark: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#ef4444' },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 },
  segment: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.pill, backgroundColor: colors.surfaceStrong },
  segmentText: { color: colors.accentBright, fontSize: 12, fontWeight: '800', marginTop: 4 },
  musicRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  cover: { width: 64, height: 64, borderRadius: radii.md, backgroundColor: colors.surfaceStrong },
  trackLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  trackLinkText: { color: colors.accentBright, fontSize: 12, fontWeight: '800' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  fact: { color: colors.textMuted, fontSize: 11, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radii.pill, backgroundColor: colors.surface, overflow: 'hidden' },
  note: { marginTop: 16, padding: 14, borderRadius: radii.lg, borderLeftWidth: 3, borderLeftColor: colors.accentBright, backgroundColor: colors.surface },
  noteTitle: { color: colors.text, fontSize: 12, fontWeight: '900', marginBottom: 4 },
  noteText: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  appealText: { color: colors.text, fontSize: 13, lineHeight: 19 },
  appealStatus: { fontSize: 12, fontWeight: '800', marginTop: 8 },
  input: { minHeight: 110, marginTop: 10, padding: 12, borderRadius: radii.md, backgroundColor: colors.surfaceStrong, color: colors.text, fontSize: 13, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  submit: { alignSelf: 'flex-start', height: 38, paddingHorizontal: 18, marginTop: 10, borderRadius: radii.pill, backgroundColor: colors.accent, justifyContent: 'center' },
  submitText: { color: colors.onAccent, fontSize: 12, fontWeight: '900' },
}));
