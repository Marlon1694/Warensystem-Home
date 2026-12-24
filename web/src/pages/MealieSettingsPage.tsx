import { useEffect, useState } from 'react';
import { BackButton } from '../components/BackButton';
import { Layout } from '../components/Layout';
import { Switch } from '../components/Switch';
import { ErrorNotice, Field, ListSkeleton } from '../components/ui';
import { useToast } from '../components/Toast';
import { useForgetMealie, useMealieConfig, useSaveMealieConfig } from '../api/hooks';

export function MealieSettingsPage() {
  const config = useMealieConfig();
  const save = useSaveMealieConfig();
  const forget = useForgetMealie();
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [list, setList] = useState('');
  const [sync, setSync] = useState(false);
  const loaded = config.data !== undefined;

  useEffect(() => {
    if (!config.data) return;
    setUrl(config.data.url);
    setList(config.data.list);
    setSync(config.data.sync);
    // Nur beim ersten Laden – danach gehört das Formular dem Menschen davor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (!config.data) return <Layout title="Mealie" leading={<BackButton />}>{config.isError ? <ErrorNotice error={config.error} /> : <ListSkeleton />}</Layout>;

  const connected = config.data.enabled && config.data.has_token;
  const lists = save.data?.connection?.lists ?? [];

  function submit() {
    save.mutate(
      { url, list, sync, enabled: true, ...(token ? { token } : {}) },
      { onSuccess: (result) => { setToken(''); toast.notify(`Verbunden: ${result.connection?.recipes ?? 0} Rezepte`); } },
    );
  }

  function disconnect() {
    if (!window.confirm('Verbindung trennen? Adresse und Token werden gelöscht, deine Zuordnungen bleiben.')) return;
    forget.mutate(undefined, { onSuccess: () => { setUrl(''); setToken(''); setSync(false); save.reset(); toast.notify('Mealie getrennt'); } });
  }

  return (
    <Layout title="Mealie" subtitle={connected ? 'Verbunden' : 'Nicht verbunden'} leading={<BackButton />}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <Field label="Adresse" htmlFor="mealie-url">
          <input id="mealie-url" className="input" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="http://192.168.2.10:9925" value={url} onChange={(event) => setUrl(event.target.value)} />
        </Field>
        <Field label="API-Token" htmlFor="mealie-token" hint="In Mealie: Profil → API-Tokens verwalten. Es bleibt auf deinem Server.">
          <input id="mealie-token" className="input" type="password" autoComplete="off" placeholder={config.data.has_token ? 'Gespeichert' : ''} value={token} onChange={(event) => setToken(event.target.value)} />
        </Field>

        <Switch
          checked={sync}
          onChange={setSync}
          label="Einkaufslisten abgleichen"
          hint="Beide Listen bleiben gleich: hier Abgehaktes ist auch in Mealie abgehakt, und umgekehrt."
        />
        <Field label="Liste in Mealie" htmlFor="mealie-list" hint="Dorthin gehen auch fehlende Zutaten aus dem Wochenplan, solange der Abgleich an ist.">
          <input id="mealie-list" className="input" list="mealie-lists" value={list} onChange={(event) => setList(event.target.value)} />
          <datalist id="mealie-lists">{lists.map((name) => <option key={name} value={name} />)}</datalist>
        </Field>

        {save.isError ? <ErrorNotice error={save.error} /> : null}
        {save.data?.connection ? (
          <p className="notice notice--good">
            Mealie {save.data.connection.version}: {save.data.connection.recipes} Rezepte, Listen: {lists.join(', ') || 'keine'}
          </p>
        ) : null}

        <button type="submit" className="btn btn--primary btn--block" disabled={save.isPending || !url.trim()}>
          {save.isPending ? <span className="spinner" /> : connected ? 'Speichern und prüfen' : 'Verbinden'}
        </button>
        {config.data.has_token || config.data.enabled ? (
          <button type="button" className="btn btn--danger btn--block" onClick={disconnect}>Verbindung trennen</button>
        ) : null}
      </form>
    </Layout>
  );
}
