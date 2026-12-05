import { Redirect } from 'expo-router';

// Movies and series live in GilFlix now; keep this route for old links.
export default function SeriesIndex() {
  return <Redirect href={{ pathname: '/gilflix', params: { tab: 'series' } }} />;
}
