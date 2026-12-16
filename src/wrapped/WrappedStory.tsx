import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, Share, StyleSheet, Text, View, type DimensionValue, type TextStyle } from 'react-native';
import Animated, { FadeInLeft, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { resolveMediaURL } from '@/utils/media';

import {
  buildWrappedSlides, PERSONA_CODE, WRAPPED_COLORS, WRAPPED_FONTS, WRAPPED_SLIDE_MS, wrappedDecor, wrappedHours,
  wrappedTimecode, wrappedUnit, type WrappedSlide,
} from './design';
import type { WrappedData, WrappedMedia, WrappedPersona } from './types';

// Native rendering of the standardized Wrapped design. Sizes are in "u", the
// story unit from design.ts; the web stylesheet (WrappedStory.vue) uses the
// same multiples, so both platforms match.

const PERSONA_TEXT: Record<WrappedPersona, [string, string]> = {
  newcomer: ['The Newcomer', 'Your story is just getting started.'],
  scroller: ['The Scroller', 'Geel after Geel after Geel. Your thumb is in shape.'],
  binger: ['The Binger', '"Just one more episode" was a lie you told often.'],
  cinephile: ['The Cinephile', 'Lights down, phone away. You came for the movies.'],
  music_lover: ['The Music Lover', 'GilTube was your soundtrack this year.'],
  finisher: ['The Finisher', 'You start it, you finish it. Credits included.'],
  explorer: ['The Explorer', 'A little of everything. You went everywhere on GilTube.'],
};

const KICKERS: Record<WrappedSlide['kind'], string> = {
  intro: 'GilTube Wrapped',
  minutes: 'You watched',
  movies: 'Your top movies',
  series: 'Your top series',
  genre: 'Your genre of the year',
  channels: 'Your most-watched channels',
  month: 'Your busiest month',
  geels: 'Geels',
  music: 'Your soundtrack',
  community: 'You showed up',
  persona: 'Your viewer type',
  newcomer: 'Your story is just getting started',
  summary: 'My {year} on GilTube',
};

// Channel avatars may be stored as bare file names under /avatars/.
const avatarURL = (value: string) => resolveMediaURL(/^(https?:)?\//.test(value) ? value : `/avatars/${value}`);
const pad = (value: number) => String(value).padStart(2, '0');

function Cursor({ color, u }: { color: string, u: number }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 0 }), withTiming(0, { duration: 500 }), withTiming(1, { duration: 0 })), -1);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width: 1.8 * u, height: 3.6 * u, backgroundColor: color }, style]} />;
}

