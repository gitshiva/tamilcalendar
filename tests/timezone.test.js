import assert from 'node:assert/strict';
import test from 'node:test';

import { getSunTimes } from '../src/engine/astronomy.ts';
import { calculatePanchangam, formatHours } from '../src/engine/tamilCalendar.ts';
import {
  addZonedDays,
  getTimeZoneOffsetHours,
  getZonedDateParts,
  isSameZonedDate,
} from '../src/engine/timeZone.ts';
import { LOCATION_PRESETS } from '../src/components/LocationModal.tsx';

const locations = Object.fromEntries(LOCATION_PRESETS.map((location) => [location.name, location]));

function inBrowserZone(timeZone, run) {
  const previous = process.env.TZ;
  process.env.TZ = timeZone;
  try {
    run();
  } finally {
    process.env.TZ = previous;
  }
}

function assertClose(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} did not equal ${expected}`);
}

function formattedHoursToHours(value) {
  const match = /^(\d{2}):(\d{2}) (AM|PM)$/.exec(value);
  assert.ok(match, `unexpected formatted hours: ${value}`);
  let hours = Number(match[1]) % 12;
  if (match[3] === 'PM') hours += 12;
  return hours + Number(match[2]) / 60;
}

test('every preset gives the same solar times and periods from different browser zones', () => {
  const dates = [
    '2026-03-08T00:30:00Z',
    '2026-03-29T00:30:00Z',
    '2026-04-04T00:30:00Z',
    '2026-06-21T17:00:00Z',
    '2026-10-04T00:30:00Z',
    '2026-10-25T00:30:00Z',
    '2026-11-01T00:30:00Z',
    '2026-12-27T00:30:00Z',
  ];

  for (const isoDate of dates) {
    const date = new Date(isoDate);
    const expected = LOCATION_PRESETS.map((location) => ({
      times: getSunTimes(date, location.lat, location.lon, location.timeZone),
      panchangam: calculatePanchangam(date, location.lat, location.lon, location.timeZone),
    }));
    for (const { times } of expected) {
      assert.ok(times.sunsetHours > times.sunriseHours, isoDate);
    }

    for (const browserZone of ['UTC', 'Asia/Kolkata', 'America/New_York', 'Australia/Sydney']) {
      inBrowserZone(browserZone, () => {
        LOCATION_PRESETS.forEach((location, index) => {
          const actual = getSunTimes(date, location.lat, location.lon, location.timeZone);
          const wanted = expected[index];
          assertClose(actual.sunriseHours, wanted.times.sunriseHours);
          assertClose(actual.sunsetHours, wanted.times.sunsetHours);

          const panchangam = calculatePanchangam(date, location.lat, location.lon, location.timeZone);
          assert.deepEqual(panchangam.rahuKalam, wanted.panchangam.rahuKalam);
          assert.deepEqual(panchangam.yamagandam, wanted.panchangam.yamagandam);
          assert.deepEqual(panchangam.kuligai, wanted.panchangam.kuligai);
          assert.deepEqual(panchangam.nallaNeram, wanted.panchangam.nallaNeram);
        });
      });
    }
  }
});

test('London and New York reproduce their documented local clocks', () => {
  const date = new Date('2026-12-27T17:00:00Z');
  inBrowserZone('Asia/Kolkata', () => {
    const london = locations['London, UK'];
    const londonTimes = getSunTimes(date, london.lat, london.lon, london.timeZone);
    assertClose(londonTimes.sunriseHours, 8.09928237682146);
    assertClose(londonTimes.sunsetHours, 15.952194113107407);

    const newYork = locations['New York, USA'];
    const panchangam = calculatePanchangam(date, newYork.lat, newYork.lon, newYork.timeZone);
    assert.deepEqual(panchangam.rahuKalam, { start: '03:25 PM', end: '04:35 PM' });
    assert.equal(panchangam.weekday.en, 'Sunday');
  });
});

test('Nalla Neram windows stay inside local daylight for every preset', () => {
  const dates = [
    '2026-03-08T12:00:00Z',
    '2026-06-21T12:00:00Z',
    '2026-10-25T12:00:00Z',
    '2026-12-28T12:00:00Z',
  ];
  const minute = 1 / 60;

  for (const isoDate of dates) {
    const date = new Date(isoDate);
    for (const location of LOCATION_PRESETS) {
      const { sunriseHours, sunsetHours } = getSunTimes(date, location.lat, location.lon, location.timeZone);
      const { nallaNeram } = calculatePanchangam(date, location.lat, location.lon, location.timeZone);
      assert.equal(nallaNeram.length, 2, `${location.name} ${isoDate}`);
      for (const range of nallaNeram) {
        const start = formattedHoursToHours(range.start);
        const end = formattedHoursToHours(range.end);
        assert.ok(
          start >= sunriseHours - minute - 1e-9,
          `${location.name} ${isoDate}: ${range.start} starts before sunrise ${sunriseHours}`,
        );
        assert.ok(
          end <= sunsetHours + minute + 1e-9,
          `${location.name} ${isoDate}: ${range.end} ends after sunset ${sunsetHours}`,
        );
        assert.ok(end > start, `${location.name} ${isoDate}: ${range.start} - ${range.end} is not increasing`);
      }
    }
  }
});

test('London winter Nalla Neram follows its late sunrise and early sunset', () => {
  const london = locations['London, UK'];
  const date = new Date('2026-12-28T12:00:00Z');
  const panchangam = calculatePanchangam(date, london.lat, london.lon, london.timeZone);
  assert.equal(panchangam.weekday.en, 'Monday');
  assert.deepEqual(panchangam.nallaNeram, [
    { start: '08:25 AM', end: '09:05 AM' },
    { start: '02:58 PM', end: '03:38 PM' },
  ]);
});

test('civil date, weekday, and Tamil year use the selected zone', () => {
  const date = new Date('2026-12-28T02:00:00Z');
  const newYork = locations['New York, USA'];
  const london = locations['London, UK'];
  const newYorkResult = calculatePanchangam(date, newYork.lat, newYork.lon, newYork.timeZone);
  const londonResult = calculatePanchangam(date, london.lat, london.lon, london.timeZone);
  assert.equal(newYorkResult.weekday.en, 'Sunday');
  assert.equal(newYorkResult.gregorianFormatted, 'Sunday, December 27, 2026');
  assert.equal(londonResult.weekday.en, 'Monday');
  assert.equal(londonResult.gregorianFormatted, 'Monday, December 28, 2026');

  const tamilNewYear = new Date('2026-04-14T02:00:00Z');
  const beforeNewYear = calculatePanchangam(tamilNewYear, newYork.lat, newYork.lon, newYork.timeZone);
  const afterNewYear = calculatePanchangam(tamilNewYear, london.lat, london.lon, london.timeZone);
  assert.notEqual(beforeNewYear.tamilYear.en, afterNewYear.tamilYear.en);
});

test('IANA offsets include daylight saving changes', () => {
  const winter = new Date('2026-01-15T12:00:00Z');
  const summer = new Date('2026-07-15T12:00:00Z');
  assert.equal(getTimeZoneOffsetHours(winter, 'America/New_York'), -5);
  assert.equal(getTimeZoneOffsetHours(summer, 'America/New_York'), -4);
  assert.equal(getTimeZoneOffsetHours(winter, 'Europe/London'), 0);
  assert.equal(getTimeZoneOffsetHours(summer, 'Europe/London'), 1);
  assert.equal(getTimeZoneOffsetHours(winter, 'Asia/Kolkata'), 5.5);
  assert.equal(getTimeZoneOffsetHours(summer, 'Asia/Kolkata'), 5.5);
});

test('date navigation keeps the selected location calendar day across DST', () => {
  const beforeSpring = new Date('2026-03-28T12:00:00Z');
  assert.equal(addZonedDays(beforeSpring, 'Europe/London', 1).toISOString(), '2026-03-29T11:00:00.000Z');
  const beforeAutumn = new Date('2026-10-24T11:00:00Z');
  assert.equal(addZonedDays(beforeAutumn, 'Europe/London', 1).toISOString(), '2026-10-25T12:00:00.000Z');

  const instant = new Date('2026-12-28T02:00:00Z');
  assert.equal(isSameZonedDate(instant, new Date('2026-12-27T20:00:00Z'), 'America/New_York'), true);
  assert.equal(isSameZonedDate(instant, new Date('2026-12-28T20:00:00Z'), 'America/New_York'), false);
  assert.deepEqual(
    getZonedDateParts(instant, 'America/New_York'),
    { year: 2026, month: 12, day: 27, dayOfWeek: 0, dayOfYear: 361 },
  );
});

test('formatted periods retain positive elapsed ranges after midnight', () => {
  assert.equal(formatHours(25.5), '01:30 AM');
  assert.equal(formatHours(-0.5), '11:30 PM');
  assert.equal(formatHours(24), '12:00 AM');
});
