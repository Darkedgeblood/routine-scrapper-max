import { registerPlugin } from '@capacitor/core'
import type { SystemTone } from '@/lib/notification-tunes'

export type NotificationTunePlugin = {
  getTones(): Promise<{ tones: SystemTone[]; defaultUri?: string }>
  ensureChannel(options: { id: string; name: string; description?: string; uri: string | null }): Promise<{ id: string; created: boolean }>
  previewTone(options: { uri: string | null }): Promise<void>
  stopPreview(): Promise<void>
  postTestNotification(options: { channelId: string; uri: string | null; title: string; body: string }): Promise<void>
  setBarsTheme(options: { background: string }): Promise<void>
}

/** Shared registration so web and native call the same Capacitor plugin proxy. */
export const NotificationTune = registerPlugin<NotificationTunePlugin>('NotificationTune')
