import { useEffect, useState } from 'react';
import { BackButton } from '../components/BackButton';
import { Layout } from '../components/Layout';
import { ErrorNotice, Field, ListSkeleton } from '../components/ui';
import { useToast } from '../components/Toast';
import { useForgetGemini, useGeminiConfig, useSaveGemini } from '../api/hooks';

export function GeminiSettingsPage() {
  const config = useGeminiConfig();
  const save = useSaveGemini();
  const forget = useForgetGemini();
  const toast = useToast();
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const loaded = config.data !== undefined;

  useEffect(() => {
    if (config.data) setModel(config.data.model);
    // Nur beim ersten Laden, danach gehört das Formular dem Menschen davor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (!config.data) return <Layout title="Gemini" leading={<BackButton />}>{config.isError ? <ErrorNotice error={config.error} /> : <ListSkeleton />}</Layout>;

  const on = config.data.enabled;

  return (
    <Layout title="Gemini" subtitle={on ? 'Eingerichtet' : 'Aus'} leading={<BackButton />}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate({ model, ...(key ? { key } : {}) }, { onSuccess: () => { setKey(''); toast.notify('Gemini ist bereit'); } });
        }}
      >
        <p className="secondary">
          Liest unter „Mehrere auf einmal“ Kassenbons samt Abkürzungen, erkennt Lebensmittel ohne Barcode und schätzt die Haltbarkeit.
        </p>
        <p className="notice notice--info">
          Fotos und Text gehen dabei an Google, aber nur, solange dort „Mit Gemini lesen“ an ist. Je nach Tarif kostet das etwas.
        </p>
        <Field label="API-Schlüssel" htmlFor="gemini-key" hint="Aus Google AI Studio. Er bleibt auf deinem Server.">
          <input id="gemini-key" className="input" type="password" autoComplete="off" placeholder={config.data.has_key ? 'Gespeichert' : ''} value={key} onChange={(event) => setKey(event.target.value)} />
        </Field>
        <Field label="Modell" htmlFor="gemini-model">
          <input id="gemini-model" className="input" autoCapitalize="none" autoCorrect="off" value={model} onChange={(event) => setModel(event.target.value)} />
        </Field>

        {save.isError ? <ErrorNotice error={save.error} /> : null}

        <button type="submit" className="btn btn--primary btn--block" disabled={save.isPending || (!key.trim() && !config.data.has_key)}>
          {save.isPending ? <span className="spinner" /> : 'Speichern und prüfen'}
        </button>
        {config.data.has_key ? (
          <button
            type="button"
            className="btn btn--danger btn--block"
            onClick={() => {
              if (window.confirm('Gemini ausschalten? Der Schlüssel wird gelöscht.')) forget.mutate(undefined, { onSuccess: () => toast.notify('Gemini ausgeschaltet') });
            }}
          >
            Ausschalten
          </button>
        ) : null}
      </form>
    </Layout>
  );
}
