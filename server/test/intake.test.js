import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const asked = [];
let reply = { items: [] };
let status = {};
const gemini = createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; });
  req.on('end', () => {
    const model = /models\/([^:]+)/.exec(req.url)[1];
    asked.push({ model, url: req.url, key: req.headers['x-goog-api-key'], body: raw ? JSON.parse(raw) : null });
    const code = req.headers['x-goog-api-key'] === 'gut' ? status[model] ?? 200 : 400;
    res.writeHead(code, { 'Content-Type': 'application/json' });
    if (code !== 200) return res.end(JSON.stringify({ error: { message: code === 400 ? 'API key not valid' : 'nein' } }));
    return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }));
  });
});
const listen = (target) => new Promise((resolve) => {
  target.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${target.address().port}`));
});

const workDir = mkdtempSync(join(tmpdir(), 'warensystem-intake-'));
Object.assign(process.env, {
  DATABASE_FILE: join(workDir, 'test.db'), BACKUP_DIR: join(workDir, 'backups'), OFF_ENABLED: 'false', TLS_MODE: 'off',
  GEMINI_BASE_URL: await listen(gemini),
});

const { createApp } = await import('../src/index.js');
const { seedDefaults } = await import('../src/db/seed.js');
const { closeDatabase, db } = await import('../src/db/index.js');
const { assign, parseOrder, usefulLines } = await import('../src/lib/order-text.js');

const { usuallyStored } = await import('../src/lib/shelf-life.js');

let server;
let base;
async function api(method, path, body) {
  const response = await fetch(`${base}/api${path}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}
const product = async (input) => (await api('POST', '/products', { unit: 'Stk', default_location_id: 1, ...input })).body.id;
const total = async (id) => (await api('GET', `/products/${id}`)).body.total_quantity;

before(async () => { db(); seedDefaults(); server = createServer(createApp()); base = await listen(server); });
after(() => { server.close(); gemini.close(); closeDatabase(); rmSync(workDir, { recursive: true, force: true }); });

const short = (text) => parseOrder(text).map((row) => [row.quantity, row.unit, row.name, row.content_amount, row.price]);

describe('Bestelltext lesen', () => {
  it('liest alles in einer Zeile und überspringt den Rest der Mail', () => {
    assert.deepEqual(short(`Hallo Erika Muster,
vielen Dank für deine Bestellung!
Bestellnummer: 4711-22
Lieferadresse: Musterweg 3, 12345 Musterstadt
2 x Rinderhackfleisch 500 g 12,98 €
1 x Entrecôte Dry Aged, ca. 300g (1 kg = 66,33 €)  19,90 €
Bratwurst fein 4 Stück 2 x 3,49 € 6,98 €
Zwischensumme 39,86 €
Versandkosten 5,90 €
Gesamtsumme inkl. MwSt. 45,76 €`), [
      [2, 'Pck', 'Rinderhackfleisch', 500, null],
      [1, 'Pck', 'Entrecôte Dry Aged', 300, 19.9],
      [2, 'Pck', 'Bratwurst fein', 4, 6.98],
    ]);
  });

  it('liest untereinander stehende Angaben', () => {
    assert.deepEqual(short(`Ihre Bestellung
Rinderhack 500 g
Vom Weiderind, frisch gewolft
Menge: 2
Einzelpreis
6,49 €
12,98 €

Hähnchenbrustfilet

ca. 600 g

Anzahl: 1

11,90 €
Gesamt 24,88 €
Musterfirma GmbH`), [
      [2, 'Pck', 'Rinderhack', 500, null],
      [1, 'Pck', 'Hähnchenbrustfilet', 600, 11.9],
    ]);
  });

  it('liest eine Tabelle mit Spalten', () => {
    assert.deepEqual(short('Artikel\tMenge\tEinzelpreis\tGesamtpreis\nLachsfilet 2 x 125 g\t3\t5,99 €\t17,97 €\nMehl Type 405 1 kg\t1\t0,99 €\t0,99 €'), [
      [3, 'Pck', 'Lachsfilet', 250, 17.97],
      [1, 'Pck', 'Mehl Type 405', 1000, 0.99],
    ]);
  });

  it('liest einen getippten Zettel und lose Ware', () => {
    assert.deepEqual(short('Milch\n2 Butter\n1,2 kg Rinderbraten\nVollmilch 3,5 %'), [
      [1, 'Stk', 'Milch', null, null],
      [2, 'Stk', 'Butter', null, null],
      [1.2, 'kg', 'Rinderbraten', null, null],
      [1, 'Stk', 'Vollmilch 3,5 %', null, null],
    ]);
  });

  it('liest Gebinde, Beschreibungen und vorangestellte Mengen', () => {
    assert.deepEqual(short(`Flat Iron Steak | Black Angus
Gewicht: ca. 250 g
2 Stück
23,80 €
Rinderfilet Medaillons
2 x 180g
1 Stück
34,90 €
Summe 58,70 €`), [[2, 'Pck', 'Flat Iron Steak Black Angus', 250, null], [1, 'Pck', 'Rinderfilet Medaillons', 360, 34.9]]);
    assert.deepEqual(short(`1x
Wagyu Burger Patties 2 x 150 g
17,99 €
2x
Hähnchenschenkel, tiefgekühlt, 1 kg`), [[1, 'Pck', 'Wagyu Burger Patties', 300, 17.99], [2, 'Pck', 'Hähnchenschenkel, tiefgekühlt', 1000, null]]);
    assert.deepEqual(short(`Sie haben bestellt:
Lammlachse
Neuseeland, tiefgefroren
Menge: 1
14,95 EUR
Kalbsschnitzel
Aus der Oberschale
Menge: 3`), [[1, 'Stk', 'Lammlachse', null, 14.95], [3, 'Stk', 'Kalbsschnitzel', null, null]]);
    assert.deepEqual(short('Pos. Artikel Menge Preis\n1 Schweinenacken 1,5 kg 2 Stk. 25,98 €\nRib-Eye Steak (300g) - 4 Stk'), [
      [2, 'Pck', 'Schweinenacken', 1500, null], [4, 'Pck', 'Rib-Eye Steak', 300, null]]);
  });

  it('hält kein Lebensmittel für Kleingedrucktes', () => {
    const names = ('Hähnchenbrust|Putenbrust|Entenbrust|Halloumi|Preiselbeeren|Wertkost Eintopf|Gesamtkorn Brot|Pastete|Hotel Toast|Totalbitter Schokolade|' +
      'Rinderbrust|Krustenbraten|Gustavo Wurst|Bratwurst|Leberwurst|Posten Orangen|Endivien|Nettobrot|Mango|Liebesäpfel|Bildbrot|Kontorhaus Tee|' +
      'Artischocken|Produktion Senf|Straußensteak|Würstchen|Kühlschranktorte|Summerrolls|Lachs|Rumpsteak|Kaffee crema|Glasnudeln|Literaturtee|Stückkäse|' +
      'Kilometerbrot|Mehl Type 405|Steinpilze|Stangensellerie|Ciabatta|Ananas|Jeverbier|Caipirinha|Zahnpasta|Gutshof Eier').split('|');
    for (const name of names) {
      for (const line of [`2 x ${name} 250 g 11,90 €`, `${name}\nMenge: 2\n250 g`]) {
        const [item, more] = parseOrder(line);
        assert.deepEqual([item?.name, item?.quantity, item?.content_amount, more], [name, 2, 250, undefined], line);
      }
    }
  });

  it('liest das MHD und kommt mit Unsinn zurecht', () => {
    assert.equal(parseOrder('1x Gulasch 500 g MHD 03.02.2027')[0].best_before, '2027-02-03');
    assert.deepEqual(parseOrder('Vielen Dank für Ihren Einkauf\n\n12345 Musterstadt'), []);
    assert.deepEqual(parseOrder('€€ \t 12,, x x x'), []);
  });

  it('gibt Anschrift und Zahlung nicht weiter', () => {
    const kept = usefulLines('Erika Muster, Musterstraße 3\n12345 Musterstadt\nerika@example.org\nIBAN DE00 1234\n2x Hack 500 g').filter(Boolean);
    assert.deepEqual(kept, ['2x Hack 500 g']);
  });

  it('rechnet in die Einheit des eigenen Artikels um', () => {
    const [item] = parseOrder('2 x Rinderhack 500 g');
    const own = (extra) => assign(item, [{ id: 7, name: 'Rinderhack', ...extra }]);
    assert.equal(own({ unit: 'g' }).quantity, 1000);
    assert.equal(own({ unit: 'kg' }).quantity, 1);
    assert.equal(own({ unit: 'Pck' }).quantity, 2);
    assert.equal(own({ unit: 'Pck', content_amount: 250, content_unit: 'g' }).quantity, 4);
    const [bare] = parseOrder('2x Rinderhack');
    assert.equal(assign(bare, [{ id: 7, name: 'Rinderhack', unit: 'g' }]).sure, false);
  });
});

describe('Gesammelt einlagern', () => {
  it('bucht alles, legt Neues an und nimmt beides zurück', async () => {
    const milk = await product({ name: 'Milch', unit: 'l' });
    await api('POST', '/shopping', { product_id: milk });
    const { status: code, body } = await api('POST', '/intake/store', { items: [
      { product_id: milk, quantity: 2, location_id: 1, best_before: '2027-01-05' },
      { name: 'Entrecôte', quantity: 1, unit: 'Pck', location_id: 2, content_amount: 300, content_unit: 'g', price: 19.9 },
      { name: 'entrecôte', quantity: 2, unit: 'Pck', location_id: 2 },
    ] });
    assert.equal(code, 201);
    assert.deepEqual([body.stored, body.created, await total(milk)], [3, 1, 2]);
    const steak = (await api('GET', '/products?search=Entrec')).body;
    assert.deepEqual(steak.map((row) => [row.total_quantity, row.content_amount]), [[3, 300]]);
    assert.equal((await api('GET', '/shopping')).body.length, 0);

    assert.equal((await api('POST', `/undo/${body.undo.token}`)).status, 200);
    assert.equal(await total(milk), 0);
    assert.equal((await api('GET', '/products?search=Entrec')).body.length, 0);
    assert.equal((await api('GET', '/shopping')).body.length, 1);
  });

  it('bucht bei einem Fehler gar nichts und nennt die Zeile', async () => {
    const id = await product({ name: 'Quark' });
    const { status: code, body } = await api('POST', '/intake/store', { items: [
      { product_id: id, quantity: 1, location_id: 1 }, { name: 'Speck', quantity: 1, unit: 'Pck' },
    ] });
    assert.equal(code, 400);
    assert.match(JSON.stringify(body), /Speck: Kein Lagerort/);
    assert.equal(await total(id), 0);
    assert.equal((await api('GET', '/products?search=Speck')).body.length, 0);
  });

  it('merkt sich den Bon-Namen und kennzeichnet geschätzte Daten', async () => {
    const receipt = async () => (await api('POST', '/intake/receipt', { text: 'HAE.SCHENK. 600G 4,99 B\nSUMME 4,99' })).body.items[0];
    const first = await receipt();
    assert.equal(first.product_id, null);
    const id = await product({ name: 'Hähnchenschenkel', unit: 'g' });
    await api('POST', '/intake/store', { items: [{ ...first, product_id: id, quantity: 600, location_id: 1, best_before: '2027-01-02', best_before_estimated: true }] });
    const again = await receipt();
    assert.deepEqual([again.product_id, again.quantity, again.sure], [id, 600, true]);

    const read = async () => (await api('GET', `/products/${id}`)).body;
    let view = await read();
    assert.deepEqual([view.next_estimated, view.batches[0].best_before_estimated], [1, 1]);
    // Ein abgelesenes Datum am selben Tag bleibt ein eigener Posten.
    await api('POST', '/stock/purchase', { product_id: id, quantity: 100, best_before: '2027-01-02' });
    assert.equal((await read()).batches.length, 2);
    await api('PATCH', `/stock/batches/${view.batches[0].id}`, { quantity: 500, best_before: '2027-01-02' });
    assert.equal((await read()).batches.find((row) => row.id === view.batches[0].id).best_before_estimated, 1);
    await api('PATCH', `/stock/batches/${view.batches[0].id}`, { best_before: '2027-01-09' });
    view = await read();
    assert.deepEqual(view.batches.map((row) => row.best_before_estimated), [0, 0]);
  });

  it('erkennt eigene Barcodes und zählt Packungen', async () => {
    const id = await product({ name: 'Joghurt', barcode: '4001234567891', unit: 'g', package_size: 500 });
    const { body } = await api('POST', '/intake/codes', { codes: [{ code: '4001234567891', count: 2 }, { code: '4311501044179', count: 1 }] });
    assert.deepEqual(body.items.map((row) => [row.product_id, row.quantity, row.barcode]), [[id, 1000, '4001234567891'], [null, 1, '4311501044179']]);
    assert.equal((await api('POST', '/intake/codes', { codes: [{ code: 'abc' }] })).status, 400);
  });
});

describe('Gemini', () => {
  const photo = { type: 'image/jpeg', data: 'AAAA' };

  it('ist ohne Schlüssel aus und speichert keinen falschen', async () => {
    assert.equal((await api('POST', '/intake/ai/photos', { images: [photo] })).status, 400);
    assert.equal(asked.length, 0);
    const { status: code, body } = await api('PUT', '/intake/ai', { key: 'falsch' });
    assert.equal(code, 502);
    assert.match(JSON.stringify(body), /lehnt den API-Schlüssel ab/);
    assert.deepEqual((await api('GET', '/intake/ai')).body, { enabled: false, has_key: false, model: 'gemini-3.5-flash' });
  });

  it('erkennt Fotos und prüft die Antwort', async () => {
    assert.equal((await api('PUT', '/intake/ai', { key: 'gut' })).body.enabled, true);
    reply = { items: [
      { name: 'Paprika', count: 3, category: 'Obst & Gemüse', storage: 'fridge' },
      { name: 'Hackfleisch', count: -5, package_amount: 0.5, package_unit: 'kg', best_before: 'bald', price: -1 },
      { name: '', count: 1 },
    ] };
    const { body } = await api('POST', '/intake/ai/photos', { images: [photo], known: ['Milch'] });
    assert.deepEqual(body.items.map((row) => [row.name, row.quantity, row.unit, row.content_amount, row.best_before, row.price, row.storage]), [
      ['Paprika', 3, 'Stk', null, null, null, 'fridge'], ['Hackfleisch', 1, 'Pck', 500, null, null, null],
    ]);
    const last = asked.at(-1);
    assert.equal(last.body.contents[0].parts[0].inlineData.data, 'AAAA');
    assert.match(last.body.contents[0].parts[1].text, /wegzulassen: Milch/);
    assert.ok(!last.url.includes('gut'));
  });

  it('benennt unbekannte Barcodes, aber nur die gefragten', async () => {
    reply = { items: [{ name: 'Senf', count: 1, barcode: '4001234567891' }, { name: 'Ketchup', count: 1, barcode: '4311501044179' }] };
    const { body } = await api('POST', '/intake/ai/photos', { images: [photo], unnamed: ['4001234567891'] });
    assert.deepEqual(body.items.map((row) => row.barcode), ['4001234567891', null]);
  });

  it('liest den Bon mit Abkürzungen, Datum und Haltbarkeit', async () => {
    const today = new Date().toISOString().slice(0, 10);
    reply = { purchase_date: today, items: [{ name: 'Hähnchenbrust', source: 'HAE.BRUST', count: 1, fridge_days: 3, freezer_days: 0, pantry_days: 99999 }] };
    const { body } = await api('POST', '/intake/ai/photos', { images: [photo] });
    assert.equal(body.bought, today);
    assert.deepEqual([body.items[0].source, body.items[0].days], ['HAE.BRUST', { fridge: 3, freezer: null, pantry: null }]);
    reply = { items: [{ name: 'Tempeh', source: 'Tempeh', count: 1, fridge_days: 12 }, { name: 'x', source: 'fremd', count: 1 }] };
    assert.deepEqual((await api('POST', '/intake/ai/days', { names: ['Tempeh'] })).body.days, { Tempeh: { fridge: 12, freezer: null, pantry: null } });
  });

  it('weicht bei Überlastung aus und meldet sonst den ersten Fehler', async () => {
    status = { 'gemini-3.5-flash': 503 };
    assert.equal((await api('POST', '/intake/ai/text', { text: 'IBAN DE00\n2x Hack' })).status, 200);
    assert.equal(asked.at(-1).model, 'gemini-3.6-flash');
    assert.ok(!JSON.stringify(asked.at(-1).body).includes('IBAN'));
    status = { 'gemini-3.5-flash': 429, 'gemini-3.6-flash': 404 };
    assert.match(JSON.stringify((await api('POST', '/intake/ai/text', { text: '2x Hack' })).body), /Kontingent/);
    status = {};
  });

  it('gibt den Schlüssel weder in der Sicherung noch in den Einstellungen aus', async () => {
    for (const path of ['/backup/export', '/settings', '/intake/ai']) {
      assert.ok(!JSON.stringify((await api('GET', path)).body).includes('"gut"'), path);
    }
    assert.equal((await api('DELETE', '/intake/ai')).body.has_key, false);
  });
});

describe('Nur Lagerware', () => {
  const bon = { text: 'BRÖTCHEN  1,20 B\nPIZZA SALAMI  2,99 B' };
  const skips = async () => (await api('POST', '/intake/receipt', bon)).body.items.map((item) => Boolean(item.skip));

  it('merkt sich, was draußen bleibt, und was doch hineinkommt', async () => {
    assert.deepEqual(await skips(), [false, false]);
    const { status: code, body } = await api('POST', '/intake/store', { items: [], skipped: ['Brötchen', 'Pizza Salami'] });
    assert.deepEqual([code, body.stored], [201, 0]);
    assert.deepEqual(await skips(), [true, true]);
    await api('POST', '/intake/store', { items: [{ name: 'Pizza Salami', source: 'Pizza Salami', quantity: 1, location_id: 2 }], skipped: ['Brötchen'] });
    assert.deepEqual(await skips(), [true, false]);
    assert.equal((await api('POST', '/intake/store', { items: [], skipped: [] })).status, 400);
  });

  it('erkennt Gefriergut und rohes Fleisch', () => {
    assert.deepEqual(['Rinderhack', 'Pizza Salami', 'Lachsfilet', 'Joghurt', 'Brötchen', 'Salami', 'Schwämme'].map((name) => usuallyStored(name)), [true, true, true, false, false, false, false]);
  });

  it('speichert jeden Schalter der Oberfläche', async () => {
    const source = readFileSync(new URL('../../web/src/lib/features.ts', import.meta.url), 'utf8');
    const keys = [...source.matchAll(/^  (\w+): \{ label/gm)].map((match) => match[1]);
    assert.ok(keys.length >= 9);
    const wanted = Object.fromEntries(keys.map((key) => [key, false]));
    await api('PUT', '/settings', { features: wanted });
    assert.deepEqual(JSON.parse((await api('GET', '/settings')).body.features), wanted);
  });
});
