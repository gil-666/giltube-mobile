import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useActiveChannel } from '@/channels/ChannelProvider';
import { PressableScale } from '@/components/PressableScale';
import { useI18n } from '@/i18n';
import { colors, makeStyles } from '@/theme/tokens';
import { resolveMediaURL } from '@/utils/media';

// Top-right avatar that opens the You screen (it used to be a bottom tab).
export function ProfileButton({ size = 36, color, style }: { size?: number; color?: string; style?: object }) {
  const styles = useStyles();
  const { t } = useI18n();
  const { account, status } = useAuth();
  const { activeChannel } = useActiveChannel();
  const signedIn = status === 'signedIn';
  const round = { width: size, height: size, borderRadius: size / 2 };
  const initial = (activeChannel?.name || account?.username || '').charAt(0).toUpperCase();
  return <PressableScale accessibilityLabel={t('You')} accessibilityRole="button" onPress={() => router.push('/(tabs)/profile')} style={[styles.wrap, { width: size + 8, height: size + 8 }, style]}>
    {signedIn && activeChannel?.avatar_url
      ? <Image source={resolveMediaURL(activeChannel.avatar_url)} style={[round, styles.image]} contentFit="cover" recyclingKey={activeChannel.avatar_url} />
      : signedIn && initial
        ? <View style={[round, styles.initial]}><Text style={[styles.initialText, { fontSize: size * 0.42 }]}>{initial}</Text></View>
        : <Ionicons name="person-circle" size={size + 4} color={color || colors.text} />}
  </PressableScale>;
}

const useStyles = makeStyles(() => ({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  image: { backgroundColor: 'rgba(255,255,255,.12)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,.35)' },
  initial: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  initialText: { color: colors.onAccent, fontWeight: '900' },
}));
