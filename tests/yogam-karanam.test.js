import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePanchangam } from '../src/engine/tamilCalendar.ts';
import { getKaranam, getYogam } from '../src/engine/panchangam.ts';

const movingKaranams = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti'];
const expectedKaranams = [
  'Kimstughna',
  ...Array.from({ length: 8 }, () => movingKaranams).flat(),
  'Shakuni',
  'Chatushpada',
  'Naga',
];

const yogamNames = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma',
  'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana',
  'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha',
  'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
];
const inauspiciousYogams = new Set([
  'Vishkambha', 'Atiganda', 'Shula', 'Ganda', 'Vyaghata', 'Vajra', 'Vyatipata',
  'Parigha', 'Vaidhriti',
]);

test('Karanam uses all 60 six-degree positions in the standard order', () => {
  assert.equal(expectedKaranams.length, 60);
  expectedKaranams.forEach((name, index) => {
    assert.equal(getKaranam(index * 6).en, name, `start of position ${index + 1}`);
    assert.equal(getKaranam((index + 1) * 6 - 0.000001).en, name, `end of position ${index + 1}`);
  });
});

test('Karanam wraps at the end of the zodiac', () => {
  assert.equal(getKaranam(360).en, 'Kimstughna');
  assert.equal(getKaranam(-6).en, 'Naga');
});

test('Yogam uses all 27 names and their standard classifications', () => {
  const span = 360 / 27;
  yogamNames.forEach((name, index) => {
    const atStart = getYogam(index * span, 0);
    const atEnd = getYogam((index + 1) * span - 0.000001, 0);
    assert.equal(atStart.en, name, `start of ${name}`);
    assert.equal(atEnd.en, name, `end of ${name}`);
    assert.equal(atStart.isAuspicious, !inauspiciousYogams.has(name), `${name} classification`);
    assert.ok(atStart.ta.length > 0, `${name} has a Tamil name`);
  });
});

test('Yogam normalizes the longitude sum', () => {
  assert.equal(getYogam(350, 20).en, 'Vishkambha');
  assert.equal(getYogam(350, 24).en, 'Priti');
  assert.equal(getYogam(360, 0).en, 'Vishkambha');
});

test('Daily screen values name the correct Karanam and Yogam', () => {
  const samples = [
    { iso: '2026-12-30T04:00:00Z', karanam: 'Bava', yogam: 'Saubhagya', type: 'Subha Yogam' },
    { iso: '2026-12-27T17:00:00Z', karanam: 'Kaulava', yogam: 'Priti', type: 'Subha Yogam' },
    { iso: '2026-11-22T06:00:00Z', karanam: 'Kaulava', yogam: 'Vyatipata', type: 'Marana Yogam' },
    { iso: '2026-06-15T06:00:00Z', karanam: 'Kimstughna', yogam: 'Ganda', type: 'Marana Yogam' },
  ];

  for (const sample of samples) {
    const result = calculatePanchangam(new Date(sample.iso));
    assert.equal(result.karanam.en, sample.karanam, `${sample.iso} Karanam`);
    assert.equal(result.yogam.en, `${sample.yogam} (${sample.type})`, `${sample.iso} Yogam`);
  }
});