export function WrappedStory({ data, width, height, previewNote, onClose }: {
  data: WrappedData
  width: number
  height: number
  previewNote?: string
  onClose: () => void
}) {
  const { t, locale, number } = useI18n();
  const insets = useSafeAreaInsets();
  const u = wrappedUnit(width, height);
  const slides = useMemo(() => buildWrappedSlides(data), [data]);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const holding = useRef(false);
  const progressRef = useRef(0);
  const current: WrappedSlide = slides[Math.min(index, slides.length - 1)]!;
  const isLast = index >= slides.length - 1;
  const fg = WRAPPED_COLORS[current.palette.fg];
  const bg = WRAPPED_COLORS[current.palette.bg];
  const accent = WRAPPED_COLORS[current.palette.accent];
  const onRed = current.palette.bg === 'red';
  const decor = useMemo(() => wrappedDecor(current.shape, width, height), [current.shape, width, height]);

  const plural = (count: number, one: string, other: string) => t(count === 1 ? one : other, { count: number(count) });
  const monthName = (month: number) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(data.year, month - 1, 1));

  const go = useCallback((target: number) => {
    setIndex(Math.max(0, Math.min(slides.length - 1, target)));
    progressRef.current = 0;
    setProgress(0);
  }, [slides.length]);

  // Auto-advance; the last slide stays.
  useEffect(() => {
    if (paused || isLast) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last && !holding.current) {
        progressRef.current += (now - last) / WRAPPED_SLIDE_MS;
        if (progressRef.current >= 1) { go(index + 1); return; }
        setProgress(progressRef.current);
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [go, index, isLast, paused]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);

  const onTap = (x: number) => {
    if (x < width / 3) go(index - 1);
    else if (!isLast) go(index + 1);
  };

  const summaryRows = [{ label: t('Minutes watched'), value: number(data.watch.minutes) }];
  if (data.top_movies[0]) summaryRows.push({ label: t('Top movie'), value: data.top_movies[0].title });
  if (data.top_series[0]) summaryRows.push({ label: t('Top series'), value: data.top_series[0].title });
  if (data.top_genres[0]) summaryRows.push({ label: t('Top genre'), value: data.top_genres[0].title });

  const share = () => {
    const rows = summaryRows.map((row) => `${row.label}: ${row.value}`).join('\n');
    void Share.share({
      message: `GILTUBE//WRAPPED ${data.year}\n${data.user.name}\n${rows}\n${t('Viewer type')} ${PERSONA_CODE[data.persona]}: ${t(PERSONA_TEXT[data.persona][0])}\nhttps://giltube.gilservers.com/wrapped`,
    }).catch(() => undefined);
  };

  const s = useMemo(() => makeStyles(u), [u]);
  const color = (value: string): TextStyle => ({ color: value });
  const accentBlock = { backgroundColor: accent };
  const accentBlockText = color(current.palette.accent === 'paper' ? WRAPPED_COLORS.red : WRAPPED_COLORS.paper);
  // Hard offset shadow on big numbers (Android needs a radius above 0).
  const shadow: TextStyle = { textShadowColor: onRed ? WRAPPED_COLORS.void : WRAPPED_COLORS.red, textShadowOffset: { width: 0.9 * u, height: 0.9 * u }, textShadowRadius: 1 };
  const chip = [s.chip, { borderColor: fg }];
  // Staggered wipe-in from the left, like the web's w-in.
  const rise = (order: number) => FadeInLeft.delay(order * 90).duration(480);

  const listItems: WrappedMedia[] = current.kind === 'movies' ? data.top_movies : current.kind === 'series' ? data.top_series : data.top_channels;
  const rowSubtitle = (item: WrappedMedia) => {
    if (current.kind === 'series') return plural(item.count, '{count} episode', '{count} episodes');
    if (current.kind === 'channels') return plural(item.count, '{count} video', '{count} videos');
    return [item.release_year ? String(item.release_year) : '', item.finished ? t('Finished') : t('{minutes} min', { minutes: number(item.minutes) })].filter(Boolean).join(' / ');
  };

  const body = () => {
    switch (current.kind) {
      case 'intro':
        return <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(accent)]}>{t('Your {year}', { year: data.year })}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t("Hey {name}. Here's a look back at your year on GilTube.", { name: data.user.name })}</Animated.Text>
          {data.user.new_this_year && <Animated.Text entering={rise(3)} style={[s.note, color(fg)]}>{t('You joined in {month}. Welcome aboard.', { month: monthName(new Date(data.user.joined_at).getMonth() + 1) })}</Animated.Text>}
        </>;
      case 'minutes':
        return <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(fg), shadow]} adjustsFontSizeToFit numberOfLines={1}>{number(data.watch.minutes)}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.unit, color(fg)]}>{t('minutes')}</Animated.Text>
          <Animated.View entering={rise(3)} style={chip}><Text style={[s.chipText, color(fg)]}>RUNTIME {wrappedTimecode(data.watch.minutes)}</Text></Animated.View>
          <Animated.Text entering={rise(4)} style={[s.lead, color(fg)]}>{t("That's about {hours} hours across {titles} titles.", { hours: number(wrappedHours(data.watch.minutes)), titles: number(data.watch.titles_started) })}</Animated.Text>
          {data.watch.titles_finished > 0 && <Animated.Text entering={rise(5)} style={[s.lead, s.leadTight, color(fg)]}>{t('You finished {count} of them.', { count: number(data.watch.titles_finished) })}</Animated.Text>}
          {data.watch.estimated && <Animated.Text entering={rise(6)} style={[s.note, color(fg)]}>* {t('Estimated from where you left off in each video.')}</Animated.Text>}
        </>;
      case 'movies':
      case 'series':
      case 'channels':
        return <View style={s.list}>
          {listItems.map((item, rank) => {
            const channel = current.kind === 'channels';
            const hero = rank === 0 && !channel;
            return <Animated.View key={item.id} entering={FadeInLeft.delay(150 + rank * 110).duration(480)} style={s.row}>
              <Text style={[s.rank, color(accent)]}>{pad(rank + 1)}</Text>
              {item.image_url
                ? <Image source={channel ? avatarURL(item.image_url) : resolveMediaURL(item.image_url)} style={[channel ? s.thumbSquare : hero ? s.thumbHero : s.thumb, rank === 0 && { borderWidth: 0.6 * u, borderColor: accent }]} contentFit="cover" />
                : <View style={[channel ? s.thumbSquare : s.thumb, { backgroundColor: `${fg}1F` }]} />}
              <View style={s.rowText}>
                <Text style={[s.rowTitle, hero && s.rowTitleHero, color(fg)]} numberOfLines={2}>{item.title}</Text>
                <Text style={[s.rowSub, color(fg)]}>{rowSubtitle(item)}</Text>
              </View>
            </Animated.View>;
          })}
        </View>;
      case 'genre':
        return <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(accent)]} adjustsFontSizeToFit numberOfLines={2}>{data.top_genres[0]?.title}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t('{minutes} minutes of it.', { minutes: number(data.top_genres[0]?.minutes || 0) })}</Animated.Text>
          {data.top_genres.length > 1 && <Animated.Text entering={rise(3)} style={[s.note, color(fg)]}>{t('Also: {genres}', { genres: data.top_genres.slice(1).map((item) => item.title).join(' / ') })}</Animated.Text>}
        </>;
      case 'month':
        return data.active_month && <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(fg)]} adjustsFontSizeToFit numberOfLines={1}>{monthName(data.active_month.month)}</Animated.Text>
          <Animated.View entering={rise(2)} style={chip}><Text style={[s.chipText, color(fg)]}>{data.year}-{pad(data.active_month.month)}</Text></Animated.View>
          <Animated.Text entering={rise(3)} style={[s.lead, color(fg)]}>{t('You watched {count} titles.', { count: number(data.active_month.titles) })}</Animated.Text>
        </>;
      case 'geels':
        return <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(fg), shadow]} adjustsFontSizeToFit numberOfLines={1}>{number(data.geels.watched)}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.unit, color(fg)]}>{t('Geels watched')}</Animated.Text>
          {data.geels.rewatches > 0 && <Animated.View entering={rise(3)} style={chip}><Text style={[s.chipText, color(fg)]}>↻ {plural(data.geels.rewatches, '{count} replay', '{count} replays')}</Text></Animated.View>}
          {data.geels.top && <Animated.View entering={rise(4)} style={s.geel}>
            {!!data.geels.top.image_url && <Image source={resolveMediaURL(data.geels.top.image_url)} style={[s.geelThumb, { borderWidth: 0.6 * u, borderColor: accent }]} contentFit="cover" />}
            <View style={s.rowText}>
              <Text style={[s.mini, color(accent)]}>{t('On repeat')}</Text>
              <Text style={[s.rowTitle, color(fg)]} numberOfLines={2}>{data.geels.top.title}</Text>
              <Text style={[s.rowSub, color(fg)]}>{t('You watched it {count} times.', { count: data.geels.top.count })}</Text>
            </View>
          </Animated.View>}
        </>;
      case 'music':
        return data.music && <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(fg), shadow]} adjustsFontSizeToFit numberOfLines={1}>{number(data.music.minutes)}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.unit, color(fg)]}>{t('minutes of music')}</Animated.Text>
          {data.music.top_artists[0] && <Animated.View entering={rise(3)} style={{ marginTop: 5 * u }}>
            <Text style={[s.mini, color(accent)]}>{t('Top artist')}</Text>
            <Text style={[s.lead, { marginTop: 0 }, color(fg)]}>{data.music.top_artists[0].title}</Text>
          </Animated.View>}
          <View style={[s.list, s.listTight]}>
            {data.music.top_tracks.slice(0, 3).map((item, rank) => <Animated.View key={item.id} entering={FadeInLeft.delay(250 + rank * 110).duration(480)} style={s.row}>
              <Text style={[s.rank, color(accent)]}>{pad(rank + 1)}</Text>
              {!!item.image_url && <Image source={resolveMediaURL(item.image_url)} style={s.thumbSquare} contentFit="cover" />}
              <View style={s.rowText}>
                <Text style={[s.rowTitle, color(fg)]} numberOfLines={2}>{item.title}</Text>
                <Text style={[s.rowSub, color(fg)]}>{item.subtitle} / {plural(item.count, '{count} play', '{count} plays')}</Text>
              </View>
            </Animated.View>)}
          </View>
        </>;
      case 'community': {
        const stats = ([['likes', data.community.likes], ['comments', data.community.comments], ['new subscriptions', data.community.subscriptions]] as const).filter(([, value]) => value > 0);
        return <View style={s.stats}>
          {stats.map(([label, value], statIndex) => <Animated.View key={label} entering={FadeInLeft.delay(150 + statIndex * 130).duration(480)}>
            <Text style={[s.display, s.lg, color(accent)]}>{number(value)}</Text>
            <Text style={[s.unit, color(fg)]}>{t(label)}</Text>
          </Animated.View>)}
        </View>;
      }
      case 'persona':
        return <>
          <Animated.View entering={rise(1)} style={[chip, { marginTop: 0, marginBottom: 1.5 * u }]}><Text style={[s.chipText, color(fg)]}>{PERSONA_CODE[data.persona]}</Text></Animated.View>
          <Animated.Text entering={rise(2)} style={[s.display, s.xl, color(fg), shadow]} adjustsFontSizeToFit numberOfLines={3}>{t(PERSONA_TEXT[data.persona][0])}</Animated.Text>
          <Animated.Text entering={rise(3)} style={[s.lead, color(fg)]}>{t(PERSONA_TEXT[data.persona][1])}</Animated.Text>
        </>;
      case 'newcomer':
        return <>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(accent)]}>{data.year + 1}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t("We didn't catch much of your year. Watch, like and listen, and your {next} Wrapped will be packed.", { next: data.year + 1 })}</Animated.Text>
          <Animated.View entering={rise(3)} style={s.buttons}>
            <Pressable onPress={() => go(0)} style={[s.btn, accentBlock]}><Text style={[s.btnText, accentBlockText]}>{t('Watch again')}</Text></Pressable>
            <Pressable onPress={onClose} style={[s.btn, s.btnGhost, { borderColor: fg }]}><Text style={[s.btnText, color(fg)]}>{t('Back to GilTube')}</Text></Pressable>
          </Animated.View>
        </>;
      case 'summary':
        return <>
          <Animated.Text entering={rise(1)} style={[s.name, color(fg)]} numberOfLines={1} adjustsFontSizeToFit>{data.user.name}</Animated.Text>
          <View style={s.summary}>
            {summaryRows.slice(0, 4).map((row, rowIndex) => <Animated.View key={row.label} entering={FadeInLeft.delay(120 + rowIndex * 90).duration(480)}>
              <Text style={[s.dt, color(fg)]}>{row.label}</Text>
              <Text style={[s.dd, color(fg)]} numberOfLines={1}>{row.value}</Text>
            </Animated.View>)}
            <Animated.View entering={FadeInLeft.delay(120 + summaryRows.length * 90).duration(480)}>
              <Text style={[s.dt, { opacity: 1 }, color(accent)]}>{t('Viewer type')} · {PERSONA_CODE[data.persona]}</Text>
              <Text style={[s.dd, color(accent)]} numberOfLines={1}>{t(PERSONA_TEXT[data.persona][0])}</Text>
            </Animated.View>
          </View>
          <Animated.View entering={rise(7)} style={s.buttons}>
            <Pressable onPress={share} style={[s.btn, accentBlock]}><Text style={[s.btnText, accentBlockText]}>{t('Share')}</Text></Pressable>
            <Pressable onPress={() => { setPaused(false); go(0); }} style={[s.btn, s.btnGhost, { borderColor: fg }]}><Text style={[s.btnText, color(fg)]}>{t('Watch again')}</Text></Pressable>
          </Animated.View>
        </>;
      default:
        return null;
    }
  };

  const interactiveEnd = current.kind === 'summary' || current.kind === 'newcomer';
  const pieceColor = (role: 'fg' | 'accent') => (role === 'fg' ? fg : accent);

  return <View style={[s.frame, { width, height, backgroundColor: bg }]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {decor.map((piece, pieceIndex) => piece.kind === 'tri'
        ? <View key={`${index}-${pieceIndex}`} style={{
          position: 'absolute', left: piece.left, top: piece.top, width: 0, height: 0, opacity: piece.opacity,
          borderTopWidth: piece.height / 2, borderBottomWidth: piece.height / 2, borderLeftWidth: piece.width,
          borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: pieceColor(piece.color),
        }} />
        : <View key={`${index}-${pieceIndex}`} style={{
          position: 'absolute', left: piece.left, top: piece.top, width: piece.width, height: piece.height, opacity: piece.opacity,
          backgroundColor: piece.kind === 'frame' ? 'transparent' : pieceColor(piece.color),
          borderWidth: piece.kind === 'frame' ? piece.border : 0, borderColor: pieceColor(piece.color),
        }} />)}
    </View>

    {/* Tap left third: back; elsewhere: forward; hold: pause. */}
    <Pressable
      style={StyleSheet.absoluteFill}
      delayLongPress={220}
      onLongPress={() => { holding.current = true; }}
      onPressOut={() => { holding.current = false; }}
      onPress={(event) => onTap(event.nativeEvent.locationX)}
    />

    <View key={`body-${index}`} pointerEvents={interactiveEnd ? 'box-none' : 'none'} style={[s.body, { paddingTop: insets.top + 24 * u, paddingBottom: insets.bottom + 10 * u }, current.kind === 'summary' && s.bodyEnd]}>
      <Animated.View entering={rise(0)} style={s.kicker}>
        <View style={[s.code, accentBlock]}><Text style={[s.kickerText, accentBlockText]}>{current.code}</Text></View>
        <Text style={[s.kickerText, color(fg)]}>{t(KICKERS[current.kind], { year: data.year })}</Text>
        <Cursor color={accent} u={u} />
      </Animated.View>
      {body()}
    </View>

    <View style={[s.top, { paddingTop: insets.top + 3 * u }]} pointerEvents="box-none">
      <View style={s.bars}>
        {slides.map((_, barIndex) => <View key={barIndex} style={[s.bar, { backgroundColor: `${fg}38` }]}>
          <View style={[s.barFill, { backgroundColor: onRed ? fg : WRAPPED_COLORS.red, width: `${barIndex < index ? 100 : barIndex === index ? (isLast ? 100 : progress * 100) : 0}%` as DimensionValue }]} />
        </View>)}
      </View>
      <View style={s.head}>
        <View style={s.mark}>
          <View style={[s.logo, { backgroundColor: onRed ? WRAPPED_COLORS.paper : WRAPPED_COLORS.red }]}>
            <Text style={[s.logoText, color(onRed ? WRAPPED_COLORS.red : WRAPPED_COLORS.paper)]}>G</Text>
          </View>
          <Text style={[s.markText, color(fg)]}>GILTUBE<Text style={color(onRed ? accent : WRAPPED_COLORS.red)}>{'//'}</Text>WRAPPED <Text style={{ opacity: 0.6 }}>{data.year}</Text></Text>
        </View>
        <View style={s.actions}>
          <Text style={[s.counter, color(fg)]}>{current.code}/{pad(slides.length)}</Text>
          <Pressable accessibilityLabel={paused ? t('Play') : t('Pause')} hitSlop={8} onPress={() => setPaused((value) => !value)} style={s.icon}>
            <Ionicons name={paused ? 'play' : 'pause'} size={5 * u} color={fg} />
          </Pressable>
          <Pressable accessibilityLabel={t('Close')} hitSlop={8} onPress={onClose} style={s.icon}>
            <Ionicons name="close" size={7 * u} color={fg} />
          </Pressable>
        </View>
      </View>
      {!!previewNote && <View style={[s.preview, { backgroundColor: fg }]}><Text style={[s.previewText, color(bg)]}>● {previewNote}</Text></View>}
    </View>
  </View>;
}

