import { Capacitor } from '@capacitor/core'
import { NotificationTune } from '@/lib/native-notification-tune'
import { appBackgroundHex } from '@/lib/system-bars-theme'

/**
 * Keep the Android navigation strip aligned with the in-app theme without
 * touching the system-colored status strip. Older APK builds without the
 * native method silently keep their default strip.
 */
export async function syncNativeBarsTheme(dark: boolean): Promise<void> {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('NotificationTune')) return
  const background = appBackgroundHex(dark)
  // WebView 140+ draws edge-to-edge behind the system bars; these markers paint
  // the same two strip colors in the page's safe areas on those devices.
  const root = document.documentElement
  root.classList.add('native-android-bars')
  root.style.setProperty('--native-bottom-strip-color', background)
  try {
    await NotificationTune.setBarsTheme({ background })
  } catch {
    // Older builds or a webview reload mid-change: the next theme change retries.
  }
}
