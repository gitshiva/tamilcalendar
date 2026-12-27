const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  dayOfYear: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

function getZonedDateTimeParts(date: Date, timeZone: string) {
  const values = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const part of getFormatter(timeZone).formatToParts(date)) {
    if (part.type in values) {
      values[part.type as keyof typeof values] = Number(part.value);
    }
  }
  return values;
}

export function getZonedDateParts(date: Date, timeZone: string): ZonedDateParts {
  const { year, month, day } = getZonedDateTimeParts(date, timeZone);
  const localDateAsUtc = Date.UTC(year, month - 1, day);
  return {
    year,
    month,
    day,
    dayOfWeek: new Date(localDateAsUtc).getUTCDay(),
    dayOfYear: Math.floor((localDateAsUtc - Date.UTC(year, 0, 0)) / MILLISECONDS_PER_DAY)
  };
}

export function getTimeZoneOffsetHours(date: Date, timeZone: string): number {
  const parts = getZonedDateTimeParts(date, timeZone);
  const localTimeAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  const instantWithoutMilliseconds = Math.floor(date.getTime() / 1000) * 1000;
  return (localTimeAsUtc - instantWithoutMilliseconds) / MILLISECONDS_PER_HOUR;
}

export function isSameZonedDate(first: Date, second: Date, timeZone: string): boolean {
  const a = getZonedDateParts(first, timeZone);
  const b = getZonedDateParts(second, timeZone);
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function addZonedDays(date: Date, timeZone: string, days: number): Date {
  const parts = getZonedDateTimeParts(date, timeZone);
  const targetLocalTimeAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day + days,
    parts.hour,
    parts.minute,
    parts.second,
    date.getMilliseconds()
  );
  const firstGuess = new Date(
    targetLocalTimeAsUtc - getTimeZoneOffsetHours(new Date(targetLocalTimeAsUtc), timeZone) * MILLISECONDS_PER_HOUR
  );
  return new Date(
    targetLocalTimeAsUtc - getTimeZoneOffsetHours(firstGuess, timeZone) * MILLISECONDS_PER_HOUR
  );
}
