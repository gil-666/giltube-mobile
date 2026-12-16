import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { giltubeAPI } from '@/api/giltube';
import { mediaOrigin } from '@/config/environment';
import type { Promotion } from '@/types/api';
import { WRAPPED_COLORS as C, WRAPPED_FONTS as F } from '@/wrapped/design';

// GilTube Wrapped promotion (scene "wrapped"), matching the web's
// WrappedPromo.vue: void black with a faint grid, a red left rule, the red
// play mark, the GILTUBE//WRAPPED wordmark and a recorder-style counter.

const GRID = 40;

/** Same-site links open in the app; anything else in the browser. */
function appPath(url: string) {
  try {
    const target = new URL(url);
    return target.origin === mediaOrigin || target.host === 'giltube.gilservers.com' ? `${target.pathname}${target.search}` : '';
  } catch {
    return '';
  }
}

const pad = (value: number) => String(value).padStart(2, '0');

export function WrappedPromoBanner({ promo, width, height }: { promo: Promotion; width: number; height: number }) {
  const [fontsLoaded, fontsError] = useFonts({
    [F.display]: require('../../assets/fonts/wrapped/Rajdhani-Bold.ttf'),
    [F.displaySemi]: require('../../assets/fonts/wrapped/Rajdhani-SemiBold.ttf'),
    [F.mono]: require('../../assets/fonts/wrapped/JetBrainsMono-Medium.ttf'),
    [F.monoBold]: require('../../assets/fonts/wrapped/JetBrainsMono-ExtraBold.ttf'),
  });
  const still = useReducedMotion();
  const [seconds, setSeconds] = useState(0);
  const blink = useSharedValue(1);
  const year = (`${promo.label} ${promo.title}`.match(/\b(20\d\d)\b/) || [])[1] || '';
  const triWidth = Math.min(height * 0.42, width * 0.26);
  const triHeight = triWidth * 1.15;

  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    blink.value = withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 0 }), withTiming(0, { duration: 500 }), withTiming(1, { duration: 0 })), -1);
    return () => clearInterval(timer);
  }, [blink, still]);
  const blinking = useAnimatedStyle(() => ({ opacity: blink.value }));

  const open = () => {
    void giltubeAPI.promotionEvent(promo.id, 'click');
    const path = appPath(promo.url);
    if (path) router.push(path as never);
    else void Linking.openURL(promo.url);
  };

  // Until the fonts load, keep the space so the home page doesn't jump.
  if (!fontsLoaded && !fontsError) return <View style={[styles.banner, { height }]} />;

  return (
    <Pressable onPress={open} accessibilityRole="link" accessibilityLabel={[promo.title, promo.cta_label].filter(Boolean).join(' · ')} style={[styles.banner, { height }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {Array.from({ length: Math.ceil(width / GRID) }, (_, index) => <View key={`v${index}`} style={[styles.gridV, { left: (index + 1) * GRID }]} />)}
        {Array.from({ length: Math.ceil(height / GRID) }, (_, index) => <View key={`h${index}`} style={[styles.gridH, { top: (index + 1) * GRID }]} />)}
        <View style={[styles.tri, { right: 20 + 12, top: 18 - 12, borderTopWidth: triHeight / 2, borderBottomWidth: triHeight / 2, borderLeftWidth: triWidth, borderLeftColor: 'rgba(244,244,246,0.12)' }]} />
        <View style={[styles.tri, { right: 20, top: 18, borderTopWidth: triHeight / 2, borderBottomWidth: triHeight / 2, borderLeftWidth: triWidth, borderLeftColor: C.red }]} />
      </View>

      <View style={styles.body}>
        <View style={styles.mark}>
          <View style={styles.logo}><Text style={styles.logoText}>G</Text></View>
          <Text style={styles.markText}>GILTUBE<Text style={{ color: C.red }}>{'//'}</Text>WRAPPED <Text style={{ opacity: 0.6 }}>{year}</Text></Text>
        </View>
        {!!promo.badge && <View style={styles.kicker}>
          <View style={styles.code}><Text style={styles.kickerText}>● REC</Text></View>
          <Text style={styles.kickerText} numberOfLines={1}>{promo.badge.toUpperCase()}</Text>
          <Animated.View style={[styles.cursor, blinking]} />
        </View>}
        <Text style={[styles.title, { maxWidth: width - triWidth - 56 }]} numberOfLines={2} adjustsFontSizeToFit>{promo.title.toUpperCase()}</Text>
        {!!promo.tagline && <Text style={[styles.tagline, { maxWidth: width - triWidth - 48 }]} numberOfLines={2}>{promo.tagline}</Text>}
      </View>

      <View style={styles.footer} pointerEvents="none">
        <View style={styles.button}>
          <Text style={styles.buttonText}>▶ {(promo.cta_label || promo.title).toUpperCase()}</Text>
        </View>
        <Text style={styles.timecode}>RUNTIME <Text style={{ color: C.red }}>{pad(Math.floor(seconds / 3600))}:{pad(Math.floor(seconds / 60) % 60)}:{pad(seconds % 60)}</Text></Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { overflow: 'hidden', borderRadius: 4, borderLeftWidth: 4, borderLeftColor: C.red, backgroundColor: C.void, shadowColor: C.red, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  gridV: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(244,244,246,0.06)' },
  gridH: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(244,244,246,0.06)' },
  tri: { position: 'absolute', width: 0, height: 0, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  body: { position: 'absolute', left: 16, top: 16, right: 16, gap: 7, alignItems: 'flex-start' },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 22, height: 22, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: C.paper, fontFamily: F.display, fontSize: 19, lineHeight: 22, marginTop: 2 },
  markText: { color: C.paper, fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.3 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
  code: { backgroundColor: C.red, paddingHorizontal: 5, paddingVertical: 1 },
  kickerText: { color: C.paper, fontFamily: F.monoBold, fontSize: 11 },
  cursor: { width: 7, height: 13, backgroundColor: C.red },
  title: { color: C.paper, fontFamily: F.display, fontSize: 32, lineHeight: 31, textShadowColor: C.red, textShadowOffset: { width: 2.5, height: 2.5 }, textShadowRadius: 1, paddingRight: 4 },
  tagline: { color: 'rgba(244,244,246,0.78)', fontFamily: F.mono, fontSize: 11, lineHeight: 16 },
  footer: { position: 'absolute', left: 16, right: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: { backgroundColor: C.red, paddingHorizontal: 14, height: 36, justifyContent: 'center', borderRightWidth: 3, borderBottomWidth: 3, borderColor: C.paper },
  buttonText: { color: C.paper, fontFamily: F.monoBold, fontSize: 12, letterSpacing: 0.6 },
  timecode: { color: 'rgba(244,244,246,0.55)', fontFamily: F.mono, fontSize: 10, letterSpacing: 1.2 },
});