// Mirrors the web stylesheet (WrappedStory.vue); u = the story unit.
function makeStyles(u: number) {
  const F = WRAPPED_FONTS;
  return StyleSheet.create({
    frame: { overflow: 'hidden' },
    top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 4 * u },
    bars: { flexDirection: 'row', gap: 0.6 * u },
    bar: { flex: 1, height: Math.max(3, 0.6 * u), overflow: 'hidden' },
    barFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 * u },
    mark: { flexDirection: 'row', alignItems: 'center', gap: 2 * u },
    logo: { width: 7 * u, height: 7 * u, alignItems: 'center', justifyContent: 'center' },
    logoText: { fontFamily: F.display, fontSize: 6 * u, lineHeight: 6.6 * u, marginTop: 0.6 * u },
    markText: { fontFamily: F.monoBold, fontSize: 3.2 * u, letterSpacing: 0.13 * u },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 1.2 * u },
    counter: { fontFamily: F.mono, fontSize: 3 * u, opacity: 0.7, marginRight: 1 * u },
    icon: { width: 8 * u, height: 8 * u, alignItems: 'center', justifyContent: 'center' },
    preview: { alignSelf: 'flex-start', marginTop: 2 * u, paddingVertical: 0.8 * u, paddingHorizontal: 2.4 * u },
    previewText: { fontFamily: F.monoBold, fontSize: 2.6 * u, textTransform: 'uppercase' },

    body: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 8 * u },
    bodyEnd: { justifyContent: 'flex-end' },
    kicker: { flexDirection: 'row', alignItems: 'center', gap: 2 * u, marginBottom: 4 * u },
    code: { paddingVertical: 0.5 * u, paddingHorizontal: 1.4 * u },
    kickerText: { fontFamily: F.monoBold, fontSize: 3.4 * u, textTransform: 'uppercase', flexShrink: 1 },
    mini: { fontFamily: F.monoBold, fontSize: 2.8 * u, textTransform: 'uppercase', marginBottom: 0.8 * u },
    display: { fontFamily: F.display, textTransform: 'uppercase' },
    xxl: { fontSize: 30 * u, lineHeight: 30 * u * 0.92 },
    xl: { fontSize: 19 * u, lineHeight: 19 * u * 0.92 },
    lg: { fontSize: 16 * u, lineHeight: 16 * u * 0.92 },
    unit: { fontFamily: F.monoBold, fontSize: 4.2 * u, textTransform: 'uppercase', marginTop: 1.5 * u },
    chip: { alignSelf: 'flex-start', marginTop: 3 * u, paddingVertical: 0.8 * u, paddingHorizontal: 2 * u, borderWidth: 0.4 * u },
    chipText: { fontFamily: F.mono, fontSize: 3.2 * u, letterSpacing: 0.19 * u },
    lead: { fontFamily: F.displaySemi, fontSize: 6 * u, lineHeight: 6 * u * 1.12, marginTop: 5 * u },
    leadTight: { marginTop: 1.5 * u },
    note: { fontFamily: F.mono, fontSize: 2.9 * u, lineHeight: 2.9 * u * 1.45, opacity: 0.7, marginTop: 4 * u },
    name: { fontFamily: F.display, fontSize: 9 * u, lineHeight: 9 * u, textTransform: 'uppercase', marginBottom: 4 * u },

    list: { gap: 3 * u },
    listTight: { gap: 2.4 * u, marginTop: 5 * u },
    row: { flexDirection: 'row', alignItems: 'center', gap: 3.4 * u },
    rank: { width: 7 * u, fontFamily: F.monoBold, fontSize: 4.4 * u },
    thumb: { width: 13 * u, height: 19.5 * u },
    thumbHero: { width: 19 * u, height: 28.5 * u },
    thumbSquare: { width: 14 * u, height: 14 * u },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { fontFamily: F.display, fontSize: 6 * u, lineHeight: 6 * u * 1.0 },
    rowTitleHero: { fontSize: 8 * u, lineHeight: 8 * u },
    rowSub: { fontFamily: F.mono, fontSize: 2.9 * u, opacity: 0.72, marginTop: 1 * u, textTransform: 'uppercase' },

    geel: { flexDirection: 'row', alignItems: 'center', gap: 4 * u, marginTop: 7 * u },
    geelThumb: { width: 22 * u, height: 39 * u },
    stats: { gap: 5 * u },

    summary: { gap: 3.2 * u, borderLeftWidth: 0.8 * u, borderLeftColor: WRAPPED_COLORS.red, paddingLeft: 4 * u },
    dt: { fontFamily: F.monoBold, fontSize: 2.8 * u, textTransform: 'uppercase', opacity: 0.6 },
    dd: { fontFamily: F.display, fontSize: 8.4 * u, lineHeight: 8.4 * u * 1.05, textTransform: 'uppercase' },

    buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 * u, marginTop: 7 * u },
    btn: { paddingVertical: 2.8 * u, paddingHorizontal: 5 * u, borderWidth: 0.5 * u, borderColor: 'transparent' },
    btnGhost: { backgroundColor: 'transparent' },
    btnText: { fontFamily: F.monoBold, fontSize: 3.4 * u, textTransform: 'uppercase' },
  });
}
