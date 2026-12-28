import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

const subscribe = (onChange: () => void) => {
  const subscription = Appearance.addChangeListener(onChange);
  return () => subscription.remove();
};
const getSnapshot = () => Appearance.getColorScheme();
const getServerSnapshot = (): ReturnType<typeof Appearance.getColorScheme> => 'light';

/**
 * Static HTML and its hydration start in light mode. React then reads and
 * subscribes to the browser appearance without a synchronous effect update.
 */
export function useColorScheme() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
