import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCheck,
  Plus,
  ShoppingBasket,
  Star,
  Trash2,
  Pencil,
  X,
  Maximize2,
  Minimize2,
  Undo2,
} from 'lucide-react';
import {
  addAction,
  amount,
  normalName,
  parseItem,
  uid,
  type Favorite,
  type ShoppingItem,
} from '../domain';
import { Confirm, Empty, Modal, useKitchen } from '../components';
import { articleKey, kauflandStations, shoppingGroups, stationFor } from '../shopping-route';
import './shopping.css';

export default function Shopping() {
  const { state, dispatch, toast, view } = useKitchen();
  const root = useRef<HTMLDivElement>(null);
  const nativeFullscreen = useRef(false);
  const [focus, setFocus] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [working, setWorking] = useState<string[]>([]);
  const [actionError, setActionError] = useState('');
  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement && nativeFullscreen.current) {
        nativeFullscreen.current = false;
        setFocus(false);
      }
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setFocus(false);
    };
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  async function enterFocus() {
    setFocus(true);
    setFilter(-1);
    try {
      if (root.current?.requestFullscreen) {
        await root.current.requestFullscreen();
        nativeFullscreen.current = true;
      }
    } catch {
      /* Full viewport also works in browsers without fullscreen support. */
    }
    root.current?.scrollTo(0, 0);
  }
  async function leaveFocus() {
    setFocus(false);
    if (document.fullscreenElement === root.current) await document.exitFullscreen();
    nativeFullscreen.current = false;
  }
  async function changeItem(id: string, action: Parameters<typeof dispatch>[0], message?: string) {
    if (working.includes(id)) return;
    setWorking((ids) => [...ids, id]);
    setActionError('');
    try {
      await dispatch(action, message);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Änderung konnte nicht gespeichert werden. Bitte erneut versuchen.',
      );
    } finally {
      setWorking((ids) => ids.filter((value) => value !== id));
    }
  }
  const [input, setInput] = useState('');
  const [station, setStation] = useState('auto');
  const [filter, setFilter] = useState(-1);
  const [routeOpen, setRouteOpen] = useState(false);
  const [assign, setAssign] = useState<ShoppingItem | null>(null);
  const [assignment, setAssignment] = useState('auto');
  const [manageFavorites, setManageFavorites] = useState(false);
  const [clear, setClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addError, setAddError] = useState('');
  const [added, setAdded] = useState<{ name: string; station: number } | null>(null);
  const open = state.shopping.filter((i) => !i.bought);
  const bought = state.shopping.filter((i) => i.bought);
  const groups = shoppingGroups(open, state);
  async function add(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    // Read the submitted field directly, including the last mobile keyboard/IME input.
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const text = String(form.get('item') ?? '').trim();
    const selectedStation = String(form.get('station') ?? 'auto');
    setAddError('');
    setAdded(null);
    if (!text) {
      setAddError('Bitte gib einen Artikel ein.');
      return;
    }
    setBusy(true);
    try {
      const item = parseItem(text);
      if (selectedStation !== 'auto')
        await dispatch({
          type: 'shoppingStation',
          name: item.name,
          station: Number(selectedStation),
        });
      await dispatch(addAction([item]));
      setInput('');
      // An old station filter must not silently hide the item just submitted.
      setFilter(-1);
      setAdded({
        name: item.name,
        station: selectedStation === 'auto' ? stationFor(item, state) : Number(selectedStation),
      });
      toast(`${item.name} steht auf deinem Zettel`);
    } catch (error) {
      setAddError(
        error instanceof Error
          ? error.message
          : 'Der Artikel konnte nicht gespeichert werden. Bitte erneut versuchen.',
      );
    } finally {
      setBusy(false);
    }
  }
  function favorite(item: ShoppingItem) {
    const existing = state.favorites.find((f) => normalName(f.name) === normalName(item.name));
    void dispatch(
      existing
        ? { type: 'removeFavorite', id: existing.id }
        : { type: 'favorite', value: { ...item, id: uid() } },
      existing ? 'Aus den Favoriten entfernt' : 'Als Favorit gespeichert',
    );
  }
  return (
    <div ref={root} className={`shopping-content ${focus ? 'shopping-focus' : ''}`}>
      {focus && (
        <header className="shopping-focus-header">
          <div>
            <strong>Einkaufsansicht</strong>
            <span>
              {open.length} offen · {bought.length} erledigt
              {view.pending ? ' · wird gespeichert' : ''}
            </span>
          </div>
          <button className="button secondary" onClick={() => void leaveFocus()}>
            <Minimize2 size={19} />
            Ansicht verlassen
          </button>
        </header>
      )}
      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}
      {focus && view.error && (
        <p className="error" role="alert">
          {view.error} Änderungen bleiben lokal gespeichert.
        </p>
      )}
      <div className="page-heading">
        <div>
          <span className="eyebrow">GUT GEPLANT. SCHNELL ERLEDIGT.</span>
          <h1>
            Auf den Zettel<span className="coral">.</span>
          </h1>
          <p>Euer Kaufland-Laufweg: von Station 1 bis 18, genau in eurer Reihenfolge.</p>
          <button className="text-button" onClick={() => setRouteOpen(true)}>
            Alle 18 Stationen ansehen
          </button>
          <button
            className="button secondary shopping-focus-start"
            onClick={() => void enterFocus()}
          >
            <Maximize2 size={18} />
            Einkaufsansicht
          </button>
        </div>
        <div className="heading-stamp">
          <ShoppingBasket size={26} />
          <strong>{open.length}</strong>
          <span>noch offen</span>
        </div>
      </div>
      <section className="card quick-add">
        <form onSubmit={add}>
          <label className="sr-only" htmlFor="shopping-input">
            Artikel hinzufügen
          </label>
          <Plus size={22} />
          <input
            id="shopping-input"
            name="item"
            required
            enterKeyHint="done"
            autoComplete="off"
            placeholder="Was fehlt? z. B. 500 g Tomaten"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setAddError('');
              setAdded(null);
            }}
            maxLength={150}
          />
          <select
            name="station"
            aria-label="Station für neuen Artikel"
            value={station}
            onChange={(e) => setStation(e.target.value)}
          >
            <option value="auto">Station automatisch</option>
            {kauflandStations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id}. {s.title}
              </option>
            ))}
          </select>
          <button type="submit" className="button" disabled={busy}>
            <Plus size={18} />
            <span>{busy ? 'Wird gespeichert …' : 'Auf den Zettel'}</span>
          </button>
        </form>
        {addError && (
          <p className="error shopping-add-feedback" role="alert">
            {addError} Deine Eingabe bleibt erhalten.
          </p>
        )}
        {added && (
          <div className="success-notice shopping-add-feedback" role="status">
            <span>
              <strong>{added.name}</strong> steht auf deinem Zettel.{' '}
              {added.station
                ? `Station ${added.station}: ${kauflandStations[added.station - 1].title}`
                : 'Unter „Noch zuordnen“ einsortiert.'}
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setFilter(added.station);
                root.current
                  ?.querySelector('.shopping-list')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              Artikel anzeigen
            </button>
          </div>
        )}
      </section>
      <div className="favorites-bar">
        <div className="favorites-label">
          <Star size={16} />
          <span>Geht immer</span>
        </div>
        <div className="favorite-chips">
          {state.favorites.slice(0, 6).map((f) => (
            <button
              key={f.id}
              className="favorite-chip"
              onClick={() =>
                void dispatch(addAction([f], f.category), `${f.name} steht auf dem Zettel`)
              }
            >
              <Plus size={14} />
              {f.name}
            </button>
          ))}
          <button className="text-button muted" onClick={() => setManageFavorites(true)}>
            Verwalten <Pencil size={13} />
          </button>
        </div>
      </div>
      <div className="list-toolbar">
        <div className="tabs-scroll">
          {[{ id: -1, title: 'Alle' }, ...groups].map((c) => (
            <button
              key={c.id}
              className={`filter-chip ${filter === c.id ? 'active' : ''}`}
              onClick={() => setFilter(c.id)}
            >
              {c.id > 0 ? `${c.id}. ` : ''}
              {c.title}
              {c.id === -1 && <span>{open.length}</span>}
            </button>
          ))}
        </div>
      </div>
      <section className="card shopping-list" aria-label="Einkaufsliste" aria-live="polite">
        {open.length === 0 ? (
          <Empty
            icon={<CheckCheck size={36} />}
            title={bought.length ? 'Einkauf fertig!' : 'Alles im Korb!'}
            action={
              bought.length ? (
                <button className="button secondary finish-shopping" onClick={() => setClear(true)}>
                  <Trash2 size={18} />
                  Erledigtes löschen
                </button>
              ) : undefined
            }
          >
            {bought.length
              ? 'Alles abgehakt. Deine erledigten Artikel stehen unten.'
              : 'Zeit für etwas Leckeres. Neue Zutaten kannst du oben hinzufügen.'}
          </Empty>
        ) : (
          groups
            .filter((c) => filter === -1 || c.id === filter)
            .map((c) => {
              const items = c.items;
              if (!items.length) return null;
              return (
                <div className="shopping-group" key={c.id}>
                  <h2>
                    <span className="station-number">{c.id || '?'}</span>
                    {c.title}
                    <span>{items.length}</span>
                  </h2>
                  {items.map((item) => (
                    <div className="shopping-row" key={item.id}>
                      <button
                        className="check-button"
                        aria-label={`${item.name} als gekauft markieren`}
                        disabled={working.includes(item.id)}
                        onClick={() =>
                          void changeItem(item.id, { type: 'bought', id: item.id, value: true })
                        }
                      >
                        <Check size={18} />
                      </button>
                      <div className="shopping-row-name">
                        <strong>{item.name}</strong>
                        <span>{amount(item) || 'nach Bedarf'}</span>
                      </div>
                      <button
                        className="icon-button"
                        aria-label={`${item.name}: Station ändern`}
                        onClick={() => {
                          setAssign(item);
                          setAssignment(
                            state.shoppingStations?.[articleKey(item.name)]?.toString() ?? 'auto',
                          );
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className={`icon-button star-button ${state.favorites.some((f) => normalName(f.name) === normalName(item.name)) ? 'is-favorite' : ''}`}
                        aria-label={`${item.name}: Favorit umschalten`}
                        onClick={() => favorite(item)}
                      >
                        <Star size={18} />
                      </button>
                      <button
                        className="icon-button delete-button"
                        disabled={working.includes(item.id)}
                        aria-label={`${item.name} entfernen`}
                        onClick={() =>
                          void changeItem(
                            item.id,
                            { type: 'remove', ids: [item.id] },
                            `${item.name} gelöscht – unter „Gelöschte Artikel“ wiederherstellbar`,
                          )
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })
        )}
        {open.length > 0 && filter !== -1 && !groups.some((g) => g.id === filter) && (
          <Empty icon={<ShoppingBasket />} title="Hier ist noch Platz">
            An dieser Station stehen gerade keine offenen Artikel. Wähle „Alle“, um weiterzugehen.
          </Empty>
        )}
      </section>
      {bought.length > 0 && (
        <section className="bought-section">
          <div className="section-title">
            <h2>
              <CheckCheck size={18} />
              Erledigt <span className="count">{bought.length}</span>
            </h2>
            <button className="text-button muted" onClick={() => setClear(true)}>
              <Trash2 size={15} />
              Erledigtes löschen
            </button>
          </div>
          <div className="card bought-list">
            {bought.map((item) => (
              <div className="shopping-row bought" key={item.id}>
                <button
                  className="check-button checked"
                  aria-label={`${item.name} wieder auf die Liste setzen`}
                  disabled={working.includes(item.id)}
                  onClick={() =>
                    void changeItem(item.id, { type: 'bought', id: item.id, value: false })
                  }
                >
                  <Check size={16} />
                </button>
                <div className="shopping-row-name">
                  <strong>{item.name}</strong>
                  <span>{amount(item)}</span>
                </div>
                <button
                  className="icon-button delete-button"
                  aria-label={`${item.name} entfernen`}
                  disabled={working.includes(item.id)}
                  onClick={() =>
                    void changeItem(
                      item.id,
                      { type: 'remove', ids: [item.id] },
                      `${item.name} gelöscht`,
                    )
                  }
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {!!state.shoppingTrash?.length && (
        <button className="text-button shopping-trash-link" onClick={() => setTrashOpen(true)}>
          <Undo2 size={17} />
          Gelöschte Artikel ({state.shoppingTrash.length})
        </button>
      )}
      {trashOpen && (
        <Modal title="Gelöschte Artikel" onClose={() => setTrashOpen(false)}>
          <div className="modal-body stack">
            <p>
              Versehentlich gelöscht? Hier kannst du Artikel wiederherstellen, auch nach einem
              Neustart.
            </p>
            {(state.shoppingTrash ?? []).map((item) => (
              <div className="setting-row" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <small>
                    {amount(item)} · {item.bought ? 'erledigt' : 'offen'}
                  </small>
                </div>
                <button
                  className="button secondary"
                  onClick={() =>
                    void dispatch(
                      { type: 'restoreShopping', ids: [item.id] },
                      `${item.name} wiederhergestellt`,
                    )
                  }
                >
                  Wiederherstellen
                </button>
              </div>
            ))}
          </div>
        </Modal>
      )}
      <p className="page-footnote">
        Kleiner Tipp: „1,5 l Milch“ eintippen – Menge und Einheit erkennen wir für dich.
      </p>
      {manageFavorites && <Favorites onClose={() => setManageFavorites(false)} />}
      {routeOpen && (
        <Modal title="Euer Kaufland-Laufweg" onClose={() => setRouteOpen(false)}>
          <div className="modal-body stack">
            <p className="muted">
              Eure 18 Stationen in Laufrichtung. Auf dem Zettel erscheinen nur Stationen mit offenen
              Artikeln.
            </p>
            <ol className="route-stations">
              {kauflandStations.map((s) => (
                <li key={s.id}>
                  <strong>{s.title}</strong>
                  <p>{s.details}</p>
                </li>
              ))}
            </ol>
          </div>
        </Modal>
      )}
      {assign && (
        <Modal title={`Station für ${assign.name}`} onClose={() => setAssign(null)}>
          <form
            className="modal-body stack"
            onSubmit={async (e) => {
              e.preventDefault();
              await dispatch(
                {
                  type: 'shoppingStation',
                  name: assign.name,
                  station: assignment === 'auto' ? null : Number(assignment),
                },
                'Station für euren Haushalt gespeichert',
              );
              setAssign(null);
            }}
          >
            <p>
              Wir merken uns die Zuordnung auch für künftige Einkäufe, Favoriten und Zutaten aus
              Rezepten.
            </p>
            <label>
              Station
              <select
                aria-label="Station"
                value={assignment}
                onChange={(e) => setAssignment(e.target.value)}
              >
                <option value="auto">Automatisch erkennen</option>
                {kauflandStations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id}. {s.title}
                  </option>
                ))}
                <option value="0">Noch zuordnen</option>
              </select>
            </label>
            <p className="muted">
              Automatische Erkennung:{' '}
              {(() => {
                const s = stationFor(assign, { shoppingStations: {} });
                return s ? `Station ${s} – ${kauflandStations[s - 1].title}` : 'noch unbekannt';
              })()}
            </p>
            <button className="button">Zuordnung speichern</button>
          </form>
        </Modal>
      )}
      {clear && (
        <Confirm
          title="Erledigte Artikel löschen?"
          label="Erledigtes löschen"
          onClose={() => setClear(false)}
          onConfirm={async () => {
            await dispatch({ type: 'remove', ids: bought.map((i) => i.id) });
            toast('Der Zettel ist wieder aufgeräumt');
          }}
        >
          {bought.length} erledigte Artikel werden von der Liste entfernt. Offene Artikel und
          Favoriten bleiben erhalten. Unter „Gelöschte Artikel“ kannst du sie wiederherstellen.
        </Confirm>
      )}
    </div>
  );
}
function Favorites({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useKitchen();
  const [edit, setEdit] = useState<Favorite | null>(null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [category, setCategory] = useState('Sonstiges');
  function start(f?: Favorite) {
    setEdit(f ?? { id: uid(), name: '', quantity: null, unit: '', category: 'Sonstiges' });
    setName(f?.name ?? '');
    setQuantity(f?.quantity?.toString() ?? '');
    setUnit(f?.unit ?? '');
    setCategory(f?.category ?? 'Sonstiges');
  }
  return (
    <Modal title="Deine Einkaufsfavoriten" onClose={onClose}>
      <div className="modal-body">
        <p className="muted">Die üblichen Verdächtigen. Mit einem Tipp auf dem Zettel.</p>
        {state.favorites.map((f) => (
          <div className="setting-row" key={f.id}>
            <div>
              <strong>{f.name}</strong>
              <small>
                {amount(f)} · {f.category}
              </small>
            </div>
            <button
              className="icon-button"
              onClick={() => start(f)}
              aria-label={`${f.name} bearbeiten`}
            >
              <Pencil size={17} />
            </button>
            <button
              className="icon-button"
              aria-label={`${f.name} als Favorit löschen`}
              onClick={() => void dispatch({ type: 'removeFavorite', id: f.id })}
            >
              <X size={18} />
            </button>
          </div>
        ))}
        {edit ? (
          <form
            className="stack favorite-editor"
            onSubmit={async (e) => {
              e.preventDefault();
              const q = quantity.trim() ? Number(quantity.replace(',', '.')) : null;
              if (!name.trim() || (q !== null && (!Number.isFinite(q) || q < 0))) return;
              await dispatch({
                type: 'favorite',
                value: { id: edit.id, name: name.trim(), quantity: q, unit: unit.trim(), category },
              });
              setEdit(null);
            }}
          >
            <label>
              Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
              />
            </label>
            <div className="form-grid">
              <label>
                Menge
                <input
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </label>
              <label>
                Einheit
                <input value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} />
              </label>
            </div>
            <label>
              Kategorie
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {state.shoppingCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <div className="button-row">
              <button className="button">Speichern</button>
              <button className="button secondary" type="button" onClick={() => setEdit(null)}>
                Abbrechen
              </button>
            </div>
          </form>
        ) : (
          <button className="button secondary full" onClick={() => start()}>
            <Plus size={17} />
            Favorit hinzufügen
          </button>
        )}
      </div>
    </Modal>
  );
}
