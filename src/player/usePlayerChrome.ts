import { useCallback, useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const AUTO_HIDE_MS = 2_720;
// A second tap within this window is a double-tap seek, which shows the
// controls itself, so a tap that would hide them waits this long first.
const DOUBLE_TAP_WINDOW_MS = 280;
const TAP_MAX_MS = 350;
const TAP_SLOP = 12;

/**
 * Player controls overlay: a tap on the video shows the controls, the next tap
 * hides them, and once shown they still fade out on their own after a while.
 * `pinned` keeps them up (casting, live stream offline) and ignores taps.
 */
export function usePlayerChrome(pinned = false) {
  const [chromeInteractive, setChromeInteractive] = useState(true);
  const chromeOpacity = useSharedValue(1);
  const shownRef = useRef(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const pinnedRef = useRef(pinned);

  const clearTimers = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (tapHideTimer.current) clearTimeout(tapHideTimer.current);
    hideTimer.current = null;
    tapHideTimer.current = null;
  }, []);

  const hidePlayerChrome = useCallback((duration = 420) => {
    clearTimers();
    if (pinnedRef.current) return;
    shownRef.current = false;
    chromeOpacity.value = withTiming(0, { duration }, (finished) => { if (finished) runOnJS(setChromeInteractive)(false); });
  }, [chromeOpacity, clearTimers]);

  const revealPlayerChrome = useCallback(() => {
    clearTimers();
    shownRef.current = true;
    setChromeInteractive(true);
    chromeOpacity.value = withTiming(1, { duration: 120 });
    if (!pinnedRef.current) hideTimer.current = setTimeout(() => hidePlayerChrome(), AUTO_HIDE_MS);
  }, [chromeOpacity, clearTimers, hidePlayerChrome]);

  useEffect(() => {
    pinnedRef.current = pinned;
    const timer = setTimeout(revealPlayerChrome, 0);
    return () => clearTimeout(timer);
  }, [pinned, revealPlayerChrome]);

  useEffect(() => () => { clearTimers(); cancelAnimation(chromeOpacity); }, [chromeOpacity, clearTimers]);

  const onPlayerTap = useCallback(() => {
    if (!shownRef.current) { revealPlayerChrome(); return; }
    if (pinnedRef.current) return;
    if (tapHideTimer.current) clearTimeout(tapHideTimer.current);
    tapHideTimer.current = setTimeout(() => hidePlayerChrome(220), DOUBLE_TAP_WINDOW_MS);
  }, [hidePlayerChrome, revealPlayerChrome]);

  /** Spread on the video surface: only a quick, still touch counts as a tap. */
  const tapHandlers = {
    onTouchStart: (event: GestureResponderEvent) => { touchRef.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, at: Date.now() }; },
    onTouchEnd: (event: GestureResponderEvent) => {
      const start = touchRef.current;
      touchRef.current = null;
      if (!start || Date.now() - start.at > TAP_MAX_MS) return;
      if (Math.abs(event.nativeEvent.pageX - start.x) > TAP_SLOP || Math.abs(event.nativeEvent.pageY - start.y) > TAP_SLOP) return;
      onPlayerTap();
    },
    onTouchCancel: () => { touchRef.current = null; },
  };

  const chromeMotion = useAnimatedStyle(() => ({ opacity: chromeOpacity.value }));
  return { chromeInteractive, chromeMotion, revealPlayerChrome, hidePlayerChrome, tapHandlers };
}
