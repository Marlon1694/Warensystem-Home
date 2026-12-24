import { it } from 'node:test';
import assert from 'node:assert/strict';
import { findBestBefore } from '../src/lib/best-before.ts';

const now = new Date('2026-12-24T12:00:00Z');

it('erkennt die üblichen Schreibweisen', () => {
  const cases = {
    '12.03.27': '2027-03-12', '12.03.2027': '2027-03-12', '12 03 27': '2027-03-12', '12/03/27': '2027-03-12',
    '120327': '2027-03-12', '12032027': '2027-03-12', '2027-03-12': '2027-03-12', '12.3.27': '2027-03-12',
    '03.2028': '2028-03-31', '02/2028': '2028-02-29', '12 MRZ 27': '2027-03-12', 'Okt 2027': '2027-10-31',
    '03/28': '2028-03-31', 'MHD: 1O.O4.27': '2027-04-10',
  };
  for (const [text, date] of Object.entries(cases)) assert.equal(findBestBefore(text, now), date, text);
});

it('lässt sich von Uhrzeit und Chargennummer nicht täuschen', () => {
  assert.equal(findBestBefore('L 4711 08:15 14.02.27 B', now), '2027-02-14');
  assert.equal(findBestBefore('L 7301 08:15', now), null);
  assert.equal(findBestBefore('31.02.27', now), null);
  assert.equal(findBestBefore('12.03.87', now), null);
  assert.equal(findBestBefore('4000417025005', now), null);
});
