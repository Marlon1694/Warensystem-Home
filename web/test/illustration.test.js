import { it } from 'node:test';
import assert from 'node:assert/strict';
import { illustrationFor } from '../src/lib/illustration.ts';

const EXPECTED = {
  'Vollmilch 3,5 %': 'milch', Buttermilch: 'milch', Butter: 'butter', Butterkeks: 'schokolade',
  Naturjoghurt: 'joghurt', Erdbeerjoghurt: 'joghurt', Apfelsaft: 'apfelsaft', Orangensaft: 'orangensaft',
  Äpfel: 'apfel', Eier: 'eier', 'Bio-Eier': 'eier', Basmatireis: 'reis', Milchreis: 'reis',
  'Passierte Tomaten': 'konserve', Tomaten: 'tomate', Kidneybohnen: 'konserve', Erbsen: 'erbsen',
  Kichererbsen: 'konserve', 'Hackfleisch gemischt': 'hackfleisch', Hähnchenbrust: 'haehnchen',
  'Mehl Type 405': 'mehl', Vollkorntoast: 'toast', Vollkornbrot: 'brot', Olivenöl: 'olivenoel',
  'Gouda am Stück': 'kaese', Frischkäse: 'joghurt', Kartoffeln: 'kartoffeln', Blattspinat: 'spinat',
  Mineralwasser: 'wasser', 'Eingekochte Kirschen': 'kirschen', Zwiebeln: 'zwiebeln',
  Zartbitterschokolade: 'schokolade', Haferflocken: 'haferflocken', Spaghetti: 'nudeln',
};

it('wählt zum Artikelnamen das passende Bild', () => {
  for (const [name, key] of Object.entries(EXPECTED)) assert.equal(illustrationFor(name), key, name);
});

it('fällt auf die Warengruppe zurück und lässt Unbekanntes ohne Bild', () => {
  assert.equal(illustrationFor('Sprite', 'Getränke'), 'getraenkekiste');
  assert.equal(illustrationFor('Backpapier', null), null);
  assert.equal(illustrationFor('Spülmaschinentabs', 'Haushalt & Sonstiges'), null);
});

it('gibt der Wahl von Hand den Vorrang und übergeht Unbekanntes', () => {
  assert.equal(illustrationFor('Butter', null, 'bild:kaese'), 'kaese');
  assert.equal(illustrationFor('Butter', null, 'bild:gibtsnicht'), 'butter');
  assert.equal(illustrationFor('Butter', null, 'https://example.org/x.jpg'), 'butter');
});
