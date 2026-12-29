import { Capacitor, registerPlugin } from '@capacitor/core';

interface SystemBarsPlugin {
  setTheme(options: { isDark: boolean; statusColor: string; navColor: string }): Promise<void>;
}

const SystemBarsTheme = registerPlugin<SystemBarsPlugin>('SystemBarsTheme');

export function syncSystemBars(isDark: boolean): void {
  const statusColor = isDark ? '#221B26' : '#FFFFFF';
  const navColor = isDark ? '#28202E' : '#FFFFFF';
  if (!Capacitor.isNativePlatform()) return;
  void SystemBarsTheme.setTheme({ isDark, statusColor, navColor }).catch(() => {
    // ignore on unsupported environments
  });
}
