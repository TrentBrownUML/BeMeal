/** Returns `YYYY-MM-DD` for the given instant in the app timezone. */
export function dateInTimezone(timeZone: string, at: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD, which is exactly the key format we want.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
