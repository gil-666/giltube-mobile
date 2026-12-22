import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { giltubeAPI } from '@/api/giltube';
import { useAuth } from '@/auth/AuthProvider';
import { useActiveChannel } from '@/channels/ChannelProvider';
import { Brand } from '@/components/Brand';
import { PressableScale } from '@/components/PressableScale';
import { useI18n } from '@/i18n';
import { SIDEBAR_WIDTH, type SidebarMode } from '@/layout/tablet';
import { colors, makeStyles, radii, withAlpha } from '@/theme/tokens';
import { resolveMediaURL } from '@/utils/media';

type IconName = keyof typeof Ionicons.glyphMap;

// The web sidebar, trimmed to what the app's bottom bar and You screen offer:
// the four destinations, Create, and the signed-in shortcuts. Replaces the
// bottom tab bar on wide windows (see app/(tabs)/_layout.tsx).
export function TabletSidebar({ mode, activeRoute, onNavigate, onCreate }: {
  mode: Exclude<SidebarMode, 'none'>;
  activeRoute: string;
  onNavigate: (routeName: string) => void;
  onCreate: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { account, status } = useAuth();
  const { activeChannel } = useActiveChannel();
  const signedIn = status === 'signedIn';
  const unread = useQuery({ queryKey: ['notification-count'], queryFn: giltubeAPI.unreadNotifications, enabled: signedIn, refetchInterval: 60_000 });
  const full = mode === 'full';
  // Geels play edge to edge on black, like the bottom bar there.
  const immersive = activeRoute === 'geels';

  const primary: { route: string; label: string; icon: IconName; activeIcon: IconName }[] = [
    { route: 'index', label: t('Home'), icon: 'home-outline', activeIcon: 'home' },
    { route: 'geels', label: t('Geels'), icon: 'phone-portrait-outline', activeIcon: 'phone-portrait' },
    { route: 'gilflix', label: 'GilFlix', icon: 'film-outline', activeIcon: 'film' },
    { route: 'music', label: t('Music'), icon: 'musical-notes-outline', activeIcon: 'musical-notes' },
  ];
  const personal: { key: string; label: string; icon: IconName; activeIcon: IconName; badge?: number; onPress: () => void }[] = [
    { key: 'subscriptions', label: t('Subscriptions'), icon: 'albums-outline', activeIcon: 'albums', onPress: () => onNavigate('subscriptions') },
    { key: 'library', label: t('Library'), icon: 'library-outline', activeIcon: 'library', onPress: () => onNavigate('library') },
    { key: 'notifications', label: t('Notifications'), icon: 'notifications-outline', activeIcon: 'notifications', badge: unread.data?.unread_count, onPress: () => router.push('/notifications') },
  ];
  const initial = (activeChannel?.name || account?.username || '').charAt(0).toUpperCase();

  return (
    <View style={[styles.sidebar, { width: SIDEBAR_WIDTH[mode] + insets.left, paddingLeft: insets.left, paddingTop: insets.top + (full ? 6 : 14), paddingBottom: Math.max(insets.bottom, 10) }, immersive && styles.immersive]}>
      {full && <View style={styles.brand}><Brand compact /></View>}
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, !full && styles.railContent]} showsVerticalScrollIndicator={false}>
        {primary.map((item) => <NavItem key={item.route} full={full} label={item.label} icon={activeRoute === item.route ? item.activeIcon : item.icon} active={activeRoute === item.route} onPress={() => onNavigate(item.route)} />)}
        <PressableScale accessibilityRole="button" accessibilityLabel={t('Create')} onPress={onCreate} style={[styles.create, !full && styles.createRail]}>
          <Ionicons name="add" size={full ? 22 : 26} color={colors.onAccent} />
          {full && <Text style={styles.createText}>{t('Create')}</Text>}
        </PressableScale>
        {signedIn && <>
          <View style={styles.divider} />
          {full && <Text style={styles.heading}>{t('YOU')}</Text>}
          {personal.map((item) => <NavItem key={item.key} full={full} label={item.label} icon={activeRoute === item.key ? item.activeIcon : item.icon} active={activeRoute === item.key} badge={item.badge} onPress={item.onPress} />)}
        </>}
      </ScrollView>
      <View style={styles.divider} />
      <PressableScale accessibilityRole="button" accessibilityLabel={t('You')} onPress={() => signedIn ? onNavigate('profile') : router.push('/login')} style={[styles.profile, !full && styles.profileRail, activeRoute === 'profile' && styles.itemActive]}>
        {signedIn && activeChannel?.avatar_url
          ? <Image source={resolveMediaURL(activeChannel.avatar_url)} style={styles.avatar} contentFit="cover" recyclingKey={activeChannel.avatar_url} />
          : signedIn && initial
            ? <View style={[styles.avatar, styles.initial]}><Text style={styles.initialText}>{initial}</Text></View>
            : <Ionicons name="person-circle" size={34} color={colors.textMuted} />}
        {full && <View style={styles.profileCopy}>
          <Text numberOfLines={1} style={styles.profileName}>{signedIn ? activeChannel?.name || account?.username || t('You') : t('Guest')}</Text>
          <Text numberOfLines={1} style={styles.profileMeta}>{signedIn ? `@${account?.gilid_username || account?.username}` : t('Sign in')}</Text>
        </View>}
      </PressableScale>
    </View>
  );
}

