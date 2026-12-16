import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, Share, StyleSheet, Text, View, type DimensionValue, type TextStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { resolveMediaURL } from '@/utils/media';

import {
  buildWrappedSlides, PERSONA_ACCENT, WRAPPED_COLORS, WRAPPED_SHAPES, WRAPPED_SLIDE_MS, wrappedHours,
  type WrappedColor, type WrappedSlide,
} from './design';
import type { WrappedData, WrappedMedia, WrappedPersona } from './types';

// Native rendering of the standardized Wrapped design. Sizes are in "u",
// one percent of the slide width (the web's cqw), so both platforms match.

const PERSONA_TEXT: Record<WrappedPersona, [string, string]> = {
  newcomer: ['The Newcomer', 'Your story is just getting started.'],
  scroller: ['The Scroller', 'Geel after Geel after Geel. Your thumb is in shape.'],
  binger: ['The Binger', '"Just one more episode" was a lie you told often.'],
  cinephile: ['The Cinephile', 'Lights down, phone away. You came for the movies.'],
  music_lover: ['The Music Lover', 'GilTube was your soundtrack this year.'],
  finisher: ['The Finisher', 'You start it, you finish it. Credits included.'],
  explorer: ['The Explorer', 'A little of everything. You went everywhere on GilTube.'],
};

