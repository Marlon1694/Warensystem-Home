/**
 * Baut die Browser-Demo und fügt sie zu einer einzigen HTML-Seite zusammen.
 *
 * Die Demo läuft ohne Server: ein Speicher im Browser beantwortet die Aufrufe
 * an /api (siehe web/src/demo/mock-server.ts). Gedacht zum Ausprobieren und
 * Herzeigen – die echten Daten liegen beim Betrieb auf dem eigenen Server.
 *
 *   node scripts/build-demo.mjs [Zieldatei]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const webDir = join(rootDir, 'web');
const buildDir = join(webDir, 'dist-demo');

const target = resolve(process.argv[2] ?? join(rootDir, 'dist-demo', 'warensystem-demo.html'));

console.log('[demo] Baue Oberfläche …');
execFileSync('npx', ['vite', 'build', '--config', 'vite.demo.config.ts'], {
  cwd: webDir,
  stdio: 'inherit',
});

const css = readFileSync(join(buildDir, 'app.css'), 'utf8');
const js = readFileSync(join(buildDir, 'app.js'), 'utf8');

const embedStyles = `
.demo-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 7px 16px;
  background: var(--brand-tint);
  color: var(--brand);
  font-family: var(--font);
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
  border-bottom: 1px solid var(--line);
}

.demo-note span {
  font-weight: 400;
  color: var(--ink-secondary);
}
`;

// Ohne viewport-fit=cover: die umgebende Seite hält Notch und Home-Indikator
// selbst frei, env(safe-area-inset-*) ist hier also überall 0.
const page = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Warensystem Home</title>
<meta name="claude:search" content="Klickbare Demo einer Haushalts-Warenwirtschaft mit Beispieldaten: Vorräte, Mindesthaltbarkeit, Einkaufsliste, Barcode-Ablauf und Auswertung. Warmes, grünes Design mit gemalten Lebensmitteln, hell und dunkel, für Handy und Rechner. Auch: Vorratsverwaltung, Pantry-App.">
<style>
${css}
${embedStyles}
</style>
</head>
<body>

<p class="demo-note">
  Demo mit Beispieldaten
  <span>Änderungen bleiben nur bis zum Neuladen erhalten.</span>
</p>

<div id="root"></div>

<script type="module">
${js}
</script>
</body>
</html>
`;

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, page, 'utf8');

const kb = (Buffer.byteLength(page, 'utf8') / 1024).toFixed(0);
console.log(`[demo] ${target} geschrieben (${kb} kB)`);
