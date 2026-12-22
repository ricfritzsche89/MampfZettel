import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChefHat,
  CloudCheck,
  Download,
  Home,
  Leaf,
  LoaderCircle,
  LogOut,
  Menu,
  RefreshCw,
  ShoppingBasket,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { Brand, KitchenContext, Modal, type Page } from './components';
import { emptyKitchen, type Action } from './domain';
import { demoKitchen } from './demo';
import {
  errorText,
  householdAction,
  householdForUser,
  KitchenSync,
  supabase,
  type Household,
  type SyncView,
} from './lib/backend';
import Shopping from './pages/Shopping';
import Recipes from './pages/Recipes';
import Week from './pages/Week';
import HomePage from './pages/Home';
import Profile from './pages/Profile';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [household, setHousehold] = useState<Household | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [preview, setPreview] = useState(sessionStorage.getItem('mampf-preview') === 'true');
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setError(errorText(error));
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, value) => {
      setSession(value);
      if (!value) {
        setLoading(false);
        setHousehold(null);
      }
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!session || preview) return;
    let active = true;
    setLoading(true);
    setError('');
    void householdForUser(session.user.id)
      .then((house) => {
        if (active) setHousehold(house);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, preview, refresh]);
  const logout = async () => {
    if (preview) {
      sessionStorage.removeItem('mampf-preview');
      setPreview(false);
      return;
    }
    const { error } = await supabase!.auth.signOut();
    if (error) throw error;
  };
  const name =
    session?.user.user_metadata?.display_name || session?.user.email?.split('@')[0] || 'Mampf-Fan';
  if (loading && !preview)
    return (
      <div className="loading-screen">
        <Brand />
        <LoaderCircle className="spin" size={27} />
        <p>Wir decken schon mal den Tisch …</p>
      </div>
    );
  if (preview)
    return (
      <KitchenApp
        userId="preview"
        userName="Alex"
        household={{
          id: 'preview',
          name: 'Die Probierküche',
          owner_id: 'preview',
          invite_code: '',
        }}
        preview
        onLogout={logout}
        onHouseholdChanged={() => {}}
      />
    );
  if (!session)
    return (
      <AuthPage
        onPreview={() => {
          sessionStorage.setItem('mampf-preview', 'true');
          setPreview(true);
        }}
        initialError={error}
      />
    );
  if (recovery) return <PasswordRecovery onDone={() => setRecovery(false)} />;
  if (error)
    return (
      <div className="setup-page">
        <Brand />
        <section className="card stack">
          <h1>Die Küche ist gerade nicht erreichbar.</h1>
          <p className="error" role="alert">
            {error}
          </p>
          <button className="button" onClick={() => setRefresh((n) => n + 1)}>
            <RefreshCw size={17} />
            Erneut versuchen
          </button>
          <button className="button secondary" onClick={() => void logout()}>
            Abmelden
          </button>
        </section>
      </div>
    );
  if (!household)
    return (
      <HouseholdSetup name={name} onReady={() => setRefresh((n) => n + 1)} onLogout={logout} />
    );
  return (
    <KitchenApp
      key={`${session.user.id}:${household.id}`}
      userId={session.user.id}
      userName={name}
      household={household}
      preview={false}
      onLogout={logout}
      onHouseholdChanged={() => setRefresh((n) => n + 1)}
    />
  );
}

