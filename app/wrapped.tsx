import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { useI18n } from '@/i18n';
import { wrappedAPI } from '@/wrapped/api';
import { WRAPPED_COLORS } from '@/wrapped/design';
import { WrappedStory } from '@/wrapped/WrappedStory';

export default function WrappedScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, locale } = useI18n();
  const { status: authStatus, account } = useAuth();
  const params = useLocalSearchParams<{ user?: string }>();
  const signedIn = authStatus === 'signedIn';
  const [openedAt] = useState(() => Date.now());

  const status = useQuery({ queryKey: ['wrapped-status', account?.id], queryFn: wrappedAPI.status, enabled: signedIn });
  const edition = status.data;
  const canView = !!edition && (edition.open || edition.preview);
  const wrapped = useQuery({
    queryKey: ['wrapped', edition?.year, account?.id, params.user || '', locale],
    queryFn: () => wrappedAPI.get(edition!.year, params.user || undefined),
    enabled: signedIn && canView,
    staleTime: 5 * 60_000,
  });

  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')), []);
  const formatDate = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'America/Mexico_City' }).format(new Date(value));

  if (wrapped.data) {
    const previewNote = wrapped.data.preview ? t('Preview · public from {date}', { date: formatDate(wrapped.data.starts_at) }) : '';
    return <View style={{ flex: 1, backgroundColor: WRAPPED_COLORS.night }}>
      <StatusBar style="light" />
      <WrappedStory data={wrapped.data} width={width} height={height} previewNote={previewNote} onClose={close} />
    </View>;
  }

  const year = edition?.year ?? 2026;
  let title = '';
  let body = '';
  let action: { label: string, onPress: () => void } | null = null;
  const loading = authStatus === 'loading' || (signedIn && (status.isLoading || (canView && wrapped.isLoading)));
  if (loading) {
    body = t('Wrapping up your year…');
  } else if (!signedIn) {
    title = t('Sign in to see your Wrapped');
    body = t('Your year on GilTube is waiting: what you watched, binged and replayed.');
    action = { label: t('Sign in'), onPress: () => router.push('/login') };
  } else if (status.isError || wrapped.isError) {
    body = t("We couldn't load your Wrapped. Try again in a moment.");
    action = { label: t('Try again'), onPress: () => { void status.refetch(); void wrapped.refetch(); } };
  } else if (!edition || new Date(edition.starts_at).getTime() <= openedAt) {
    title = t('Wrapped {year} has ended', { year });
    body = t('See you next December.');
    action = { label: t('Back to GilTube'), onPress: close };
  } else {
    title = t('Wrapped {year} is almost here', { year });
    body = t('Come back on {date} to see your year on GilTube.', { date: formatDate(edition.starts_at) });
    action = { label: t('Back to GilTube'), onPress: close };
  }

  return <View style={[styles.gate, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
    <StatusBar style="light" />
    <View style={styles.card}>
      <Text style={styles.mark}>GilTube <Text style={{ color: WRAPPED_COLORS.pink, fontWeight: '900' }}>{t('Wrapped')}</Text> {year}</Text>
      {loading && <ActivityIndicator color={WRAPPED_COLORS.pink} size="large" style={{ alignSelf: 'flex-start' }} />}
      {!!title && <Text style={styles.title}>{title}</Text>}
      <Text style={styles.body}>{body}</Text>
      {action && <Pressable onPress={action.onPress} style={styles.btn}><Text style={styles.btnText}>{action.label}</Text></Pressable>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  gate: { flex: 1, backgroundColor: WRAPPED_COLORS.ink, justifyContent: 'center', paddingHorizontal: 24 },
  card: { gap: 18 },
  mark: { color: WRAPPED_COLORS.paper, fontSize: 18, fontWeight: '800' },
  title: { color: WRAPPED_COLORS.paper, fontSize: 40, lineHeight: 42, fontWeight: '900', letterSpacing: -1.2 },
  body: { color: WRAPPED_COLORS.paper, fontSize: 17, lineHeight: 24, fontWeight: '500', opacity: 0.85 },
  btn: { alignSelf: 'flex-start', backgroundColor: WRAPPED_COLORS.pink, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 99 },
  btnText: { color: WRAPPED_COLORS.ink, fontSize: 16, fontWeight: '800' },
});
