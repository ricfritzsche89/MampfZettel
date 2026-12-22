import { useState, type FormEvent } from 'react';
import {
  BookOpen,
  Clock3,
  Heart,
  Plus,
  Search,
  Users,
  Minus,
  ShoppingBasket,
  Pencil,
  Trash2,
  Camera,
  ArrowLeft,
  CalendarPlus,
} from 'lucide-react';
import { addAction, amount, dateKey, scale, totalMinutes, uid, type Recipe } from '../domain';
import { Confirm, Empty, Modal, Photo, useKitchen } from '../components';
import { errorText, savePhoto } from '../lib/backend';

export default function Recipes() {
  const { state, dispatch } = useKitchen();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Alle');
  const [favorites, setFavorites] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [editor, setEditor] = useState<Recipe | 'new' | null>(null);
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ß/g, 'ss');
  const recipes = state.recipes.filter(
    (r) =>
      (!favorites || r.favorite) &&
      (category === 'Alle' || r.category === category) &&
      normalize(`${r.name} ${r.description}`).includes(normalize(query)),
  );
  const selected = state.recipes.find((r) => r.id === detail);
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">DEINE LIEBLINGSGERICHTE. EIN GUTER PLATZ.</span>
          <h1>
            Was darf’s sein<span className="coral">?</span>
          </h1>
          <p>Gesammelte Schätze für jeden kleinen und großen Hunger.</p>
        </div>
        <button className="button" onClick={() => setEditor('new')}>
          <Plus size={18} />
          Rezept hinzufügen
        </button>
      </div>
      <div className="recipe-toolbar">
        <label className="search-box">
          <Search size={19} />
          <input
            placeholder="Dein nächstes Lieblingsgericht suchen …"
            aria-label="Rezepte suchen"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          className={`button secondary ${favorites ? 'selected' : ''}`}
          onClick={() => setFavorites(!favorites)}
          aria-pressed={favorites}
        >
          <Heart size={17} fill={favorites ? 'currentColor' : 'none'} />
          Lieblinge
        </button>
      </div>
      <div className="tabs-scroll recipe-filters">
        {[
          'Alle',
          ...new Set([...state.recipeCategories, ...state.recipes.map((r) => r.category)]),
        ].map((c) => (
          <button
            key={c}
            className={`filter-chip ${category === c ? 'active' : ''}`}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="recipe-results">
        <span>
          {recipes.length} {recipes.length === 1 ? 'Rezept' : 'Rezepte'} zum Glücklichkochen
        </span>
        <span className="hand-note">mit Liebe gesammelt ↙</span>
      </div>
      {recipes.length ? (
        <div className="recipe-grid">
          {recipes.map((recipe, index) => (
            <article className={`recipe-card palette-${index % 4}`} key={recipe.id}>
              <button
                className="recipe-cover-button"
                onClick={() => setDetail(recipe.id)}
                aria-label={`${recipe.name} öffnen`}
              >
                <Photo recipe={recipe} />
              </button>
              <button
                className={`heart-button ${recipe.favorite ? 'hearted' : ''}`}
                aria-label={`${recipe.name}: Lieblingsrezept umschalten`}
                onClick={() =>
                  void dispatch({
                    type: 'recipe',
                    value: { ...recipe, favorite: !recipe.favorite },
                  })
                }
              >
                <Heart size={19} fill={recipe.favorite ? 'currentColor' : 'none'} />
              </button>
              <button className="recipe-card-body" onClick={() => setDetail(recipe.id)}>
                <span className="recipe-category">{recipe.category}</span>
                <h2>{recipe.name}</h2>
                <p>{recipe.description || 'Selbst gekocht schmeckt’s am besten.'}</p>
                <div className="recipe-meta">
                  <span>
                    <Clock3 size={15} />
                    {totalMinutes(recipe)} Min.
                  </span>
                  <span>
                    <Users size={15} />
                    {recipe.servings} Portionen
                  </span>
                </div>
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty
            icon={<BookOpen size={35} />}
            title={state.recipes.length ? 'Noch kein Treffer' : 'Hier beginnt dein Kochbuch'}
          >
            {state.recipes.length
              ? 'Probiere einen anderen Suchbegriff oder Filter.'
              : 'Füge dein erstes Rezept hinzu oder übernimm deine bisherigen Rezepte unter „Haushalt“.'}
          </Empty>
        </div>
      )}
      {selected && (
        <RecipeDetail
          recipe={selected}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setDetail(null);
            setEditor(selected);
          }}
        />
      )}
      {editor && (
        <RecipeEditor recipe={editor === 'new' ? null : editor} onClose={() => setEditor(null)} />
      )}
    </>
  );
}
export function RecipeDetail({
  recipe,
  onClose,
  onEdit,
}: {
  recipe: Recipe;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const { dispatch, state } = useKitchen();
  const [servings, setServings] = useState(recipe.servings);
  const [remove, setRemove] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [date, setDate] = useState(dateKey(new Date()));
  return (
    <Modal title={recipe.name} wide onClose={onClose}>
      <div className="detail-photo">
        <Photo recipe={recipe} />
        <span className="detail-category">{recipe.category}</span>
      </div>
      <div className="modal-body recipe-detail">
        <div className="detail-top">
          <div>
            <p>{recipe.description}</p>
            <span className="recipe-meta">
              <Clock3 size={16} />
              {totalMinutes(recipe)} Minuten
            </span>
            {!!recipe.cookMinutes && (
              <small className="muted">
                Vorbereitung: {recipe.minutes} Min. · Kochen/Backen: {recipe.cookMinutes} Min.
              </small>
            )}
          </div>
          <div className="button-row">
            {onEdit && (
              <button className="icon-button" aria-label="Rezept bearbeiten" onClick={onEdit}>
                <Pencil size={20} />
              </button>
            )}
            <button
              className="icon-button"
              aria-label="Rezept löschen"
              onClick={() => setRemove(true)}
            >
              <Trash2 size={20} />
            </button>
          </div>
        </div>
        <div className="detail-columns">
          <section className="ingredient-panel">
            <div className="section-title">
              <h3>Zutaten</h3>
              <div className="stepper">
                <button
                  aria-label="Weniger Portionen"
                  disabled={servings <= 1}
                  onClick={() => setServings((n) => Math.max(1, n - 1))}
                >
                  <Minus size={15} />
                </button>
                <strong>{servings}</strong>
                <button
                  aria-label="Mehr Portionen"
                  disabled={servings >= 100}
                  onClick={() => setServings((n) => n + 1)}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
            <small className="muted">
              für {servings} {servings === 1 ? 'Portion' : 'Portionen'}
            </small>
            <ul className="ingredient-list">
              {scale(recipe, servings).map((ingredient, i) => (
                <li key={i}>
                  <span>{ingredient.name}</span>
                  <strong>{amount(ingredient) || 'nach Bedarf'}</strong>
                </li>
              ))}
            </ul>
            <button
              className="button full"
              disabled={!recipe.ingredients.length}
              onClick={() =>
                void dispatch(addAction(scale(recipe, servings)), 'Zutaten stehen auf dem Zettel')
              }
            >
              <ShoppingBasket size={17} />
              Auf die Einkaufsliste
            </button>
            <button className="button secondary full" onClick={() => setPlanning(!planning)}>
              <CalendarPlus size={17} />
              Im Wochenplan vormerken
            </button>
            {planning && (
              <form
                className="stack planning-inline"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await dispatch(
                    {
                      type: 'plan',
                      dates: [date],
                      entries: [{ date, recipeId: recipe.id, servings }],
                    },
                    'Gericht eingeplant',
                  );
                  setPlanning(false);
                }}
              >
                <label>
                  Für welchen Tag?
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                {state.plan.some((p) => p.date === date) && (
                  <small>Das bisher geplante Gericht für diesen Tag wird ersetzt.</small>
                )}
                <button className="button">Einplanen</button>
              </form>
            )}
          </section>
          <section>
            <h3>So wird’s lecker</h3>
            <ol className="recipe-steps">
              {recipe.steps.map((step, i) => (
                <li key={i}>
                  <span>{i + 1}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
            {recipe.notes && (
              <div className="recipe-notes">
                <span className="eyebrow">GUT ZU WISSEN</span>
                <p>{recipe.notes}</p>
              </div>
            )}
          </section>
        </div>
      </div>
      {remove && (
        <Confirm
          title="Rezept wirklich löschen?"
          label="Rezept löschen"
          onClose={() => setRemove(false)}
          onConfirm={async () => {
            await dispatch({ type: 'removeRecipe', id: recipe.id }, 'Rezept gelöscht');
            onClose();
          }}
        >
          „{recipe.name}“ und seine Einträge im Wochenplan werden entfernt. Eine Sicherung kannst du
          vorher unter „Haushalt“ herunterladen.
        </Confirm>
      )}
    </Modal>
  );
}
function RecipeEditor({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  const { state, household, preview, dispatch } = useKitchen();
  const [id] = useState(recipe?.id ?? uid());
  const [name, setName] = useState(recipe?.name ?? '');
  const [description, setDescription] = useState(recipe?.description ?? '');
  const [category, setCategory] = useState(
    recipe?.category ?? state.recipeCategories[0] ?? 'Sonstiges',
  );
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [minutes, setMinutes] = useState(recipe?.minutes ?? 30);
  const [cookMinutes, setCookMinutes] = useState(recipe?.cookMinutes ?? 0);
  const [emoji, setEmoji] = useState(recipe?.emoji ?? '🍽️');
  const [favorite, setFavorite] = useState(recipe?.favorite ?? false);
  const [notes, setNotes] = useState(recipe?.notes ?? '');
  const [ingredients, setIngredients] = useState(
    recipe?.ingredients.map((i) => ({ ...i, quantity: i.quantity?.toString() ?? '' })) ?? [
      { name: '', quantity: '', unit: 'g' },
    ],
  );
  const [steps, setSteps] = useState(recipe?.steps.length ? recipe.steps : ['']);
  const [image, setImage] = useState(recipe?.image ?? '');
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (
        !name.trim() ||
        !(servings > 0) ||
        servings > 100 ||
        !(minutes >= 0) ||
        !(cookMinutes >= 0)
      )
        throw new Error('Bitte Namen, gültige Portionen und Zubereitungszeit angeben.');
      const parsed = ingredients
        .filter((i) => i.name.trim())
        .map((i) => {
          const quantity = i.quantity.trim() ? Number(i.quantity.replace(',', '.')) : null;
          if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0))
            throw new Error(`Bitte die Menge bei „${i.name}“ prüfen.`);
          return { name: i.name.trim(), quantity, unit: i.unit.trim() };
        });
      const savedImage = photo ? await savePhoto(photo, household.id, id, preview) : image;
      await dispatch(
        {
          type: 'recipe',
          value: {
            id,
            name: name.trim(),
            description: description.trim(),
            category,
            servings,
            minutes,
            cookMinutes,
            emoji,
            favorite,
            notes: notes.trim(),
            ingredients: parsed,
            steps: steps.map((s) => s.trim()).filter(Boolean),
            image: savedImage,
            createdAt: recipe?.createdAt ?? new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...(recipe?.sourceKey ? { sourceKey: recipe.sourceKey } : {}),
          },
        },
        'Rezept gespeichert',
      );
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={recipe ? 'Rezept bearbeiten' : 'Ein neues Lieblingsgericht'}
      wide
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="modal-body stack">
          <div className="photo-editor">
            {image && !photo ? (
              <Photo recipe={{ image, emoji, name }} />
            ) : (
              <div className="photo-editor-placeholder">
                <span>{photo ? '📸' : emoji}</span>
                <strong>{photo ? photo.name : 'Ein Bild macht Appetit'}</strong>
              </div>
            )}
            <div>
              <label className="button secondary">
                <Camera size={17} />
                Foto auswählen
                <input
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setPhoto(e.target.files[0]);
                  }}
                />
              </label>
              <small>Galerie oder Kamera · JPEG, PNG oder WebP · bis 8 MB</small>
              {(image || photo) && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setImage('');
                    setPhoto(null);
                  }}
                >
                  Bild entfernen
                </button>
              )}
              <div className="emoji-picker">
                {['🍽️', '🍝', '🥗', '🍛', '🍲', '🍰'].map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-label={`Symbol ${value}`}
                    aria-pressed={emoji === value}
                    onClick={() => setEmoji(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <label>
            Rezeptname
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Wie heißt dein Lieblingsgericht?"
              required
              maxLength={120}
            />
          </label>
          <label>
            Ein Satz dazu
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
              placeholder="Schnell gemacht und bei allen beliebt …"
            />
          </label>
          <div className="form-grid">
            <label>
              Kategorie
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {[...new Set([...state.recipeCategories, category])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Portionen
              <input
                type="number"
                min="1"
                max="100"
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                required
              />
            </label>
            <label>
              Vorbereitung in Minuten
              <input
                type="number"
                min="0"
                max="10000"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                required
              />
            </label>
            <label>
              Koch-/Backzeit in Minuten
              <input
                type="number"
                min="0"
                max="10000"
                value={cookMinutes}
                onChange={(e) => setCookMinutes(Number(e.target.value))}
                required
              />
            </label>
          </div>
          <section>
            <div className="section-title">
              <h3>Zutaten</h3>
              <span className="muted">für {servings} Portionen</span>
            </div>
            <div className="ingredient-form-labels">
              <span>Zutat</span>
              <span>Menge</span>
              <span>Einheit</span>
            </div>
            {ingredients.map((ing, index) => (
              <div className="ingredient-form" key={index}>
                <input
                  aria-label={`Zutat ${index + 1}`}
                  placeholder="z. B. Tomaten"
                  value={ing.name}
                  onChange={(e) =>
                    setIngredients((rows) =>
                      rows.map((row, i) => (i === index ? { ...row, name: e.target.value } : row)),
                    )
                  }
                  maxLength={120}
                />
                <input
                  aria-label={`Menge ${index + 1}`}
                  placeholder="nach Bedarf"
                  inputMode="decimal"
                  value={ing.quantity}
                  onChange={(e) =>
                    setIngredients((rows) =>
                      rows.map((row, i) =>
                        i === index ? { ...row, quantity: e.target.value } : row,
                      ),
                    )
                  }
                />
                <input
                  aria-label={`Einheit ${index + 1}`}
                  placeholder="g, ml, Stück"
                  value={ing.unit}
                  onChange={(e) =>
                    setIngredients((rows) =>
                      rows.map((row, i) => (i === index ? { ...row, unit: e.target.value } : row)),
                    )
                  }
                  maxLength={20}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Zutat ${index + 1} entfernen`}
                  onClick={() => setIngredients((rows) => rows.filter((_, i) => i !== index))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="text-button"
              onClick={() =>
                setIngredients((rows) => [...rows, { name: '', quantity: '', unit: 'g' }])
              }
            >
              <Plus size={16} />
              Zutat hinzufügen
            </button>
          </section>
          <section>
            <h3>Zubereitung</h3>
            {steps.map((step, index) => (
              <div className="step-form" key={index}>
                <span>{index + 1}</span>
                <textarea
                  aria-label={`Schritt ${index + 1}`}
                  placeholder="Was passiert als Nächstes?"
                  value={step}
                  onChange={(e) =>
                    setSteps((rows) => rows.map((s, i) => (i === index ? e.target.value : s)))
                  }
                  rows={2}
                  maxLength={5000}
                />
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Schritt ${index + 1} entfernen`}
                  onClick={() => setSteps((rows) => rows.filter((_, i) => i !== index))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="text-button"
              onClick={() => setSteps((rows) => [...rows, ''])}
            >
              <Plus size={16} />
              Schritt hinzufügen
            </button>
          </section>
          <label>
            Deine Notizen
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Der Trick mit der extra Prise …"
              maxLength={10000}
            />
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={favorite}
              onChange={(e) => setFavorite(e.target.checked)}
            />
            Als Lieblingsrezept merken
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <footer className="modal-footer">
          <button type="button" className="button secondary" onClick={onClose} disabled={busy}>
            <ArrowLeft size={16} />
            Abbrechen
          </button>
          <button className="button" disabled={busy}>
            <Plus size={17} />
            {busy ? 'Wird gespeichert …' : 'Rezept speichern'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