function AuthPage({ onPreview, initialError }: { onPreview: () => void; initialError: string }) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState('');
  const redirect = `${window.location.origin}${import.meta.env.BASE_URL}`;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: redirect },
        });
        if (error) throw error;
        if (!data.session)
          setNotice(
            'Schau in dein E-Mail-Postfach und bestätige dein neues Konto. Danach kannst du dich anmelden.',
          );
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: redirect,
        });
        if (error) throw error;
        setNotice(
          'Wenn es ein Konto für diese Adresse gibt, erhältst du eine E-Mail zum Zurücksetzen.',
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (e) {
      const text = errorText(e);
      setError(
        /invalid login credentials/i.test(text)
          ? 'E-Mail oder Passwort stimmen nicht. Bitte noch einmal prüfen.'
          : /email not confirmed/i.test(text)
            ? 'Bitte bestätige zuerst deine E-Mail-Adresse.'
            : text,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <Brand />
        <div>
          <span className="eyebrow">FÜR DEN HUNGER. UND FÜREINANDER.</span>
          <h1>
            Weniger Zettelchaos.
            <br />
            Mehr <em>Mmmh.</em>
          </h1>
          <p>
            Euer gemeinsamer Ort für Einkaufslisten, Lieblingsrezepte und die schönste Frage des
            Tages: Was essen wir?
          </p>
          <div className="auth-note">
            <span>🥕</span>
            <strong>
              Eine Prise gemeinsam.<small>Schmeckt einfach besser.</small>
            </strong>
          </div>
        </div>
        <footer>
          <Leaf size={17} />
          Eine gute Idee für euren Alltag.
        </footer>
        <span className="auth-decor" aria-hidden="true">
          ✳
        </span>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <div className="auth-form">
          <span className="pill sage">
            <ChefHat size={15} />
            WILLKOMMEN AM TISCH
          </span>
          <h2>
            {mode === 'register'
              ? 'Ein Platz für dich.'
              : mode === 'reset'
                ? 'Passwort vergessen?'
                : 'Schön, dich zu sehen.'}
          </h2>
          <p>
            {mode === 'register'
              ? 'Erstelle dein Konto und gründe eure gemeinsame Küche.'
              : mode === 'reset'
                ? 'Wir schicken dir einen Link für ein neues Passwort.'
                : 'Melde dich an. Dein Zettel wartet schon.'}
          </p>
          {!supabase && (
            <div className="notice compact">
              Der gemeinsame Bereich wird gerade eingerichtet. In der Vorschau kannst du dich schon
              umsehen.
            </div>
          )}
          <form className="stack" onSubmit={submit}>
            {mode === 'register' && (
              <label>
                Wie dürfen wir dich nennen?
                <input
                  autoComplete="given-name"
                  placeholder="Dein Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={70}
                  disabled={!supabase}
                />
              </label>
            )}
            <label>
              E-Mail-Adresse
              <input
                type="email"
                autoComplete="email"
                placeholder="du@zuhause.de"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={!supabase}
              />
            </label>
            {mode !== 'reset' && (
              <label>
                Passwort
                <input
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  placeholder="Mindestens 8 Zeichen"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={!supabase}
                />
              </label>
            )}
            {mode === 'login' && (
              <button
                className="text-button align-end"
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError('');
                  setNotice('');
                }}
              >
                Passwort vergessen?
              </button>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="success-notice" role="status">
                {notice}
              </p>
            )}
            <button className="button full" disabled={busy || !supabase}>
              {busy && <LoaderCircle className="spin" size={17} />}
              {mode === 'register'
                ? 'Konto erstellen'
                : mode === 'reset'
                  ? 'Link anfordern'
                  : 'Ab in die Küche'}
              <ArrowRight size={17} />
            </button>
          </form>
          {mode !== 'reset' && import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true' && (
            <>
              <div className="divider">
                <span>oder</span>
              </div>
              <button
                className="button secondary full"
                disabled={busy || !supabase}
                onClick={async () => {
                  const result = await supabase!.auth.signInWithOAuth({
                    provider: 'google',
                    options: { redirectTo: redirect },
                  });
                  if (result.error) setError(errorText(result.error));
                }}
              >
                <span className="google-g">G</span>Mit Google weiter
              </button>
            </>
          )}
          <p className="auth-switch">
            {mode === 'login' ? 'Noch keinen Platz am Tisch?' : 'Du hast schon ein Konto?'}{' '}
            <button
              className="text-button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
                setNotice('');
              }}
            >
              {mode === 'login' ? 'Jetzt registrieren' : 'Zur Anmeldung'}
            </button>
          </p>
          <button className="preview-button" onClick={onPreview}>
            Erst mal unverbindlich umsehen <ArrowRight size={15} />
          </button>
        </div>
        <span className="auth-bottom-note">Einkaufen. Kochen. Gemeinsam genießen.</span>
      </section>
    </div>
  );
}
function PasswordRecovery({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="setup-page">
      <Brand />
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const { error } = await supabase!.auth.updateUser({ password });
          if (error) setError(errorText(error));
          else onDone();
          setBusy(false);
        }}
      >
        <h1>Ein frisches Passwort.</h1>
        <label>
          Neues Passwort
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={busy}>
          Passwort speichern
        </button>
      </form>
    </div>
  );
}
function HouseholdSetup({
  name,
  onReady,
  onLogout,
}: {
  name: string;
  onReady: () => void;
  onLogout: () => Promise<void>;
}) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="setup-page">
      <Brand />
      <div className="setup-intro">
        <span className="setup-emoji">🏡</span>
        <span className="eyebrow">HALLO {name.toUpperCase()}!</span>
        <h1>Wo wird gemampft?</h1>
        <p>Gründe euren Haushalt oder setz dich mit einem Einladungscode dazu.</p>
      </div>
      <section className="card stack">
        <div className="segmented">
          <button
            className={mode === 'create' ? 'active' : ''}
            onClick={() => {
              setMode('create');
              setValue('');
            }}
          >
            Haushalt gründen
          </button>
          <button
            className={mode === 'join' ? 'active' : ''}
            onClick={() => {
              setMode('join');
              setValue('');
            }}
          >
            Mit an den Tisch
          </button>
        </div>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              await householdAction(
                mode === 'create' ? 'create_household' : 'join_household',
                mode === 'create'
                  ? { p_name: value.trim(), p_display_name: name }
                  : { p_code: value.trim(), p_display_name: name },
              );
              onReady();
            } catch (e) {
              setError(errorText(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            {mode === 'create' ? 'Wie heißt eure Küche?' : 'Euer Einladungscode'}
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={mode === 'create' ? 'z. B. Die Küchenbande' : 'XXXX XXXX XXXX'}
              required
              maxLength={80}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button full" disabled={busy}>
            {busy && <LoaderCircle className="spin" size={17} />}
            {mode === 'create' ? 'Unsere Küche eröffnen' : 'Haushalt beitreten'}
            <ArrowRight size={17} />
          </button>
        </form>
      </section>
      <button className="text-button muted" onClick={() => void onLogout()}>
        <ArrowLeft size={16} />
        Abmelden
      </button>
    </div>
  );
}

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
function KitchenApp({
  household,
  userId,
  userName,
  preview,
  onLogout,
  onHouseholdChanged,
}: {
  household: Household;
  userId: string;
  userName: string;
  preview: boolean;
  onLogout: () => Promise<void>;
  onHouseholdChanged: () => void;
}) {
  const [page, setPage] = useState<Page>('home');
  const [view, setView] = useState<SyncView>({
    state: emptyKitchen(),
    pending: 0,
    busy: false,
    error: '',
  });
  const [engine, setEngine] = useState<KitchenSync | null>(null);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [update, setUpdate] = useState(false);
  const [updateWorker, setUpdateWorker] = useState<((reload?: boolean) => Promise<void>) | null>(
    null,
  );
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const toast = (text: string, error = false) => {
    setMessage({ text, error });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), error ? 9000 : 4000);
  };
  useEffect(() => {
    const sync = new KitchenSync(
      household.id,
      userId,
      (value) => {
        setView(value);
        setReady(true);
      },
      preview,
    );
    setEngine(sync);
    void sync
      .start(preview ? demoKitchen() : undefined)
      .catch((error) => toast(errorText(error), true));
    return () => {
      sync.close();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [household.id, userId, preview]);
  useEffect(() => {
    const connect = () => setOnline(navigator.onLine);
    window.addEventListener('online', connect);
    window.addEventListener('offline', connect);
    const prompt = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', prompt);
    const updater = registerSW({
      onNeedRefresh() {
        setUpdate(true);
      },
    });
    setUpdateWorker(() => updater);
    return () => {
      window.removeEventListener('online', connect);
      window.removeEventListener('offline', connect);
      window.removeEventListener('beforeinstallprompt', prompt);
    };
  }, []);
  const navigate = (next: Page) => {
    setPage(next);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const dispatch = (action: Action, success?: string) => {
    const promise = engine!.dispatch(action);
    void promise
      .then(() => {
        if (success) toast(success);
      })
      .catch((error) => toast(errorText(error), true));
    return promise;
  };
  const logout = async () => {
    if (view.pending)
      throw new Error('Bitte warte mit dem Abmelden, bis alle Änderungen übertragen sind.');
    await onLogout();
  };
  const nav = [
    { id: 'home', title: 'Übersicht', icon: Home },
    { id: 'shopping', title: 'Einkaufszettel', short: 'Einkauf', icon: ShoppingBasket },
    { id: 'recipes', title: 'Kochbuch', icon: BookOpen },
    { id: 'week', title: 'Wochenplan', short: 'Woche', icon: CalendarDays },
    { id: 'profile', title: 'Unser Haushalt', short: 'Haushalt', icon: Users },
  ] as const;
  const status = preview
    ? 'Vorschau · lokal'
    : !online
      ? 'Offline · lokal gespeichert'
      : view.error
        ? 'Synchronisation pausiert'
        : view.pending
          ? `${view.pending} Änderung(en) warten`
          : 'Alles auf dem neuesten Stand';
  if (!ready || !engine)
    return (
      <div className="loading-screen">
        <Brand />
        <LoaderCircle className="spin" />
        <p>Deine Küche wird geöffnet …</p>
      </div>
    );
  return (
    <KitchenContext
      value={{
        state: view.state,
        household,
        userName,
        userId,
        preview,
        view,
        sync: engine,
        navigate,
        dispatch,
        toast,
      }}
    >
      <div className="app-layout">
        <aside className="sidebar">
          <Brand />
          <span className="sidebar-tagline">Weniger Chaos. Mehr Mampf.</span>
          <div className="household-label">
            <span className="avatar">{household.name.slice(0, 1)}</span>
            <div>
              <small>UNSERE KÜCHE</small>
              <strong>{household.name}</strong>
            </div>
          </div>
          <nav aria-label="Hauptnavigation">
            {nav.map((item) => (
              <button
                key={item.id}
                className={page === item.id ? 'active' : ''}
                onClick={() => navigate(item.id)}
                aria-current={page === item.id ? 'page' : undefined}
              >
                <item.icon size={20} />
                <span>{item.title}</span>
                {item.id === 'shopping' && (
                  <b>{view.state.shopping.filter((i) => !i.bought).length}</b>
                )}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-note">
              <span>🥄</span>
              <p>
                Gemeinsam schmeckt’s
                <br />
                <em>einfach besser.</em>
              </p>
            </div>
            <button className="sidebar-user" onClick={() => navigate('profile')}>
              <span className="avatar">{userName.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{userName}</strong>
                <small>{preview ? 'In der Probierküche' : 'Schön, dass du da bist'}</small>
              </div>
              <ArrowRight size={16} />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <div className="desktop-breadcrumb">
              Unsere Küche <span>/</span>
              <strong>{nav.find((item) => item.id === page)?.title}</strong>
            </div>
            <div className="mobile-brand">
              <Brand small />
            </div>
            <div className="topbar-actions">
              <button
                className={`sync-status ${view.error ? 'has-error' : ''}`}
                onClick={() => void engine.refresh()}
                title={status}
                aria-label={status}
              >
                {!online ? (
                  <WifiOff size={16} />
                ) : view.busy ? (
                  <RefreshCw size={16} className="spin" />
                ) : (
                  <CloudCheck size={16} />
                )}
                <span>{status}</span>
              </button>
              {install && (
                <button
                  className="button small secondary install-button"
                  onClick={async () => {
                    await install.prompt();
                    await install.userChoice;
                    setInstall(null);
                  }}
                >
                  <Download size={15} />
                  App installieren
                </button>
              )}
              <button
                className="topbar-avatar avatar"
                aria-label="Profil öffnen"
                onClick={() => navigate('profile')}
              >
                {userName.slice(0, 1).toUpperCase()}
              </button>
              <button
                className="mobile-menu-button icon-button"
                aria-label="Menü öffnen"
                onClick={() => setMobileMenu(true)}
              >
                <Menu size={20} />
              </button>
            </div>
          </header>
          {preview && (
            <div className="preview-banner">
              <span>
                <span className="live-dot" />
                Probierküche – Beispieldaten auf diesem Gerät
              </span>
              <button onClick={() => void onLogout()}>
                Eigene Küche eröffnen <ArrowRight size={14} />
              </button>
            </div>
          )}
          {!online && (
            <div className="offline-banner">
              <WifiOff size={16} />
              Offline: Änderungen bleiben auf diesem Gerät und werden später übertragen. Neue Bilder
              benötigen Internet.
            </div>
          )}
          {view.error && (
            <div className="sync-error" role="alert">
              <span>{view.error}</span>
              <button onClick={() => void engine.refresh()}>Erneut versuchen</button>
            </div>
          )}
          {update && (
            <div className="update-banner">
              <span>
                Frisch aus dem Ofen: Eine neue Version ist da. Speichere zuerst offene Formulare.
              </span>
              <button onClick={() => void updateWorker?.(true)}>Jetzt aktualisieren</button>
            </div>
          )}
          <main id="main-content" className={`page page-${page}`}>
            {page === 'home' ? (
              <HomePage />
            ) : page === 'shopping' ? (
              <Shopping />
            ) : page === 'recipes' ? (
              <Recipes />
            ) : page === 'week' ? (
              <Week />
            ) : (
              <Profile onLogout={logout} onHouseholdChanged={onHouseholdChanged} />
            )}
          </main>
        </div>
        <nav className="bottom-nav" aria-label="Mobile Hauptnavigation">
          {nav.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? 'active' : ''}
              onClick={() => navigate(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
            >
              <item.icon size={21} />
              <span>{'short' in item ? item.short : item.title}</span>
            </button>
          ))}
        </nav>
        {message && (
          <div
            className={`toast ${message.error ? 'toast-error' : ''}`}
            role={message.error ? 'alert' : 'status'}
          >
            <span>{message.error ? '!' : <Check size={17} />}</span>
            {message.text}
            <button aria-label="Meldung schließen" onClick={() => setMessage(null)}>
              <X size={15} />
            </button>
          </div>
        )}
        {mobileMenu && (
          <Modal title="Eure Küche" onClose={() => setMobileMenu(false)}>
            <div className="modal-body stack">
              <p>{status}</p>
              {install && (
                <button
                  className="button secondary"
                  onClick={async () => {
                    await install.prompt();
                    setInstall(null);
                    setMobileMenu(false);
                  }}
                >
                  <Download size={17} />
                  App installieren
                </button>
              )}
              <button
                className="button secondary"
                onClick={() => void logout().catch((e) => toast(errorText(e), true))}
              >
                <LogOut size={17} />
                {preview ? 'Vorschau verlassen' : 'Abmelden'}
              </button>
            </div>
          </Modal>
        )}
      </div>
    </KitchenContext>
  );
}
