import { router } from 'expo-router';
import { Alert } from 'react-native';

type Translate = (key: string) => string;

/**
 * GilFlix and GilTube Music play only for registered users. Asks a guest (or
 * someone whose session expired) to sign in.
 */
export function promptSignIn(t: Translate, kind: 'watch' | 'listen') {
  Alert.alert(
    t(kind === 'watch' ? 'Sign in to watch' : 'Sign in to listen'),
    t(kind === 'watch'
      ? 'Movies, series and music on GilTube are for registered users. Sign in or create a free account to keep watching.'
      : 'GilTube Music is for registered users. Sign in or create a free account to listen.'),
    [
      { text: t('Not now'), style: 'cancel' },
      { text: t('Sign in'), onPress: () => router.push('/login') },
    ],
  );
}
