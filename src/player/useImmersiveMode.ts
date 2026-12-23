import * as NavigationBar from 'expo-navigation-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

// Android drops a show/hide request made while the screen is still rotating,
// so the state is applied again once the rotation has settled.
const SETTLE_MS = [0, 450, 1200];

function apply(hidden: boolean) {
  // setVisibilityAsync always reaches the native side; the declarative
  // <NavigationBar> skips calls it thinks are already applied.
  void NavigationBar.setVisibilityAsync(hidden ? 'hidden' : 'visible').catch(() => {});
}

/** Hides the Android navigation bar (gesture pill) while `active`. */
export function useImmersiveMode(active: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const timers = SETTLE_MS.map((delay) => setTimeout(() => apply(active), delay));
    return () => {
      timers.forEach(clearTimeout);
      if (active) apply(false);
    };
  }, [active]);
}