function NavItem({ full, label, icon, active, badge, onPress }: { full: boolean; label: string; icon: IconName; active: boolean; badge?: number; onPress: () => void }) {
  const styles = useStyles();
  const badgeText = badge ? (badge > 99 ? '99+' : String(badge)) : '';
  return (
    <PressableScale accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={onPress} style={[full ? styles.item : styles.railItem, active && styles.itemActive]}>
      <View>
        <Ionicons name={icon} size={full ? 22 : 24} color={active ? colors.text : colors.textMuted} />
        {!!badgeText && !full && <View style={styles.railBadge}><Text style={styles.badgeText}>{badgeText}</Text></View>}
      </View>
      <Text numberOfLines={1} style={[full ? styles.itemLabel : styles.railLabel, active && styles.labelActive]}>{label}</Text>
      {!!badgeText && full && <View style={styles.badge}><Text style={styles.badgeText}>{badgeText}</Text></View>}
    </PressableScale>
  );
}

const useStyles = makeStyles(() => ({
  sidebar: { height: '100%', backgroundColor: colors.canvas, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.border },
  immersive: { backgroundColor: '#000', borderRightColor: 'rgba(255,255,255,0.08)' },
  brand: { height: 58, paddingHorizontal: 18, justifyContent: 'center' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 12, paddingTop: 4, gap: 2 },
  railContent: { paddingHorizontal: 6, alignItems: 'stretch', gap: 4 },
  item: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 12, borderRadius: radii.md },
  itemActive: { backgroundColor: withAlpha(colors.text, 0.09) },
  itemLabel: { flex: 1, color: colors.textMuted, fontSize: 14, fontWeight: '700' },
  labelActive: { color: colors.text, fontWeight: '900' },
  railItem: { minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radii.md, paddingHorizontal: 2 },
  railLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '700' },
  create: { height: 44, marginTop: 10, marginBottom: 2, marginHorizontal: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radii.pill, backgroundColor: colors.accentBright },
  createRail: { width: 50, height: 50, borderRadius: 25, alignSelf: 'center', marginHorizontal: 0 },
  createText: { color: colors.onAccent, fontSize: 14, fontWeight: '900' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12, marginHorizontal: 12, backgroundColor: colors.border },
  heading: { color: colors.textDim, fontSize: 10, fontWeight: '900', letterSpacing: 1.5, paddingHorizontal: 12, marginBottom: 6 },
  badge: { minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentBright },
  railBadge: { position: 'absolute', top: -5, right: -11, minWidth: 18, height: 16, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentBright },
  badgeText: { color: colors.onAccent, fontSize: 9, fontWeight: '900' },
  profile: { minHeight: 54, marginHorizontal: 12, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: radii.md },
  profileRail: { marginHorizontal: 6, justifyContent: 'center', paddingHorizontal: 0 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceStrong },
  initial: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  initialText: { color: colors.onAccent, fontSize: 14, fontWeight: '900' },
  profileCopy: { flex: 1, minWidth: 0 },
  profileName: { color: colors.text, fontSize: 13, fontWeight: '800' },
  profileMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
}));
