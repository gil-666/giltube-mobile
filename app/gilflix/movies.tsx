import { Redirect, useLocalSearchParams } from 'expo-router';

// Website path /gilflix/movies[?movie_id=…]: open the detail screen or the GilFlix tab.
export default function GilflixMoviesLink() {
  const { movie_id: id } = useLocalSearchParams<{ movie_id?: string }>();
  if (id) return <Redirect href={{ pathname: '/movies/[id]', params: { id } }} />;
  return <Redirect href={{ pathname: '/gilflix', params: { tab: 'movies' } }} />;
}
