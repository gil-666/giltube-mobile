import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { memo, useCallback } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { PressableScale } from './PressableScale';
import { useI18n } from '@/i18n';
import { colors, makeStyles, radii, withAlpha } from '@/theme/tokens';
import type { Movie, Series } from '@/types/api';
import { resolveMediaURL } from '@/utils/media';
import { openVideo } from '@/player/navigation';

type CatalogItem = Movie | Series;

function openDetails(item: CatalogItem, kind: 'movie' | 'series', replace = false) {
  const destination = kind === 'movie' ? { pathname: '/movies/[id]' as const, params: { id: item.id } } : { pathname: '/series/[id]' as const, params: { id: item.id } };
  if (replace) router.replace(destination);
  else router.push(destination);
}

export function StreamingHero({ item, kind }: { item: CatalogItem; kind: 'movie' | 'series' }) {
  const styles = useStyles();
  const { t } = useI18n();
  const playID = kind === 'movie' ? (item as Movie).video_id : (item as Series).first_episode?.video_id;
  return <View style={styles.hero}>
    <Image source={resolveMediaURL(item.backdrop_url || item.poster_url)} style={StyleSheet.absoluteFill} contentFit="cover" />
    <LinearGradient colors={['rgba(0,0,0,.06)', withAlpha(colors.canvas, .45), colors.canvas]} locations={[0, .55, 1]} style={StyleSheet.absoluteFill} />
    <View style={styles.heroCopy}><Text style={styles.kicker}>{t('FEATURED')} {t(kind === 'movie' ? 'MOVIE' : 'SERIES')}</Text><Text numberOfLines={2} style={styles.heroTitle}>{item.title}</Text><Text numberOfLines={3} style={styles.synopsis}>{item.synopsis}</Text><View style={styles.buttons}>{!!playID && <PressableScale onPress={() => openVideo(playID)} style={styles.play}><Text style={styles.playText}>{t('▶ Play')}</Text></PressableScale>}<PressableScale onPress={() => openDetails(item, kind)} style={styles.info}><Text style={styles.infoText}>{t('Details')}</Text></PressableScale></View></View>
  </View>;
}

type CatalogKind = 'movie' | 'series';
/** A catalog entry tagged with its kind, for rails that mix movies and series. */
export type KindedCatalogItem = CatalogItem & { kind: CatalogKind };

// Rails render cards lazily: GilFlix's Home tab stacks ~20 rails and well
// over a hundred posters, and mounting them all at once made scrolling lag.
const CARD_WIDTH = 146;
const CARD_GAP = 13;
const RAIL_PADDING = 18;

/** Card-sized poster: TMDB's w342 and our own _sm file instead of w500/_md. */
export function posterThumbURL(url?: string | null) {
  const resolved = resolveMediaURL(url);
  return resolved
    .replace(/\/t\/p\/w(500|780|original)\//, '/t/p/w342/')
    .replace(/_(md|lg)(\.jpe?g)(?=([?#].*)?$)/i, '_sm$2');
}

const CatalogCard = memo(function CatalogCard({ item, kind, replace }: { item: CatalogItem; kind: CatalogKind; replace: boolean }) {
  const styles = useStyles();
  const { t } = useI18n();
  return <PressableScale onPress={() => openDetails(item, kind, replace)} style={styles.card}><Image source={posterThumbURL(item.poster_url || item.backdrop_url)} recyclingKey={`${kind}:${item.id}`} style={styles.poster} contentFit="cover" transition={120} /><Text numberOfLines={2} style={styles.cardTitle}>{item.title}</Text><Text numberOfLines={1} style={styles.cardMeta}>{kind === 'movie' ? `${(item as Movie).release_year || ''} · ${item.genre}` : `${(item as Series).seasons} ${t((item as Series).seasons === 1 ? 'season' : 'seasons')} · ${(item as Series).episode_count} ${t((item as Series).episode_count === 1 ? 'episode' : 'episodes')}`}</Text></PressableScale>;
});

type CatalogRailProps = { title: string; items: CatalogItem[]; kind: CatalogKind } | { title: string; items: KindedCatalogItem[]; kind?: undefined };

export const CatalogRail = memo(function CatalogRail({ title, items, kind }: CatalogRailProps) {
  const styles = useStyles();
  const pathname = usePathname();
  const isAlreadyInDetails = /^\/(movies|series)\/[^/]+$/.test(pathname);
  const kindOf = useCallback((item: CatalogItem): CatalogKind => kind ?? (item as KindedCatalogItem).kind, [kind]);
  const renderItem = useCallback(({ item }: { item: CatalogItem }) => <CatalogCard item={item} kind={kindOf(item)} replace={isAlreadyInDetails} />, [isAlreadyInDetails, kindOf]);
  const keyExtractor = useCallback((item: CatalogItem) => `${kindOf(item)}:${item.id}`, [kindOf]);
  if (!items.length) return null;
  return <View style={styles.railSection}>
    <Text style={styles.railTitle}>{title}</Text>
    <FlatList
      horizontal
      data={items as CatalogItem[]}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}
      ItemSeparatorComponent={RailGap}
      getItemLayout={(_, index) => ({ length: CARD_WIDTH + CARD_GAP, offset: RAIL_PADDING + (CARD_WIDTH + CARD_GAP) * index, index })}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={3}
      removeClippedSubviews
    />
  </View>;
});

function RailGap() { return <View style={{ width: CARD_GAP }} />; }

const useStyles = makeStyles(() => ({ hero: { height: 510, backgroundColor: colors.black }, heroCopy: { position: 'absolute', left: 20, right: 26, bottom: 32 }, kicker: { color: colors.accentBright, fontSize: 10, fontWeight: '900', letterSpacing: 1.6 }, heroTitle: { color: colors.text, fontSize: 34, lineHeight: 38, fontWeight: '900', letterSpacing: -1, marginTop: 9 }, synopsis: { color: withAlpha(colors.text, .9), fontSize: 13, lineHeight: 19, marginTop: 10 }, buttons: { flexDirection: 'row', gap: 10, marginTop: 18 }, play: { height: 45, paddingHorizontal: 21, borderRadius: radii.pill, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' }, playText: { color: colors.onText, fontSize: 14, fontWeight: '900' }, info: { height: 45, paddingHorizontal: 21, borderRadius: radii.pill, backgroundColor: withAlpha(colors.surfaceStrong, .86), alignItems: 'center', justifyContent: 'center' }, infoText: { color: colors.text, fontSize: 14, fontWeight: '900' }, railSection: { marginTop: 26 }, railTitle: { color: colors.text, fontSize: 21, fontWeight: '900', paddingHorizontal: 18, marginBottom: 12 }, rail: { paddingHorizontal: RAIL_PADDING }, card: { width: CARD_WIDTH }, poster: { width: 146, height: 218, borderRadius: radii.lg, backgroundColor: colors.surfaceStrong, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }, cardTitle: { color: colors.text, fontSize: 13, lineHeight: 17, fontWeight: '800', marginTop: 8 }, cardMeta: { color: colors.textMuted, fontSize: 10, marginTop: 4 } }));
