import { Redirect, useLocalSearchParams } from 'expo-router';

// Website path /gilflix/series[?series_id=…]: open the detail screen or the GilFlix tab.
export default function GilflixSeriesLink() {
  const { series_id: id } = useLocalSearchParams<{ series_id?: string }>();
  if (id) return <Redirect href={{ pathname: '/series/[id]', params: { id } }} />;
  return <Redirect href={{ pathname: '/gilflix', params: { tab: 'series' } }} />;
}
