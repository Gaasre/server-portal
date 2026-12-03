/** Dates and times as connected tiles say them, in the browser's own time zone. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const clockFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const weekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const weekdayLongFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** Midnight at the start of the day `at` falls in. */
export function dayStart(at: number) {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** How many days after today `at` falls: 0 for today, 1 for tomorrow, -1 for yesterday. */
export function dayOf(at: number, now: number) {
  const a = new Date(dayStart(at));
  const b = new Date(dayStart(now));
  // Counted on the calendar, so a day that is 23 or 25 hours long still counts as one.
  return Math.round(
    (Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
      Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) /
      (24 * HOUR),
  );
}

/** "Today", "Tomorrow", then "Sat". */
export function dayName(at: number, now: number) {
  const d = dayOf(at, now);
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : weekdayFmt.format(at);
}

/** "Today", "Tomorrow", then "Saturday": a heading over a day's rows. */
export function dayHead(at: number, now: number) {
  const d = dayOf(at, now);
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : weekdayLongFmt.format(at);
}

/** "Thu", whatever day it is. */
export const weekday = (at: number) => weekdayFmt.format(at);

/** "Today", "Fri", "Sat": short enough for a gutter or a second line. */
export const dayShort = (at: number, now: number) => (dayOf(at, now) === 0 ? 'Today' : weekdayFmt.format(at));

/** When something was added: "Today", "Yesterday", "Tue" within the week, then "26 Nov". */
export function dayAgo(at: number, now: number) {
  const d = dayOf(at, now);
  if (d === 0) return 'Today';
  if (d === -1) return 'Yesterday';
  return d > -7 ? weekdayFmt.format(at) : dateFmt.format(at);
}

/** "21:00". */
export const clock = (at: number) => clockFmt.format(at);

/** "26 Nov". */
export const date = (at: number) => dateFmt.format(at);

/** How long until `eta`: "8 min", "1 h 4 min". */
export function left(eta: number, now: number) {
  const ms = Math.max(0, eta - now);
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MINUTE))} min`;
  const h = Math.floor(ms / HOUR);
  const m = Math.round((ms % HOUR) / MINUTE);
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** How old data is: "Just now", "12 min ago", "3 h ago", "2 days ago". */
export function ago(at: number, now: number) {
  const ms = Math.max(0, now - at);
  if (ms < MINUTE) return 'Just now';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min ago`;
  if (ms < 24 * HOUR) return `${Math.floor(ms / HOUR)} h ago`;
  const days = Math.floor(ms / (24 * HOUR));
  return days === 1 ? '1 day ago' : `${days} days ago`;
}
