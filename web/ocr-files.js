import { createReadStream, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const folder = (name) => dirname(require.resolve(`${name}/package.json`));

/** Dateiname unter /ocr/ und Herkunft. Der Kern passt sich dem Prozessor an. */
const files = () => ({
  'worker.min.js': join(folder('tesseract.js'), 'dist/worker.min.js'),
  ...Object.fromEntries(['', '-simd', '-relaxedsimd'].map((kind) => {
    const name = `tesseract-core${kind}-lstm.wasm.js`;
    return [name, join(folder('tesseract.js-core'), name)];
  })),
  // Datumsangaben brauchen nur Ziffern, Kassenbons auch Umlaute.
  'deu.traineddata.gz': join(folder('@tesseract.js-data/deu'), '4.0.0_best_int/deu.traineddata.gz'),
  'eng.traineddata.gz': join(folder('@tesseract.js-data/eng'), '4.0.0_best_int/eng.traineddata.gz'),
});

/** Liefert die Zeichenerkennung vom eigenen Server statt aus dem Internet. */
export function ocrFiles() {
  return {
    name: 'ocr-files',
    generateBundle() {
      for (const [name, source] of Object.entries(files())) {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(source) });
      }
    },
    configureServer(server) {
      const all = files();
      server.middlewares.use('/ocr', (req, res, next) => {
        const path = all[(req.url ?? '').slice(1)];
        if (!path) return next();
        if (path.endsWith('.js')) res.setHeader('Content-Type', 'text/javascript');
        return createReadStream(path).pipe(res);
      });
    },
  };
}
