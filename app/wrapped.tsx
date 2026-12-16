import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { useI18n } from '@/i18n';
import { wrappedAPI } from '@/wrapped/api';
import { WRAPPED_COLORS, WRAPPED_FONTS } from '@/wrapped/design';
import { WrappedStory } from '@/wrapped/WrappedStory';

export default function WrappedScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, locale } = useI18n();
  const { status: authStatus, account } = useAuth();
  const params = useLocalSearchParams<{ user?: string }>();
  const signedIn = authStatus === 'signedIn';
  const [openedAt] = useState(() => Date.now());
  // The Wrapped look ships its own fonts (OFL); an error falls back to system fonts.
  const [fontsLoaded, fontsError] = useFonts({
    [WRAPPED_FONTS.display]: require('../assets/fonts/wrapped/Rajdhani-Bold.ttf'),
    [WRAPPED_FONTS.displaySemi]: require('../assets/fonts/wrapped/Rajdhani-SemiBold.ttf'),
    [WRAPPED_FONTS.mono]: require('../assets/fonts/wrapped/JetBrainsMono-Medium.ttf'),
    [WRAPPED_FONTS.monoBold]: require('../assets/fonts/wrapped/JetBrainsMono-ExtraBold.ttf'),
  });
  const fontsReady = fontsLoaded || !!fontsError;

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

  if (wrapped.data && fontsReady) {
    const previewNote = wrapped.data.preview ? t('Preview · public from {date}', { date: formatDate(wrapped.data.starts_at) }) : '';
    return <View style={{ flex: 1, backgroundColor: WRAPPED_COLORS.void }}>
      <StatusBar style="light" />
      <WrappedStory data={wrapped.data} width={width} height={height} previewNote={previewNote} onClose={close} />
    </View>;
  }

  const year = edition?.year ?? 2026;
  let title = '';
  let body = '';
  let action: { label: string, onPress: () => void } | null = null;
  const loading = !fontsReady || authStatus === 'loading' || (signedIn && (status.isLoading || (canView && wrapped.isLoading)));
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
      <View style={styles.markRow}>
        <View style={styles.logo}><Text style={styles.logoText}>G</Text></View>
        <Text style={styles.mark}>GILTUBE<Text style={{ color: WRAPPED_COLORS.red }}>{'//'}</Text>WRAPPED <Text style={{ opacity: 0.6 }}>{year}</Text></Text>
      </View>
      {loading && <ActivityIndicator color={WRAPPED_COLORS.red} size="large" style={{ alignSelf: 'flex-start' }} />}
      {!!title && <Text style={styles.title}>{title}</Text>}
      <Text style={styles.body}>{body}</Text>
      {action && <Pressable onPress={action.onPress} style={styles.btn}><Text style={styles.btnText}>{action.label}</Text></Pressable>}
    </View>
  </View>;
}

// Font families fall back to the system font until the Wrapped fonts load.
const styles = StyleSheet.create({
  gate: { flex: 1, backgroundColor: WRAPPED_COLORS.void, justifyContent: 'center', paddingHorizontal: 24 },
  card: { gap: 18, borderLeftWidth: 4, borderLeftColor: WRAPPED_COLORS.red, paddingLeft: 18 },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 28, height: 28, backgroundColor: WRAPPED_COLORS.red, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: WRAPPED_COLORS.paper, fontSize: 22, lineHeight: 26, fontFamily: WRAPPED_FONTS.display, fontWeight: '900' },
  mark: { color: WRAPPED_COLORS.paper, fontSize: 13, letterSpacing: 1.5, fontFamily: WRAPPED_FONTS.monoBold },
  title: { color: WRAPPED_COLORS.paper, fontSize: 44, lineHeight: 42, fontFamily: WRAPPED_FONTS.display, textTransform: 'uppercase' },
  body: { color: WRAPPED_COLORS.paper, fontSize: 14, lineHeight: 22, fontFamily: WRAPPED_FONTS.mono, opacity: 0.8 },
  btn: { alignSelf: 'flex-start', backgroundColor: WRAPPED_COLORS.red, paddingVertical: 12, paddingHorizontal: 22 },
  btnText: { color: WRAPPED_COLORS.paper, fontSize: 14, fontFamily: WRAPPED_FONTS.monoBold, textTransform: 'uppercase' },
});
