import { useState } from 'react';
import { Text, View } from 'react-native';

import { PressableScale } from './PressableScale';
import { VideoCard } from './VideoCard';
import { useI18n } from '@/i18n';
import { gridColumns } from '@/layout/tablet';
import { colors, makeStyles, radii } from '@/theme/tokens';
import type { Video } from '@/types/api';

const SIDE = 18;
const GAP = 16;

// A desktop-style shelf for wide screens: a grid of video cards instead of a
// sideways rail. With `rows`, it shows that many rows and a Show more toggle.
export function VideoGrid({ title, subtitle, videos, width, rows, progressByVideoID }: {
  title: string;
  subtitle?: string;
  videos: Video[];
  /** Width the grid lays out in (the screen, less any sidebar). */
  width: number;
  rows?: number;
  progressByVideoID?: Record<string, number>;
}) {
  const styles = useStyles();
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  if (!videos?.length) return null;
  const inner = width - SIDE * 2;
  const columns = gridColumns(inner, 220, GAP);
  const cardWidth = Math.floor((inner - GAP * (columns - 1)) / columns);
  const limit = rows && !expanded ? rows * columns : videos.length;
  const canExpand = !!rows && videos.length > rows * columns;
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
        {canExpand && <PressableScale accessibilityRole="button" onPress={() => setExpanded((value) => !value)} style={styles.more}><Text style={styles.moreText}>{t(expanded ? 'Show less' : 'Show more')}</Text></PressableScale>}
      </View>
      <View style={styles.grid}>
        {videos.slice(0, limit).map((video, index) => <VideoCard key={video.id} video={video} index={index % columns} width={cardWidth} progress={progressByVideoID?.[video.id]} />)}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  section: { marginTop: 34 },
  heading: { paddingHorizontal: SIDE, marginBottom: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  headingCopy: { flex: 1, minWidth: 0 },
  title: { color: colors.text, fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  more: { height: 34, paddingHorizontal: 14, borderRadius: radii.pill, justifyContent: 'center', backgroundColor: colors.surfaceStrong },
  moreText: { color: colors.text, fontSize: 12, fontWeight: '800' },
  grid: { paddingHorizontal: SIDE, flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 22 },
}));
