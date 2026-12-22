import * as ScreenOrientation from 'expo-screen-orientation';
import { Dimensions, useWindowDimensions } from 'react-native';

// Tablets: the screen's shorter side is at least 600dp (Android's sw600dp).
// Phones stay locked to portrait outside fullscreen video; tablets turn freely,
// and their watch screens toggle fullscreen with the button instead of by
// rotating.
const screen = Dimensions.get('screen');
export const IS_TABLET = Math.min(screen.width, screen.height) >= 600;

/** Returns to the app's resting orientation: portrait on phones, free on tablets. */
export function lockAppOrientation() {
  return IS_TABLET
    ? ScreenOrientation.unlockAsync()
    : ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
}

/**
 * The tab screens' navigation on wide windows: a left sidebar instead of the
 * bottom tab bar. `rail` is icons with small labels (tablet portrait), `full`
 * is the web-style sidebar with a wordmark and labels (tablet landscape).
 */
export type SidebarMode = 'none' | 'rail' | 'full';

export const SIDEBAR_WIDTH: Record<SidebarMode, number> = { none: 0, rail: 84, full: 232 };

export function sidebarModeFor(width: number): SidebarMode {
  if (width >= 1000) return 'full';
  if (width >= 700) return 'rail';
  return 'none';
}

export function useSidebarMode() {
  const { width } = useWindowDimensions();
  const mode = sidebarModeFor(width);
  return { mode, width: SIDEBAR_WIDTH[mode], wide: mode !== 'none' };
}

/** Columns for a video grid: cards at least `minCard` dp wide, 2 to 5 across. */
export function gridColumns(contentWidth: number, minCard = 250, gap = 16) {
  return Math.max(2, Math.min(5, Math.floor((contentWidth + gap) / (minCard + gap))));
}
