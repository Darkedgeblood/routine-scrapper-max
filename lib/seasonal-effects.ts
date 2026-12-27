/** Local-calendar window for the winter snowfall decoration (inclusive). */
export const SNOWFALL_START_DATE = '2026-12-28'
export const SNOWFALL_END_DATE = '2027-02-28'

export function isSnowfallActiveOn(dateKey: string | null | undefined): boolean {
  return !!dateKey && /^\d{4}-\d{2}-\d{2}$/.test(dateKey) &&
    dateKey >= SNOWFALL_START_DATE && dateKey <= SNOWFALL_END_DATE
}
