/**
 * App background colors shared by the web scene and the native Android shell.
 * Keep these in sync with `.ios-scene` in app/globals.css.
 */
export const APP_BACKGROUND_DARK = '#000000'
export const APP_BACKGROUND_LIGHT = '#F2F2F7'

/** Solid app background for the current dark/light state. */
export function appBackgroundHex(dark: boolean): string {
  return dark ? APP_BACKGROUND_DARK : APP_BACKGROUND_LIGHT
}
