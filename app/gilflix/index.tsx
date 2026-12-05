import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { giltubeAPI } from '@/api/giltube';
import { PressableScale } from '@/components/PressableScale';
import { CatalogRail, StreamingHero, type KindedCatalogItem } from '@/components/StreamingCatalog';
import { useI18n } from '@/i18n';
import { colors, makeStyles } from '@/theme/tokens';

export type GilflixTab = 'all' | 'movies' | 'series';
const tabs: { key: GilflixTab; label: string }[] = [
  { key: 'all', label: 'Home' },
  { key: 'movies', label: 'Movies' },
  { key: 'series', label: 'Series' },
];

// GilFlix: movies and series in one place, like the website's /gilflix.
export default function GilflixScreen() {
  const styles = useStyles();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ tab?: string; movie_id?: string; series_id?: string }>();
  const tab: GilflixTab = params.tab === 'movies' || params.tab === 'series' ? params.tab : 'all';
  const movies = useQuery({ queryKey: ['movies'], queryFn: giltubeAPI.movies });
  const series = useQuery({ queryKey: ['series'], queryFn: giltubeAPI.series });

  const genreRails = useMemo(() => {
    const byGenre = new Map<string, Map<string, KindedCatalogItem>>();
    const add = (genre: string, item: KindedCatalogItem) => {
      if (!genre) return;
      if (!byGenre.has(genre)) byGenre.set(genre, new Map());
      byGenre.get(genre)!.set(`${item.kind}:${item.id}`, item);
    };
    for (const group of movies.data?.genres || []) for (const movie of group.movies) add(group.genre, { ...movie, kind: 'movie' });
    for (const group of series.data?.genres || []) for (const show of group.series) add(group.genre, { ...show, kind: 'series' });
    return [...byGenre.entries()].map(([genre, items]) => ({ genre, items: [...items.values()] }));
  }, [movies.data, series.data]);

  // Web detail links (/gilflix?movie_id=…) open the native detail screens.
  if (params.movie_id) return <Redirect href={{ pathname: '/movies/[id]', params: { id: params.movie_id } }} />;
  if (params.series_id) return <Redirect href={{ pathname: '/series/[id]', params: { id: params.series_id } }} />;

  const loading = (tab !== 'series' && movies.isLoading) || (tab !== 'movies' && series.isLoading);
  const heroes = [
    tab !== 'series' && movies.data?.featured ? <StreamingHero key="movie" item={movies.data.featured} kind="movie" /> : null,
    tab !== 'movies' && series.data?.featured ? <StreamingHero key="series" item={series.data.featured} kind="series" /> : null,
  ].filter(Boolean);
  const refreshing = movies.isRefetching || series.isRefetching;

  return <ScrollView
    style={styles.screen}
    contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void movies.refetch(); void series.refetch(); }} tintColor={colors.accentBright} />}
  >
    <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
      <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.back}><Ionicons name="chevron-back" size={24} color={colors.white} /></PressableScale>
      <Text style={styles.brand}>GilFlix</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {tabs.map((item) => <PressableScale
          key={item.key}
          onPress={() => router.setParams({ tab: item.key === 'all' ? '' : item.key })}
          style={[styles.tab, tab === item.key && styles.tabActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === item.key }}
        >
          <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{t(item.label)}</Text>
        </PressableScale>)}
      </ScrollView>
    </View>

    {loading && <ActivityIndicator style={styles.loader} color={colors.accentBright} />}
    {heroes.length > 1
      ? <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>{heroes.map((hero, index) => <View key={index} style={{ width }}>{hero}</View>)}</ScrollView>
      : heroes[0]}
    {!loading && !heroes.length && <View style={{ height: insets.top + 80 }} />}

    {tab === 'all' && <>
      {!!movies.data?.movies.length && <CatalogRail title={t('Movies')} items={movies.data.movies} kind="movie" />}
      {!!series.data?.series.length && <CatalogRail title={t('Series')} items={series.data.series} kind="series" />}
      {genreRails.map((group) => <CatalogRail key={group.genre} title={group.genre} items={group.items} />)}
    </>}
    {tab === 'movies' && movies.data?.genres.map((group) => <CatalogRail key={group.genre} title={group.genre} items={group.movies} kind="movie" />)}
    {tab === 'series' && series.data?.genres.map((group) => <CatalogRail key={group.genre} title={group.genre} items={group.series} kind="series" />)}
  </ScrollView>;
}

const useStyles = makeStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  top: { position: 'absolute', top: 0, left: 12, right: 0, zIndex: 4, flexDirection: 'row', alignItems: 'center' },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,.58)', alignItems: 'center', justifyContent: 'center' },
  brand: { color: colors.accentBright, fontSize: 20, fontWeight: '900', letterSpacing: -0.5, marginLeft: 8, paddingHorizontal: 12, height: 42, lineHeight: 42, borderRadius: 21, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,.58)' },
  tabs: { gap: 6, paddingLeft: 12, paddingRight: 18, alignItems: 'center' },
  tab: { paddingHorizontal: 13, height: 34, borderRadius: 17, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.45)' },
  tabActive: { backgroundColor: 'rgba(255,255,255,.92)' },
  tabText: { color: 'rgba(255,255,255,.88)', fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: '#000' },
  loader: { marginTop: 150 },
}));
