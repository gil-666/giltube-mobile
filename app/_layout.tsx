import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setContentLanguage } from '@/api/client';
import { AuthProvider } from '@/auth/AuthProvider';
import { lockAppOrientation } from '@/layout/tablet';
import { AppLinkVerificationPrompt } from '@/app-links/AppLinkVerificationPrompt';
import { ChannelProvider } from '@/channels/ChannelProvider';
import { useI18n } from '@/i18n';
import { DownloadProvider } from '@/downloads/DownloadProvider';
import { MusicDownloadsProvider } from '@/music/MusicDownloadsProvider';
import { MusicPlayerProvider } from '@/music/MusicPlayerProvider';
import { StartupNewsPanel } from '@/news/StartupNewsPanel';
import { NotificationProvider } from '@/notifications/NotificationProvider';
import { PlayerProvider } from '@/player/PlayerProvider';
import { AppSettingsProvider } from '@/settings/AppSettingsProvider';
import { ThemeBackdrop } from '@/theme/ThemeBackdrop';
import { ThemeProvider, useSiteTheme } from '@/theme/ThemeProvider';
import { colors, useThemeVersion } from '@/theme/tokens';
import { SilentOTAUpdates } from '@/updates/SilentOTAUpdates';
import { PlayStoreUpdatePrompt } from '@/updates/PlayStoreUpdatePrompt';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export default function RootLayout() {
  useEffect(() => {
    void lockAppOrientation();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider><ThemeProvider>
            <AppSettingsProvider><ChannelProvider><NotificationProvider><DownloadProvider>
              <PlayerProvider><MusicDownloadsProvider><MusicPlayerProvider>
                <ContentLanguageSync />
                <AppLinkVerificationPrompt />
                <PlayStoreUpdatePrompt />
                <ThemedNavigator />
                <StartupNewsPanel />
                <SilentOTAUpdates />
              </MusicPlayerProvider></MusicDownloadsProvider></PlayerProvider>
            </DownloadProvider></NotificationProvider></ChannelProvider></AppSettingsProvider>
          </ThemeProvider></AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Keeps catalog requests in the app language and refetches them when it
// changes. Set during render so the first requests already carry it.
function ContentLanguageSync() {
  const { locale } = useI18n();
  const queryClient = useQueryClient();
  const language = locale === 'es-MX' ? 'es' : '';
  setContentLanguage(language);
  const previous = useRef(language);
  useEffect(() => {
    if (previous.current === language) return;
    previous.current = language;
    void queryClient.invalidateQueries();
  }, [language, queryClient]);
  return null;
}

// Re-renders the navigator on theme changes (screen background, status bar)
// and draws the theme backdrop behind every screen.
function ThemedNavigator() {
  useThemeVersion();
  const { scheme } = useSiteTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ThemeBackdrop />
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.screen },
          animation: 'fade_from_bottom',
          animationDuration: 260,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="video/[id]" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="live/[channelId]" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="channel/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="gilflix/movies" options={{ animation: 'none' }} />
        <Stack.Screen name="gilflix/series" options={{ animation: 'none' }} />
        <Stack.Screen name="movies/index" options={{ animation: 'none' }} />
        <Stack.Screen name="movies/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="series/index" options={{ animation: 'none' }} />
        <Stack.Screen name="series/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="upload" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="go-live" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="dashboard" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="notification-settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="watch-parties/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="watch-party/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="playback-settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="channels/manage" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="playlist/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="themes/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="themes/[code]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="news/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="warnings/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="warnings/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/releases/[slug]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/artists/[slug]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/tracks/[slug]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/search" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/downloads" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/library" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="music/player" options={{ animation: 'slide_from_bottom', gestureEnabled: true }} />
        <Stack.Screen name="auth/callback" options={{ animation: 'none' }} />
        <Stack.Screen name="geels/create" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="geels/[id]" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="geels/sound/[id]" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </View>
  );
}