// Channel avatars may be stored as bare file names under /avatars/.
const avatarURL = (value: string) => resolveMediaURL(/^(https?:)?\//.test(value) ? value : `/avatars/${value}`);

export function WrappedStory({ data, width, height, previewNote, onClose }: {
  data: WrappedData
  width: number
  height: number
  previewNote?: string
  onClose: () => void
}) {
  const { t, locale, number } = useI18n();
  const insets = useSafeAreaInsets();
  const u = width / 100;
  const slides = useMemo(() => buildWrappedSlides(data), [data]);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const holding = useRef(false);
  const progressRef = useRef(0);
  const current: WrappedSlide = slides[Math.min(index, slides.length - 1)]!;
  const isLast = index >= slides.length - 1;
  const personaColor: WrappedColor = PERSONA_ACCENT[data.persona] || 'lemon';
  const fg = WRAPPED_COLORS[current.palette.fg];
  const bg = WRAPPED_COLORS[current.palette.bg];
  const accent = WRAPPED_COLORS[current.palette.accent];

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

  const share = () => {
    const rows = summaryRows.map((row) => `${row.label}: ${row.value}`).join('\n');
    void Share.share({
      message: `${t('My {year} on GilTube', { year: data.year })}\n${rows}\n${t('Viewer type')}: ${t(PERSONA_TEXT[data.persona][0])}\nhttps://giltube.gilservers.com/wrapped`,
    }).catch(() => undefined);
  };

  const summaryRows = [{ label: t('Minutes watched'), value: number(data.watch.minutes) }];
  if (data.top_movies[0]) summaryRows.push({ label: t('Top movie'), value: data.top_movies[0].title });
  if (data.top_series[0]) summaryRows.push({ label: t('Top series'), value: data.top_series[0].title });
  if (data.top_genres[0]) summaryRows.push({ label: t('Top genre'), value: data.top_genres[0].title });

  const s = useMemo(() => makeStyles(u), [u]);
  const color = (value: string): TextStyle => ({ color: value });
  // Staggered entrance, like the web's w-in delays.
  const rise = (order: number) => FadeInDown.delay(order * 90).duration(520);

  const listItems: WrappedMedia[] = current.kind === 'movies' ? data.top_movies : current.kind === 'series' ? data.top_series : data.top_channels;
  const rowSubtitle = (item: WrappedMedia) => {
    if (current.kind === 'series') return plural(item.count, '{count} episode', '{count} episodes');
    if (current.kind === 'channels') return plural(item.count, '{count} video', '{count} videos');
    return [item.release_year ? String(item.release_year) : '', item.finished ? t('Finished') : t('{minutes} min', { minutes: number(item.minutes) })].filter(Boolean).join(' · ');
  };

  const body = () => {
    switch (current.kind) {
      case 'intro':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('GilTube Wrapped')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(accent)]}>{t('Your {year}', { year: data.year })}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t("Hey {name}. Here's a look back at your year on GilTube.", { name: data.user.name })}</Animated.Text>
          {data.user.new_this_year && <Animated.Text entering={rise(3)} style={[s.note, color(fg)]}>{t('You joined in {month}. Welcome aboard.', { month: monthName(new Date(data.user.joined_at).getMonth() + 1) })}</Animated.Text>}
        </>;
      case 'minutes':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('You watched')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(fg)]} adjustsFontSizeToFit numberOfLines={1}>{number(data.watch.minutes)}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.unit, color(fg)]}>{t('minutes')}</Animated.Text>
          <Animated.Text entering={rise(3)} style={[s.lead, color(fg)]}>{t("That's about {hours} hours across {titles} titles.", { hours: number(wrappedHours(data.watch.minutes)), titles: number(data.watch.titles_started) })}</Animated.Text>
          {data.watch.titles_finished > 0 && <Animated.Text entering={rise(4)} style={[s.lead, s.leadTight, color(fg)]}>{t('You finished {count} of them.', { count: number(data.watch.titles_finished) })}</Animated.Text>}
          {data.watch.estimated && <Animated.Text entering={rise(5)} style={[s.note, color(fg)]}>{t('Estimated from where you left off in each video.')}</Animated.Text>}
        </>;
      case 'movies':
      case 'series':
      case 'channels':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t(current.kind === 'movies' ? 'Your top movies' : current.kind === 'series' ? 'Your top series' : 'Your most-watched channels')}</Animated.Text>
          <View style={s.list}>
            {listItems.map((item, rank) => {
              const channel = current.kind === 'channels';
              const hero = rank === 0 && !channel;
              return <Animated.View key={item.id} entering={FadeInDown.delay(150 + rank * 110).duration(520)} style={s.row}>
                <Text style={[s.rank, color(accent)]}>{rank + 1}</Text>
                {item.image_url
                  ? <Image source={channel ? avatarURL(item.image_url) : resolveMediaURL(item.image_url)} style={channel ? s.thumbRound : hero ? s.thumbHero : s.thumb} contentFit="cover" />
                  : <View style={[channel ? s.thumbRound : s.thumb, { backgroundColor: `${fg}26` }]} />}
                <View style={s.rowText}>
                  <Text style={[s.rowTitle, hero && s.rowTitleHero, color(fg)]} numberOfLines={2}>{item.title}</Text>
                  <Text style={[s.rowSub, color(fg)]}>{rowSubtitle(item)}</Text>
                </View>
              </Animated.View>;
            })}
          </View>
        </>;
      case 'genre':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('Your genre of the year')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(fg)]} adjustsFontSizeToFit numberOfLines={2}>{data.top_genres[0]?.title}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t('{minutes} minutes of it.', { minutes: number(data.top_genres[0]?.minutes || 0) })}</Animated.Text>
          {data.top_genres.length > 1 && <Animated.Text entering={rise(3)} style={[s.note, color(fg)]}>{t('Also: {genres}', { genres: data.top_genres.slice(1).map((item) => item.title).join(' · ') })}</Animated.Text>}
        </>;
      case 'month':
        return data.active_month && <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('Your busiest month')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(fg)]} adjustsFontSizeToFit numberOfLines={1}>{capitalize(monthName(data.active_month.month))}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t('You watched {count} titles.', { count: number(data.active_month.titles) })}</Animated.Text>
        </>;
      case 'geels':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('Geels')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(fg)]} adjustsFontSizeToFit numberOfLines={1}>{number(data.geels.watched)}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.unit, color(fg)]}>{t('Geels watched')}</Animated.Text>
          {data.geels.rewatches > 0 && <Animated.Text entering={rise(3)} style={[s.lead, color(fg)]}>{plural(data.geels.rewatches, '{count} replay', '{count} replays')}</Animated.Text>}
          {data.geels.top && <Animated.View entering={rise(4)} style={s.geel}>
            {!!data.geels.top.image_url && <Image source={resolveMediaURL(data.geels.top.image_url)} style={s.geelThumb} contentFit="cover" />}
            <View style={s.rowText}>
              <Text style={[s.kicker, s.kickerSmall, color(fg)]}>{t('On repeat')}</Text>
              <Text style={[s.rowTitle, color(fg)]} numberOfLines={2}>{data.geels.top.title}</Text>
              <Text style={[s.rowSub, color(fg)]}>{t('You watched it {count} times.', { count: data.geels.top.count })}</Text>
            </View>
          </Animated.View>}
        </>;
      case 'music':
        return data.music && <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('Your soundtrack')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xxl, color(fg)]} adjustsFontSizeToFit numberOfLines={1}>{number(data.music.minutes)}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.unit, color(fg)]}>{t('minutes of music')}</Animated.Text>
          {data.music.top_artists[0] && <Animated.Text entering={rise(3)} style={[s.lead, color(fg)]}><Text style={{ fontWeight: '800' }}>{t('Top artist')}:</Text> {data.music.top_artists[0].title}</Animated.Text>}
          <View style={[s.list, s.listTight]}>
            {data.music.top_tracks.slice(0, 3).map((item, rank) => <Animated.View key={item.id} entering={FadeInDown.delay(250 + rank * 110).duration(520)} style={s.row}>
              <Text style={[s.rank, color(accent)]}>{rank + 1}</Text>
              {!!item.image_url && <Image source={resolveMediaURL(item.image_url)} style={s.thumbSquare} contentFit="cover" />}
              <View style={s.rowText}>
                <Text style={[s.rowTitle, color(fg)]} numberOfLines={2}>{item.title}</Text>
                <Text style={[s.rowSub, color(fg)]}>{item.subtitle} · {plural(item.count, '{count} play', '{count} plays')}</Text>
              </View>
            </Animated.View>)}
          </View>
        </>;
      case 'community': {
        const stats = ([['likes', data.community.likes], ['comments', data.community.comments], ['new subscriptions', data.community.subscriptions]] as const).filter(([, value]) => value > 0);
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('You showed up')}</Animated.Text>
          <View style={s.stats}>
            {stats.map(([label, value], statIndex) => <Animated.View key={label} entering={FadeInDown.delay(150 + statIndex * 130).duration(520)}>
              <Text style={[s.display, s.lg, color(accent)]}>{number(value)}</Text>
              <Text style={[s.unit, color(fg)]}>{t(label)}</Text>
            </Animated.View>)}
          </View>
        </>;
      }
      case 'persona':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('Your viewer type')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(WRAPPED_COLORS[personaColor])]} adjustsFontSizeToFit numberOfLines={3}>{t(PERSONA_TEXT[data.persona][0])}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t(PERSONA_TEXT[data.persona][1])}</Animated.Text>
        </>;
      case 'newcomer':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(fg)]}>{t('Your story is just getting started')}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.display, s.xl, color(fg)]}>{data.year + 1}</Animated.Text>
          <Animated.Text entering={rise(2)} style={[s.lead, color(fg)]}>{t("We didn't catch much of your year. Watch, like and listen, and your {next} Wrapped will be packed.", { next: data.year + 1 })}</Animated.Text>
          <Animated.View entering={rise(3)} style={s.buttons}>
            <Pressable onPress={() => go(0)} style={[s.btn, { backgroundColor: fg }]}><Text style={[s.btnText, color(bg)]}>{t('Watch again')}</Text></Pressable>
            <Pressable onPress={onClose} style={[s.btn, s.btnGhost, { borderColor: fg }]}><Text style={[s.btnText, color(fg)]}>{t('Back to GilTube')}</Text></Pressable>
          </Animated.View>
        </>;
      case 'summary':
        return <>
          <Animated.Text entering={rise(0)} style={[s.kicker, color(accent)]}>{t('My {year} on GilTube', { year: data.year })}</Animated.Text>
          <Animated.Text entering={rise(1)} style={[s.name, color(fg)]} numberOfLines={1}>{data.user.name}</Animated.Text>
          <View style={s.summary}>
            {summaryRows.map((row, rowIndex) => <Animated.View key={row.label} entering={FadeInDown.delay(120 + rowIndex * 90).duration(520)}>
              <Text style={[s.dt, color(fg)]}>{row.label}</Text>
              <Text style={[s.dd, color(fg)]} numberOfLines={1}>{row.value}</Text>
            </Animated.View>)}
            <Animated.View entering={FadeInDown.delay(120 + summaryRows.length * 90).duration(520)}>
              <Text style={[s.dt, { opacity: 1 }, color(WRAPPED_COLORS[personaColor])]}>{t('Viewer type')}</Text>
              <Text style={[s.dd, color(WRAPPED_COLORS[personaColor])]} numberOfLines={1}>{t(PERSONA_TEXT[data.persona][0])}</Text>
            </Animated.View>
          </View>
          <Animated.View entering={rise(7)} style={s.buttons}>
            <Pressable onPress={share} style={[s.btn, { backgroundColor: fg }]}><Text style={[s.btnText, color(bg)]}>{t('Share')}</Text></Pressable>
            <Pressable onPress={() => { setPaused(false); go(0); }} style={[s.btn, s.btnGhost, { borderColor: fg }]}><Text style={[s.btnText, color(fg)]}>{t('Watch again')}</Text></Pressable>
          </Animated.View>
        </>;
      default:
        return null;
    }
  };

  const decorColor = WRAPPED_COLORS[current.kind === 'persona' ? personaColor : current.palette.accent];
  const interactiveEnd = current.kind === 'summary' || current.kind === 'newcomer';

  return <View style={[s.frame, { width, height, backgroundColor: bg }]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {WRAPPED_SHAPES[current.shape].map((piece, pieceIndex) => <View key={`${index}-${pieceIndex}`} style={{
        position: 'absolute',
        left: piece.x != null ? piece.x * u : undefined,
        right: piece.r != null ? piece.r * u : undefined,
        top: piece.y != null ? ((piece.y / 100) * height) : undefined,
        bottom: piece.b != null ? ((piece.b / 100) * height) : undefined,
        width: piece.w * u,
        height: (piece.h ?? piece.w) * u,
        borderRadius: piece.round ? (piece.w * u) / 2 : (piece.corner ?? 0) * u,
        backgroundColor: piece.ring ? 'transparent' : decorColor,
        borderWidth: piece.ring ? piece.ring * u : 0,
        borderColor: decorColor,
        opacity: piece.opacity ?? 1,
        transform: piece.rotate ? [{ rotate: `${piece.rotate}deg` }] : undefined,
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
      {body()}
    </View>

    <View style={[s.top, { paddingTop: insets.top + 3 * u }]} pointerEvents="box-none">
      <View style={s.bars}>
        {slides.map((_, barIndex) => <View key={barIndex} style={[s.bar, { backgroundColor: `${fg}47` }]}>
          <View style={[s.barFill, { backgroundColor: fg, width: `${barIndex < index ? 100 : barIndex === index ? (isLast ? 100 : progress * 100) : 0}%` as DimensionValue }]} />
        </View>)}
      </View>
      <View style={s.head}>
        <Text style={[s.mark, color(fg)]}>GilTube <Text style={{ fontWeight: '900' }}>{t('Wrapped')}</Text> {data.year}</Text>
        <View style={s.actions}>
          <Pressable accessibilityLabel={paused ? t('Play') : t('Pause')} hitSlop={8} onPress={() => setPaused((value) => !value)} style={s.icon}>
            <Ionicons name={paused ? 'play' : 'pause'} size={5.6 * u} color={fg} />
          </Pressable>
          <Pressable accessibilityLabel={t('Close')} hitSlop={8} onPress={onClose} style={s.icon}>
            <Ionicons name="close" size={7 * u} color={fg} />
          </Pressable>
        </View>
      </View>
      {!!previewNote && <View style={[s.preview, { backgroundColor: fg }]}><Text style={[s.previewText, color(bg)]}>{previewNote}</Text></View>}
    </View>
  </View>;
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

// Mirrors the web stylesheet (WrappedStory.vue); u = 1% of slide width.
function makeStyles(u: number) {
  return StyleSheet.create({
    frame: { overflow: 'hidden' },
    top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 4 * u },
    bars: { flexDirection: 'row', gap: 1 * u },
    bar: { flex: 1, height: Math.max(3, 0.7 * u), borderRadius: 99, overflow: 'hidden' },
    barFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99 },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 * u },
    mark: { fontSize: 4.2 * u, fontWeight: '600', letterSpacing: -0.04 * u },
    actions: { flexDirection: 'row', gap: 1.5 * u },
    icon: { width: 9 * u, height: 9 * u, alignItems: 'center', justifyContent: 'center' },
    preview: { alignSelf: 'flex-start', marginTop: 2 * u, paddingVertical: 0.8 * u, paddingHorizontal: 2.4 * u, borderRadius: 99 },
    previewText: { fontSize: 3 * u, fontWeight: '800' },

    body: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 8 * u },
    bodyEnd: { justifyContent: 'flex-end' },
    kicker: { fontSize: 4.4 * u, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.26 * u, marginBottom: 3 * u },
    kickerSmall: { fontSize: 3 * u, marginBottom: 0.6 * u },
    display: { fontWeight: '900', letterSpacing: -0.035 * 17 * u },
    xxl: { fontSize: 27 * u, lineHeight: 27 * u * 1.02 },
    xl: { fontSize: 17 * u, lineHeight: 17 * u * 1.0 },
    lg: { fontSize: 14 * u, lineHeight: 14 * u * 1.02 },
    unit: { fontSize: 6 * u, fontWeight: '800', marginTop: 1 * u },
    lead: { fontSize: 5.2 * u, fontWeight: '600', lineHeight: 5.2 * u * 1.25, marginTop: 5 * u },
    leadTight: { marginTop: 2 * u },
    note: { fontSize: 3.4 * u, fontWeight: '500', opacity: 0.75, marginTop: 4 * u, lineHeight: 3.4 * u * 1.35 },
    name: { fontSize: 7 * u, fontWeight: '800', marginBottom: 4 * u },

    list: { gap: 3.2 * u, marginTop: 2 * u },
    listTight: { gap: 2.4 * u, marginTop: 5 * u },
    row: { flexDirection: 'row', alignItems: 'center', gap: 3.4 * u },
    rank: { width: 6 * u, fontSize: 7 * u, fontWeight: '900', textAlign: 'center' },
    thumb: { width: 13 * u, height: 19.5 * u, borderRadius: 1.6 * u },
    thumbHero: { width: 19 * u, height: 28.5 * u, borderRadius: 1.6 * u },
    thumbRound: { width: 15 * u, height: 15 * u, borderRadius: 7.5 * u },
    thumbSquare: { width: 13 * u, height: 13 * u, borderRadius: 1.6 * u },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { fontSize: 5 * u, fontWeight: '800', lineHeight: 5 * u * 1.1 },
    rowTitleHero: { fontSize: 6.4 * u, lineHeight: 6.4 * u * 1.1 },
    rowSub: { fontSize: 3.6 * u, fontWeight: '600', opacity: 0.75, marginTop: 0.8 * u },

    geel: { flexDirection: 'row', alignItems: 'center', gap: 4 * u, marginTop: 7 * u },
    geelThumb: { width: 22 * u, height: 39 * u, borderRadius: 2.4 * u },
    stats: { gap: 5 * u, marginTop: 2 * u },

    summary: { gap: 3.6 * u },
    dt: { fontSize: 3.4 * u, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.2 * u, opacity: 0.7 },
    dd: { fontSize: 7.4 * u, fontWeight: '900', lineHeight: 7.4 * u * 1.08, letterSpacing: -0.15 * u },

    buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 * u, marginTop: 7 * u },
    btn: { paddingVertical: 3.2 * u, paddingHorizontal: 6 * u, borderRadius: 99, borderWidth: 0.6 * u, borderColor: 'transparent' },
    btnGhost: { backgroundColor: 'transparent' },
    btnText: { fontSize: 4.2 * u, fontWeight: '800' },
  });
}
