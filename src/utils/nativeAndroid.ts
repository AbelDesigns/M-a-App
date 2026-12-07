import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

interface MiaWidgetsPluginInterface {
  refreshWidgets(): Promise<void>;
}

const MiaWidgets = registerPlugin<MiaWidgetsPluginInterface>('MiaWidgets');

export async function notifyNativeWidgets(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return;
  }
  try {
    await MiaWidgets.refreshWidgets();
  } catch {
    // Ignore cleanly if widget plugin is unavailable
  }
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncNativeStatusBar(darkMode: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({
      color: darkMode ? '#161119' : '#FAF7F9',
    });
    // Style.Dark = light icons for dark background; Style.Light = dark icons for light background
    await StatusBar.setStyle({
      style: darkMode ? Style.Dark : Style.Light,
    });
  } catch {
    // Ignore on platforms where StatusBar is unavailable
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if splash screen is already hidden
  }
}

/**
 * Registers the Android hardware/gesture back button.
 * If `onBack` returns true, the back press was handled inside the app.
 * If it returns false, the app exits cleanly.
 */
export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  let removed = false;
  let removeFn: (() => Promise<void>) | null = null;

  void CapApp.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      void CapApp.exitApp();
    }
  }).then((listener) => {
    if (removed) {
      void listener.remove();
    } else {
      removeFn = () => listener.remove();
    }
  });

  return () => {
    removed = true;
    if (removeFn) {
      void removeFn();
    }
  };
}

/**
 * Invokes `onResume` when returning to the app on Android or focusing the browser tab,
 * so the current date refreshes automatically if the app stayed open overnight.
 */
export function registerAppResumeHandler(onResume: () => void): () => void {
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      onResume();
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);

  let removed = false;
  let removeCapListener: (() => Promise<void>) | null = null;

  if (Capacitor.isNativePlatform()) {
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        onResume();
      }
    }).then((listener) => {
      if (removed) {
        void listener.remove();
      } else {
        removeCapListener = () => listener.remove();
      }
    });
  }

  return () => {
    removed = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    if (removeCapListener) {
      void removeCapListener();
    }
  };
}
