import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  CheckCheck,
  Copy,
  Download,
  FolderHeart,
  Home,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { Confirm, Modal, useKitchen } from '../components';
import InstallApp from '../InstallApp';
import { errorText, householdAction, membersForHousehold, type Member } from '../lib/backend';
import {
  downloadJSON,
  exportRecipes,
  importRecipes,
  readOldRecipes,
  readRecipeFile,
  type LegacyRead,
} from '../lib/migration';

export default function Profile({
  onLogout,
  onHouseholdChanged,
}: {
  onLogout: () => Promise<void>;
  onHouseholdChanged: () => void;
}) {
  const { household, state, userName, userId, preview, toast, view, sync, dispatch } = useKitchen();
  const [migration, setMigration] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [categories, setCategories] = useState<'shoppingCategories' | 'recipeCategories' | null>(
    null,
  );
  const [values, setValues] = useState('');
  const [busy, setBusy] = useState(false);
  async function backup() {
    setBusy(true);
    try {
      await exportRecipes(state.recipes);
      toast('Rezeptsicherung mit Bildern heruntergeladen');
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ZUSAMMEN WIRD’S LECKERER.</span>
          <h1>
            Eure kleine Küche<span className="coral">.</span>
          </h1>
          <p>Ein Zuhause für eure Listen, Pläne und Lieblingsgerichte.</p>
        </div>
        <span className="avatar large">{userName.slice(0, 1).toUpperCase()}</span>
      </div>
      {preview && (
        <div className="notice">
          <strong>Du schaust dich gerade um.</strong>
          <span>
            Diese Vorschau bleibt auf diesem Gerät. Mit einem Konto startet ihr euren eigenen
            gemeinsamen Haushalt.
          </span>
          <button className="text-button" onClick={() => void onLogout()}>
            Konto anlegen <ArrowRight size={16} />
          </button>
        </div>
      )}
      <div className="profile-grid">
        <section className="card profile-card">
          <div className="profile-title">
            <span className="stat-icon sage">
              <Home size={22} />
            </span>
            <div>
              <span className="eyebrow">DEIN HAUSHALT</span>
              <h2>{household.name}</h2>
            </div>
          </div>
          <div className="setting-row">
            <div>
              <strong>{userName}</strong>
              <small>
                {household.owner_id === userId ? 'Haushalt gegründet · Verwaltung' : 'Mit dabei'}
              </small>
            </div>
            <ShieldCheck size={21} />
          </div>
          <div className="invite-box">
            <span>
              <KeyRound size={16} />
              Einladungscode
            </span>
            <strong>
              {preview ? 'VORSCHAU' : household.invite_code.match(/.{1,4}/g)?.join(' ')}
            </strong>
            <p>
              Teile den Code persönlich mit den Menschen, mit denen du einkaufen und kochen
              möchtest.
            </p>
            <button
              className="button secondary full"
              disabled={preview}
              onClick={() =>
                void navigator.clipboard
                  .writeText(household.invite_code)
                  .then(() => toast('Einladungscode kopiert'))
                  .catch(() =>
                    toast(
                      'Kopieren nicht möglich. Du kannst den angezeigten Code markieren.',
                      true,
                    ),
                  )
              }
            >
              <Copy size={16} />
              Code kopieren
            </button>
          </div>
          <button
            className="setting-row full clickable"
            disabled={preview}
            onClick={() =>
              void membersForHousehold(household.id)
                .then(setMembers)
                .catch((e) => toast(errorText(e), true))
            }
          >
            <span>
              <Users size={18} />
              Mitglieder ansehen
            </span>
            <ArrowRight size={17} />
          </button>
        </section>
        <section className="card import-callout">
          <span className="import-art">
            📒<i>↗</i>
          </span>
          <span className="eyebrow">ALTE SCHÄTZE. NEUES ZUHAUSE.</span>
          <h2>Deine Rezepte ziehen mit.</h2>
          <p>
            Alle Lieblingsgerichte aus deiner bisherigen App – mit Bildern, Zutaten, Zubereitung und
            persönlichen Notizen.
          </p>
          <button className="button" onClick={() => setMigration(true)}>
            <ArrowDownToLine size={17} />
            Bisherige Rezepte übernehmen
          </button>
          <small>
            <ShieldCheck size={14} />
            Deine bisherige App bleibt erhalten.
          </small>
        </section>
      </div>
      <div className="profile-grid">
        <section className="card profile-card">
          <h2>So sortiert ihr euch</h2>
          <p className="muted">
            Eure Einkaufsliste folgt eurem Kaufland-Laufweg mit 18 Stationen. Alle Stationen und
            Artikelzuordnungen findet ihr direkt auf dem Einkaufszettel. Eure Kategorien bleiben
            zusätzlich erhalten.
          </p>
          {(['shoppingCategories', 'recipeCategories'] as const).map((kind) => (
            <button
              className="setting-row full clickable"
              key={kind}
              onClick={() => {
                setCategories(kind);
                setValues(state[kind].filter((c) => c !== 'Sonstiges').join('\n'));
              }}
            >
              <div>
                <strong>
                  {kind === 'shoppingCategories' ? 'Einkaufskategorien' : 'Rezeptkategorien'}
                </strong>
                <small>{state[kind].length} Kategorien</small>
              </div>
              <ArrowRight size={18} />
            </button>
          ))}
        </section>
        <section className="card profile-card">
          <h2>Alles gut aufgehoben</h2>
          <div className="install-profile">
            <InstallApp />
            <p className="muted">MampfZettel mit eigenem Symbol direkt vom Homescreen starten.</p>
          </div>
          <button
            className="setting-row full clickable"
            disabled={busy || !state.recipes.length}
            onClick={() => void backup()}
          >
            <span>
              <Download size={18} />
              {busy ? 'Bilder werden gesichert …' : 'Rezepte mit Bildern sichern'}
            </span>
            <ArrowRight size={17} />
          </button>
          <button className="setting-row full clickable" onClick={() => void sync.refresh()}>
            <div>
              <strong>
                <RefreshCw size={17} />
                Synchronisation
              </strong>
              <small>
                {preview
                  ? 'Vorschau · nur auf diesem Gerät'
                  : view.pending
                    ? `${view.pending} Änderung(en) warten`
                    : 'Alle Änderungen übertragen'}
              </small>
            </div>
            <CheckCheck size={20} />
          </button>
          <button
            className="setting-row full clickable"
            onClick={() => void onLogout().catch((e) => toast(errorText(e), true))}
          >
            <span>
              <LogOut size={18} />
              {preview ? 'Vorschau verlassen' : 'Abmelden'}
            </span>
            <ArrowRight size={17} />
          </button>
          {!preview && (
            <button className="text-button destructive" onClick={() => setLeaving(true)}>
              Haushalt verlassen
            </button>
          )}
        </section>
      </div>
      <p className="page-footnote">MampfZettel · Mit einer Prise Ordnung und ganz viel Appetit.</p>
      {migration && <Migration onClose={() => setMigration(false)} />}
      {members && (
        <Modal title="Gemeinsam am Tisch" onClose={() => setMembers(null)}>
          <div className="modal-body">
            {members.map((m) => (
              <div className="setting-row" key={m.user_id}>
                <span className="avatar">{m.display_name.slice(0, 1).toUpperCase()}</span>
                <div className="grow">
                  <strong>{m.display_name}</strong>
                  <small>{m.role === 'owner' ? 'Verwaltung' : 'Mitglied'}</small>
                </div>
                {m.user_id === userId && <span className="pill">Du</span>}
              </div>
            ))}
          </div>
        </Modal>
      )}
      {categories && (
        <Modal
          title={categories === 'shoppingCategories' ? 'Einkaufskategorien' : 'Rezeptkategorien'}
          onClose={() => setCategories(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await dispatch(
                { type: 'categories', kind: categories, values: values.split('\n').slice(0, 40) },
                'Kategorien gespeichert',
              );
              setCategories(null);
            }}
          >
            <div className="modal-body stack">
              <p>
                Eine Kategorie pro Zeile. „Sonstiges“ bleibt immer dabei. Vorhandene Artikel und
                Rezepte behalten ihre bisherige Kategorie.
              </p>
              <label>
                Eure Kategorien
                <textarea
                  value={values}
                  onChange={(e) => setValues(e.target.value)}
                  rows={9}
                  maxLength={2000}
                />
              </label>
            </div>
            <footer className="modal-footer">
              <button className="button">Speichern</button>
            </footer>
          </form>
        </Modal>
      )}
      {leaving && (
        <Confirm
          title="Haushalt verlassen?"
          label="Haushalt verlassen"
          onClose={() => setLeaving(false)}
          onConfirm={async () => {
            if (view.pending) throw new Error('Bitte warte, bis alle Änderungen übertragen sind.');
            await householdAction('leave_household');
            onHouseholdChanged();
          }}
        >
          Du verlierst den Zugriff auf die gemeinsamen Daten. Falls du die Verwaltung hast,
          übernimmt das nächste Mitglied. Als letzte Person bleibst du im Haushalt, damit keine
          Rezepte verloren gehen.
        </Confirm>
      )}
    </>
  );
}
function Migration({ onClose }: { onClose: () => void }) {
  const { state, household, preview, sync, toast } = useKitchen();
  const [source, setSource] = useState<'old' | 'file'>('old');
  const [method, setMethod] = useState<'google' | 'password'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [oldHousehold, setOldHousehold] = useState('');
  const [read, setRead] = useState<LegacyRead | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{ done: number; name: string } | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof importRecipes>> | null>(null);
  const duplicates =
    read?.records.filter((record) =>
      state.recipes.some((r) => r.sourceKey === record.recipe.sourceKey),
    ).length ?? 0;
  async function load() {
    setBusy(true);
    setError('');
    try {
      setRead(await readOldRecipes(method, email, password, oldHousehold));
      setPassword('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function transfer() {
    if (!read) return;
    setBusy(true);
    setError('');
    try {
      const report = await importRecipes(
        read.records,
        sync.state,
        household.id,
        preview,
        sync,
        (done, name) => setProgress({ done, name }),
      );
      setResult(report);
      if (!report.failed.length) toast(`${report.imported} Rezepte mit Bildern übernommen`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Deine Rezepte ziehen um"
      wide
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="modal-body stack">
        <div className="migration-intro">
          <span>
            <FolderHeart size={30} />
          </span>
          <div>
            <h3>Deine Lieblingsgerichte bleiben deine Lieblingsgerichte.</h3>
            <p>
              Bilder, Zutaten, Portionen, Schritte, Notizen und Favoriten kommen mit. Wir ändern
              nichts an deiner alten App.
            </p>
          </div>
        </div>
        {preview && (
          <p className="notice compact">
            In der Vorschau werden Rezepte nur auf diesem Gerät gespeichert. Für den Umzug in euren
            gemeinsamen Haushalt zuerst anmelden.
          </p>
        )}
        {!read && (
          <>
            <div className="segmented">
              <button className={source === 'old' ? 'active' : ''} onClick={() => setSource('old')}>
                Aus bisheriger App
              </button>
              <button
                className={source === 'file' ? 'active' : ''}
                onClick={() => setSource('file')}
              >
                Aus Sicherungsdatei
              </button>
            </div>
            {source === 'old' ? (
              <div className="stack">
                <p>
                  Melde dich einmal mit dem Konto deiner bisherigen ShopList-App an. Danach zeigen
                  wir dir zuerst, was übertragen werden kann.
                </p>
                <div className="button-row">
                  <button
                    className={`button secondary ${method === 'google' ? 'selected' : ''}`}
                    onClick={() => setMethod('google')}
                  >
                    Google-Konto
                  </button>
                  <button
                    className={`button secondary ${method === 'password' ? 'selected' : ''}`}
                    onClick={() => setMethod('password')}
                  >
                    E-Mail & Passwort
                  </button>
                </div>
                {method === 'password' && (
                  <>
                    <label>
                      Alte E-Mail-Adresse
                      <input
                        type="email"
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    <label>
                      Altes Passwort
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                  </>
                )}
                <details>
                  <summary>Die alte Haushalts-ID selbst angeben</summary>
                  <label>
                    Haushalts-ID aus dem alten Profil
                    <input value={oldHousehold} onChange={(e) => setOldHousehold(e.target.value)} />
                  </label>
                </details>
                <button
                  className="button"
                  disabled={busy || (method === 'password' && (!email || !password))}
                  onClick={() => void load()}
                >
                  {busy ? 'Rezepte werden gelesen …' : 'Anmelden & Rezepte ansehen'}
                  <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <label className="upload-zone">
                <Upload size={30} />
                <strong>Rezeptsicherung auswählen</strong>
                <span>JSON-Datei, einschließlich eingebetteter Bilder · bis 50 MB</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  disabled={busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setError('');
                    try {
                      if (file.size > 50 * 1024 * 1024)
                        throw new Error('Die Datei darf höchstens 50 MB groß sein.');
                      setRead({
                        householdId: 'backup',
                        records: readRecipeFile(JSON.parse(await file.text())),
                      });
                    } catch (error) {
                      setError(errorText(error));
                    }
                  }}
                />
              </label>
            )}
          </>
        )}
        {read && !result && (
          <>
            <div className="migration-summary">
              <div>
                <strong>{read.records.length}</strong>
                <span>Rezepte gefunden</span>
              </div>
              <div>
                <strong>{read.records.filter((r) => r.recipe.image).length}</strong>
                <span>mit Rezeptbild</span>
              </div>
              <div>
                <strong>{duplicates}</strong>
                <span>schon übernommen</span>
              </div>
            </div>
            <div className="migration-recipe-list">
              {read.records.map((record) => (
                <div key={record.id}>
                  <span>{record.recipe.image ? '📷' : '🍽️'}</span>
                  <strong>{record.recipe.name}</strong>
                  <small>
                    {record.recipe.ingredients.length} Zutaten · {record.recipe.servings} Portionen
                  </small>
                </div>
              ))}
            </div>
            <div className="notice compact">
              <ShieldCheck size={20} />
              <span>
                Ziel: <strong>{household.name}</strong>. Bereits übernommene Rezepte werden
                übersprungen. Falls ein Bild nicht geladen werden kann, melden wir das Rezept als
                fehlgeschlagen.
              </span>
            </div>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                downloadJSON(
                  {
                    app: 'ShopList-Sicherung',
                    exportedAt: new Date().toISOString(),
                    recipes: read.records.map((record) => ({ id: record.id, ...record.raw })),
                  },
                  'shoplist-rezepte-vor-dem-umzug.json',
                )
              }
            >
              <Download size={17} />
              Zuerst eine Original-Sicherung herunterladen
            </button>
            <button
              className="button"
              disabled={busy || !read.records.length}
              onClick={() => void transfer()}
            >
              <ArrowDownToLine size={18} />
              {busy
                ? 'Übertragung läuft …'
                : `${read.records.length - duplicates} Rezepte mit Bildern übernehmen`}
            </button>
          </>
        )}
        {busy && progress && read && (
          <div className="import-progress">
            <progress value={progress.done} max={read.records.length} />
            <span>
              {progress.done} / {read.records.length} · {progress.name}
            </span>
          </div>
        )}
        {result && (
          <div className="import-result">
            <span className="success-check">
              <Check size={28} />
            </span>
            <h3>
              {result.failed.length
                ? 'Ein Teil braucht noch einen zweiten Anlauf.'
                : 'Willkommen im neuen Kochbuch!'}
            </h3>
            <p>
              {result.imported} Rezepte übernommen · {result.skipped} bereits vorhanden ·{' '}
              {result.failed.length} fehlgeschlagen
            </p>
            {result.failed.map((item, i) => (
              <p className="error" key={i}>
                <strong>{item.name}</strong>
                <br />
                {item.error}
              </p>
            ))}
            {result.failed.length > 0 && (
              <button
                className="button secondary"
                onClick={() => {
                  setResult(null);
                  setProgress(null);
                }}
              >
                Erneut versuchen
              </button>
            )}
            <button className="button" onClick={onClose}>
              <CheckCheck size={17} />
              Fertig
            </button>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
