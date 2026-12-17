/**
 * Pure helpers for reminder tunes. Kept free of Capacitor imports so they can
 * be unit tested in Node and shared by the scheduler and settings UI.
 */
export type SystemToneType = 'notification' | 'alarm' | 'ringtone'

export type SystemTone = {
  uri: string
  title: string
  type: SystemToneType
}

export type ToneGroup = {
  type: SystemToneType
  label: string
  tones: SystemTone[]
}

export const DEFAULT_TUNE_LABEL = 'System default'
export const TUNE_STORAGE_KEY = 'routine-notification-tune'
export const TUNE_TITLE_STORAGE_KEY = 'routine-notification-tune-title'
export const ALERT_CHANNEL_PREFIX = 'routine-alerts'
export const DEFAULT_ALERT_CHANNEL_ID = 'routine-alerts-v2'

const TONE_GROUP_LABELS: Record<SystemToneType, string> = {
  notification: 'Notification sounds',
  alarm: 'Alarm sounds',
  ringtone: 'Ringtones',
}
const TONE_TYPE_ORDER: SystemToneType[] = ['notification', 'alarm', 'ringtone']

/** Normalise a stored/chosen tune value. Empty or "default" means system default. */
export function normalizeTuneUri(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim()
  if (!trimmed || trimmed.toLowerCase() === 'default' || trimmed.toLowerCase() === 'system') return null
  return trimmed
}

/** Stable FNV-1a hash so channel ids survive reloads for the same tone URI. */
export function hashTuneUri(uri: string): string {
  let hash = 2166136261
  for (let index = 0; index < uri.length; index++) {
    hash = Math.imul(hash ^ uri.charCodeAt(index), 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/**
 * Android notification channels keep their sound forever once created, so each
 * chosen tone gets its own channel. The system default uses a versioned id that
 * replaces the older pre-tune channel on existing installs.
 */
export function alertChannelId(tuneUri: string | null | undefined): string {
  const normalized = normalizeTuneUri(tuneUri)
  return normalized ? `${ALERT_CHANNEL_PREFIX}-tune-${hashTuneUri(normalized)}` : DEFAULT_ALERT_CHANNEL_ID
}

export function isManagedAlertChannel(channelId: string): boolean {
  return channelId === ALERT_CHANNEL_PREFIX || channelId.startsWith(`${ALERT_CHANNEL_PREFIX}-`)
}

/** De-duplicate device tones, keep a stable type order, and sort each group by name. */
export function groupSystemTones(tones: readonly SystemTone[]): ToneGroup[] {
  const seen = new Set<string>()
  const grouped: Record<SystemToneType, SystemTone[]> = { notification: [], alarm: [], ringtone: [] }
  for (const tone of tones) {
    if (!tone || typeof tone.uri !== 'string' || typeof tone.title !== 'string') continue
    const uri = tone.uri.trim()
    const title = tone.title.trim()
    if (!uri || !title || seen.has(uri)) continue
    const type: SystemToneType = TONE_TYPE_ORDER.includes(tone.type) ? tone.type : 'notification'
    seen.add(uri)
    grouped[type].push({ uri, title, type })
  }
  return TONE_TYPE_ORDER
    .map((type) => ({
      type,
      label: TONE_GROUP_LABELS[type],
      tones: grouped[type].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })),
    }))
    .filter((group) => group.tones.length > 0)
}

export function toneTitleForUri(uri: string | null | undefined, tones: readonly SystemTone[], fallback = 'Custom tone'): string {
  const normalized = normalizeTuneUri(uri)
  if (!normalized) return DEFAULT_TUNE_LABEL
  return tones.find((tone) => tone.uri === normalized)?.title ?? fallback
}
