import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { giltubeAPI } from '@/api/giltube';
import { useAuth } from '@/auth/AuthProvider';
import { PressableScale } from '@/components/PressableScale';
import { useI18n } from '@/i18n';
import { categoryLabels, stateLabels } from '@/moderation/format';
import { colors, makeStyles, radii, withAlpha } from '@/theme/tokens';
import type { ModerationCase } from '@/types/api';
import { resolveMediaURL } from '@/utils/media';

// Community guidelines warnings and music notices for the account's channels.
export default function WarningsScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, dateTime } = useI18n();
  const { account, status } = useAuth();
  const signedIn = status === 'signedIn' && !!account;
  const overview = useQuery({ queryKey: ['moderation-overview', account?.id], queryFn: giltubeAPI.moderationOverview, enabled: signedIn });
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const data = overview.data;

  return <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
    <View style={styles.header}>
      <PressableScale accessibilityLabel={t('Back')} onPress={goBack} style={styles.back}><Ionicons name="chevron-back" size={25} color={colors.text} /></PressableScale>
      <Text style={styles.heading}>{t('Warnings & notices')}</Text>
    </View>
    {!signedIn ? <View style={styles.center}><Ionicons name="lock-closed-outline" color={colors.textMuted} size={34} /><PressableScale onPress={() => router.push('/login')} style={styles.signIn}><Text style={styles.signInText}>{t('Sign in')}</Text></PressableScale></View>
      : overview.isLoading ? <ActivityIndicator style={styles.loader} color={colors.accentBright} />
      : <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={overview.isRefetching} onRefresh={overview.refetch} tintColor={colors.accentBright} />}>
        <Text style={styles.subtitle}>{t('Community guidelines warnings and music notices for your channels.')}</Text>
        {overview.isError && <Text style={styles.error}>{t('Could not load warnings. Try again.')}</Text>}
        {!!data && data.channels.map((channel) => {
          const max = data.strikes_to_ban || 3;
          const banned = channel.strike_banned || channel.status === 'banned';
          return <View key={channel.id} style={[styles.channel, banned && styles.channelBanned]}>
            <View style={styles.channelTop}>
              <Text numberOfLines={1} style={styles.channelName}>{channel.name}</Text>
              <Text style={[styles.standing, banned ? styles.standingBad : channel.active_strikes ? styles.standingWarn : styles.standingGood]}>{t(banned ? 'Banned' : 'In good standing')}</Text>
            </View>
            <View style={styles.meter}>{Array.from({ length: max }, (_, index) => <View key={index} style={[styles.meterCell, index < channel.active_strikes && styles.meterCellOn]} />)}</View>
            <Text style={styles.channelMeta}>{t('{count} of {max} warnings', { count: channel.active_strikes, max })}</Text>
          </View>;
        })}
        {!!data && <Text style={styles.explainer}>{t('Warnings expire after {days} days. A channel with {max} active warnings is banned.', { days: data.strike_days || 90, max: data.strikes_to_ban || 3 })}</Text>}
        {!!data && !data.cases.length && <View style={styles.empty}><Ionicons name="shield-checkmark-outline" size={34} color={colors.success} /><Text style={styles.emptyText}>{t('Your channels have no warnings or notices.')}</Text></View>}
        {data?.cases.map((item) => <CaseRow key={item.id} item={item} dateLabel={dateTime(item.issued_at || item.created_at, { dateStyle: 'medium' })} />)}
      </ScrollView>}
  </View>;
}

function CaseRow({ item, dateLabel }: { item: ModerationCase; dateLabel: string }) {
  const styles = useStyles();
  const { t } = useI18n();
  const music = item.kind === 'music_notice';
  const live = item.state === 'active' || item.state === 'under_review';
  const detail = music ? t('Music notice') : item.categories.map((category) => t(categoryLabels[category])).join(' · ') || t('Community guidelines warning');
  return <PressableScale onPress={() => router.push({ pathname: '/warnings/[id]', params: { id: item.id } })} style={[styles.case, !live && styles.caseInactive]}>
    <View style={styles.thumbWrap}>
      <Image source={resolveMediaURL(item.video_thumbnail || '')} style={styles.thumb} contentFit="cover" blurRadius={music ? 0 : 18} />
      <View style={[styles.kindIcon, music ? styles.kindMusic : styles.kindWarning]}><Ionicons name={music ? 'musical-notes' : 'warning'} size={12} color={colors.white} /></View>
    </View>
    <View style={styles.caseCopy}>
      <Text numberOfLines={2} style={styles.caseTitle}>{item.video_title || t('The video was deleted.')}</Text>
      <Text numberOfLines={1} style={styles.caseDetail}>{detail}</Text>
      <View style={styles.caseMeta}>
        <Text style={[styles.chip, music ? styles.chipMusic : item.state === 'active' ? styles.chipActive : item.state === 'under_review' ? styles.chipReview : styles.chipMuted]}>{t(music && item.state === 'active' ? 'Music notice' : stateLabels[item.state])}</Text>
        <Text style={styles.caseDate}>{dateLabel}</Text>
      </View>
    </View>
    <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
  </PressableScale>;
}

const useStyles = makeStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, color: colors.text, fontSize: 24, fontWeight: '900' },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 16 },
  loader: { marginTop: 80 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  signIn: { height: 44, paddingHorizontal: 24, borderRadius: radii.pill, backgroundColor: colors.gilid, justifyContent: 'center' },
  signInText: { color: colors.black, fontWeight: '900' },
  error: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  channel: { padding: 14, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  channelBanned: { borderColor: withAlpha('#ef4444', .5), backgroundColor: withAlpha('#ef4444', .08) },
  channelTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  channelName: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '900' },
  standing: { fontSize: 11, fontWeight: '800' },
  standingGood: { color: colors.success },
  standingWarn: { color: colors.warning },
  standingBad: { color: colors.danger },
  meter: { flexDirection: 'row', gap: 6, marginTop: 12 },
  meterCell: { flex: 1, height: 7, borderRadius: 4, backgroundColor: colors.surfaceStrong },
  meterCellOn: { backgroundColor: '#ef4444' },
  channelMeta: { color: colors.textMuted, fontSize: 11, marginTop: 8 },
  explainer: { color: colors.textDim, fontSize: 11, lineHeight: 16, marginTop: 2, marginBottom: 18 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 50 },
  emptyText: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  case: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  caseInactive: { opacity: .62 },
  thumbWrap: { width: 112 },
  thumb: { width: 112, aspectRatio: 16 / 9, borderRadius: radii.md, backgroundColor: colors.surfaceStrong },
  kindIcon: { position: 'absolute', left: 6, top: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  kindWarning: { backgroundColor: '#dc2626' },
  kindMusic: { backgroundColor: '#0284c7' },
  caseCopy: { flex: 1, minWidth: 0 },
  caseTitle: { color: colors.text, fontSize: 13, lineHeight: 17, fontWeight: '800' },
  caseDetail: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  caseMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 },
  chip: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill, fontSize: 10, fontWeight: '900' },
  chipActive: { color: '#fecaca', backgroundColor: withAlpha('#ef4444', .22) },
  chipReview: { color: '#fde68a', backgroundColor: withAlpha('#f59e0b', .22) },
  chipMusic: { color: '#bae6fd', backgroundColor: withAlpha('#0ea5e9', .22) },
  chipMuted: { color: colors.textMuted, backgroundColor: colors.surfaceStrong },
  caseDate: { color: colors.textDim, fontSize: 10 },
}));
