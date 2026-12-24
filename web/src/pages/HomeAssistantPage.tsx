import { useEffect, useState } from 'react';
import { BackButton } from '../components/BackButton';
import { IconDownload } from '../components/Icons';
import { Layout } from '../components/Layout';
import { Switch } from '../components/Switch';
import { ErrorNotice, Field } from '../components/ui';
import { useToast } from '../components/Toast';
import { useSaveSettings, useSettings } from '../api/hooks';
import { useFeatures } from '../lib/features';

const DEFAULTS = {
  push: true,
  push_time: '08:00',
  notify: 'notify.notify',
  freezer: false,
  freezer_sensor: 'sensor.gefrierfach_temperatur',
  freezer_limit: -15,
  voice: true,
};

export function HomeAssistantPage() {
  const settings = useSettings();
  const save = useSaveSettings();
  const features = useFeatures();
  const toast = useToast();
  const [form, setForm] = useState({ ...DEFAULTS, freezer_limit: String(DEFAULTS.freezer_limit) });
  const [yaml, setYaml] = useState<string | null>(null);
  const loaded = settings.data !== undefined;

  useEffect(() => {
    const saved = settings.data?.home_assistant;
    if (saved) setForm((current) => ({ ...current, ...JSON.parse(saved), freezer_limit: String(JSON.parse(saved).freezer_limit) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setYaml(null);
  };

  async function create() {
    try {
      const { home_assistant: _own, ...others } = JSON.parse(settings.data?.features ?? '{}');
      await save.mutateAsync({
        features: JSON.stringify({ ...others, home_assistant: true }),
        home_assistant: JSON.stringify({ ...form, freezer_limit: Number(form.freezer_limit.replace(',', '.')) }),
      });
      const response = await fetch(`/api/ha/package?origin=${encodeURIComponent(window.location.origin)}`);
      if (!response.ok) throw new Error('Die Paketdatei ließ sich nicht erzeugen');
      setYaml(await response.text());
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Speichern fehlgeschlagen');
    }
  }

  async function turnOff() {
    await save.mutateAsync({ features: JSON.stringify({ ...JSON.parse(settings.data?.features ?? '{}'), home_assistant: false }) });
    setYaml(null);
    toast.notify('Home Assistant ausgeschaltet');
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.notify('Kopiert');
    } catch {
      toast.warn('Kopieren geht hier nicht. Bitte herunterladen.');
    }
  }

  return (
    <Layout title="Home Assistant" subtitle={features.home_assistant ? 'Eingeschaltet' : 'Ausgeschaltet'} leading={<BackButton />}>
      <div className="stack">
        <p className="secondary">
          Home Assistant bekommt Sensoren für Abgelaufenes, bald Fälliges und die Einkaufsliste. Den Rest wählst du hier:
        </p>

        <Switch checked={form.push} onChange={(value) => set('push', value)} label="Morgens melden, was bald abläuft" hint="Mit Rezeptvorschlag, wenn Mealie verbunden ist." />
        {form.push ? (
          <Field label="Uhrzeit" htmlFor="ha-time">
            <input id="ha-time" type="time" className="input" value={form.push_time} onChange={(event) => set('push_time', event.target.value)} />
          </Field>
        ) : null}

        <Switch checked={form.freezer} onChange={(value) => set('freezer', value)} label="Alarm, wenn das Gefrierfach zu warm wird" hint="Braucht einen Temperatursensor. Die Meldung nennt den Inhalt." />
        {form.freezer ? (
          <div className="field-row">
            <Field label="Sensor" htmlFor="ha-sensor">
              <input id="ha-sensor" className="input" autoCapitalize="none" autoCorrect="off" value={form.freezer_sensor} onChange={(event) => set('freezer_sensor', event.target.value.trim())} />
            </Field>
            <Field label="Wärmer als (°C)" htmlFor="ha-limit">
              <input id="ha-limit" className="input" value={form.freezer_limit} onChange={(event) => set('freezer_limit', event.target.value)} />
            </Field>
          </div>
        ) : null}

        {form.push || form.freezer ? (
          <Field label="Benachrichtigung an" htmlFor="ha-notify" hint="Eine Gruppe oder ein Handy, zum Beispiel notify.mobile_app_iphone">
            <input id="ha-notify" className="input" autoCapitalize="none" autoCorrect="off" value={form.notify} onChange={(event) => set('notify', event.target.value.trim())} />
          </Field>
        ) : null}

        <Switch checked={form.voice} onChange={(value) => set('voice', value)} label="Per Sprache" hint="„Milch ist leer“ bucht eine Packung aus, „Milch ist alle“ den ganzen Rest. Auch „Haben wir noch Butter?“" />

        {save.isError ? <ErrorNotice error={save.error} /> : null}
        <button type="button" className="btn btn--primary btn--block" onClick={() => void create()} disabled={save.isPending || !loaded}>
          Paketdatei erzeugen
        </button>

        {yaml ? (
          <section className="card card--padded stack">
            <h2>So kommt sie in Home Assistant</h2>
            <ol className="steps">
              <li>Datei als <code>/config/packages/warensystem.yaml</code> speichern.</li>
              <li>In der <code>configuration.yaml</code> muss unter <code>homeassistant:</code> stehen: <code>packages: !include_dir_named packages</code></li>
              <li>Konfiguration prüfen und Home Assistant neu starten.</li>
            </ol>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => void copy(yaml)}>Kopieren</button>
              <a className="btn" download="warensystem.yaml" href={`data:text/yaml;charset=utf-8,${encodeURIComponent(yaml)}`}>
                <IconDownload size={18} /> Herunterladen
              </a>
            </div>
            <pre className="code">{yaml}</pre>
          </section>
        ) : null}

        {features.home_assistant ? (
          <button type="button" className="btn btn--danger btn--block" onClick={() => void turnOff()}>Ausschalten</button>
        ) : null}
      </div>
    </Layout>
  );
}
