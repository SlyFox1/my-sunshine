// The only file that knows about phones. On the web these fall back quietly.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';

const native = Capacitor.isNativePlatform();

export async function load<T>(key: string): Promise<T | null> {
  try { return JSON.parse((await Preferences.get({ key })).value ?? 'null'); } catch { return null; }
}
export function save(key: string, value: unknown) {
  void Preferences.set({ key, value: JSON.stringify(value) }).catch(() => { /* private browsing */ });
}
export function buzz(strong = false) {
  if (native) void Haptics.impact({ style: strong ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {});
}
/** Android back button: `handle` returns false when the app should close. */
export function onBack(handle: () => boolean) {
  if (native) void App.addListener('backButton', () => { if (!handle()) void App.exitApp(); });
}
