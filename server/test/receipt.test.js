import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseReceipt, receiptDate } from '../src/lib/receipt-text.js';
import { estimateDate, estimateDays, usualCategory, usualDays, usualPlace } from '../src/lib/shelf-life.js';

const short = (text) => parseReceipt(text).items.map((row) => [row.quantity, row.unit, row.name, row.content_amount, row.price]);

describe('Kassenbon lesen', () => {
  it('liest Mengen unter dem Artikel und lässt Pfand und Rabatt weg', () => {
    assert.deepEqual(short(`SUPERMARKT
Musterstr. 1
12345 Musterstadt
Tel.: 0123 456789
                    EUR
BIO VOLLMILCH 3,5%      2,58 B
   2 Stk x    1,29
TOMATEN RISPE           1,50 B
   0,456 kg x  3,29 EUR/kg
RINDERHACK 500G         5,99 B
MINERALWASSER           0,79 A
PFAND 0,25 EURO         0,25 A *
RABATT                 -0,50 B
LEERGUT                -3,10 A
--------------------------------
SUMME            EUR   10,61
Geg. Mastercard  EUR   10,61
MILCHSTEUER 9,99 A`), [
      [2, 'Stk', 'Bio Vollmilch 3,5%', null, 2.58],
      [0.456, 'kg', 'Tomaten Rispe', null, 1.5],
      [1, 'Pck', 'Rinderhack', 500, 5.99],
      [1, 'Stk', 'Mineralwasser', null, 0.79],
    ]);
  });

  it('liest Mengen über dem Artikel und in derselben Zeile', () => {
    assert.deepEqual(short('2 x 1,29\nBUTTER 2,58 A\nSAHNE 0,89 A\n3 x 0,49\nQUARK 1,47 A\nZu zahlen 4,94'), [
      [2, 'Stk', 'Butter', null, 2.58], [1, 'Stk', 'Sahne', null, 0.89], [3, 'Stk', 'Quark', null, 1.47]]);
    assert.deepEqual(short('Joghurt Natur 0,49 x 3 1,47 A\nBananen 1,12 A\n0,938 kg x 1,19 EUR/kg\nGesamt 2,59'), [
      [3, 'Stk', 'Joghurt Natur', null, 1.47], [0.938, 'kg', 'Bananen', null, 1.12]]);
  });

  it('verkraftet Lesefehler', () => {
    assert.deepEqual(short('4711 MILCH  1 ,09 8\n~~ .. 3\nSUMME 1,09'), [[1, 'Stk', 'Milch', null, 1.09]]);
    assert.match(parseReceipt('HACKFL. GEM. 4.49 B').items[0].name, /^Hackfleisch/);
    assert.deepEqual(parseReceipt(''), { items: [], check: null });
  });

  it('stört sich nicht an Papierrändern und macht die Probe', () => {
    const bon = `| TOMATEN RISPE               1,50 B
0,456 kg x 23,29 EUR/kg
GRÜNER SALAT                1,19 B    |
JOGHURT NATUR               1,47 B    |
3 Stk x    0,49                    }
| PFAND 0,25 EURO             0,25 A * |
RABATT  -0,20 B
SUMME           EUR       4,21      ;`;
    assert.deepEqual(short(bon), [[0.456, 'kg', 'Tomaten Rispe', null, 1.5], [1, 'Stk', 'Grüner Salat', null, 1.19], [3, 'Stk', 'Joghurt Natur', null, 1.47]]);
    assert.deepEqual(parseReceipt(bon).check, { total: 4.21, read: 4.21 });
    assert.deepEqual(parseReceipt(bon.replace('1,19', '#')).check, { total: 4.21, read: 3.02 });
  });

  it('findet das Kaufdatum und glaubt keinem abwegigen', () => {
    assert.equal(receiptDate('Datum: 23.12.2026 18:04', '2026-12-25'), '2026-12-23');
    assert.equal(receiptDate('24.12.26', '2026-12-25'), '2026-12-24');
    assert.equal(receiptDate('gültig bis 31.12.2030, 01.01.2019', '2026-12-25'), null);
  });
});

describe('Haltbarkeit schätzen', () => {
  const both = (name) => [usualDays(name, null, 'fridge'), usualDays(name, null, 'freezer'), usualDays(name, null, 'pantry')];
  it('unterscheidet ähnliche Namen', () => {
    assert.deepEqual(both('Rinderhackfleisch'), [1, 90, null]);
    assert.deepEqual(both('H-Milch 1,5%'), [60, null, 60]);
    assert.deepEqual(both('Vollmilch'), [6, null, null]);
    assert.deepEqual(both('Hähnchenbrust'), [2, 180, null]);
    assert.equal(usualDays('Buttermilch', null, 'fridge'), 10);
    assert.equal(usualDays('Apfelsaft', null, 'pantry'), 180);
    assert.equal(usualDays('Paprikapulver', null, 'pantry'), 240);
    assert.equal(usualDays('Eisbergsalat', null, 'fridge'), 3);
    assert.equal(usualDays('Reis', null, 'pantry'), 365);
    assert.equal(usualDays('Rindersteak', null, 'cellar'), null);
    assert.equal(usualDays('Schwämme', 'Haushalt & Sonstiges', 'kitchen'), null);
    assert.equal(usualDays('Osso Buco', 'Fleisch & Fisch', 'fridge'), 1);
  });
  it('schlägt Ort und Warengruppe vor', () => {
    const groups = [{ name: 'Obst & Gemüse' }, { name: 'Molkereiprodukte' }, { name: 'Fleisch & Fisch' }, { name: 'Süßes & Snacks' }, { name: 'Gewürze & Saucen' }];
    const guess = (name) => [usualPlace(name), usualCategory(name, groups)?.name];
    assert.deepEqual(guess('Hähnchenbrust'), ['fridge', 'Fleisch & Fisch']);
    assert.deepEqual(guess('Erdnussbutter'), ['pantry', 'Gewürze & Saucen']);
    assert.deepEqual(guess('Vollmilchschokolade'), ['pantry', 'Süßes & Snacks']);
    assert.deepEqual(guess('Salzbutter'), ['fridge', 'Molkereiprodukte']);
    assert.deepEqual(guess('Wassermelone'), ['fridge', 'Obst & Gemüse']);
    assert.deepEqual(guess('Pizza Salami'), ['freezer', undefined]);
    assert.deepEqual(guess('Schwämme'), [null, undefined]);
  });
  it('nimmt im Zweifel den kürzeren Wert', () => {
    assert.equal(estimateDays({ name: 'Rinderhack', days: { fridge: 5 } }, 'fridge'), 1);
    assert.equal(estimateDays({ name: 'Tempeh', days: { fridge: 12 } }, 'fridge'), 12);
    assert.equal(estimateDate({ name: 'Vollmilch' }, 'fridge', '2026-12-28'), '2027-01-03');
    assert.equal(estimateDate({ name: 'Tempeh' }, 'fridge'), null);
  });
});
