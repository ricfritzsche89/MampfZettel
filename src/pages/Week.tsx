import { useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dices,
  Plus,
  ShoppingBasket,
  Trash2,
  Users,
} from 'lucide-react';
import { addAction, dateKey, planIngredients, shuffled, totalMinutes, weekDates } from '../domain';
import { Confirm, Empty, Modal, Photo, useKitchen } from '../components';
export default function Week() {
  const { state, dispatch } = useKitchen();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [servings, setServings] = useState(2);
  const [buy, setBuy] = useState(false);
  const [random, setRandom] = useState(false);
  const dates = weekDates(offset);
  const today = dateKey(new Date());
  const plans = state.plan.filter((p) => dates.includes(p.date));
  const ingredients = planIngredients(state, dates);
  const format = (date: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${date}T12:00:00`).toLocaleDateString('de-DE', opts);
  async function randomize() {
    const recipes = shuffled(state.recipes);
    await dispatch(
      {
        type: 'plan',
        dates,
        entries: dates
          .slice(0, recipes.length)
          .map((date, i) => ({ date, recipeId: recipes[i].id, servings })),
      },
      'Die Woche ist angerichtet',
    );
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">WENIGER „WAS ESSEN WIR?“. MEHR VORFREUDE.</span>
          <h1>
            Eine leckere Woche<span className="coral">.</span>
          </h1>
          <p>Sieben Tage. Ein Plan. Ein entspannter Einkauf.</p>
        </div>
        <button
          className="button secondary"
          disabled={!state.recipes.length}
          onClick={() => setRandom(true)}
        >
          <Dices size={17} />
          Überrasch mich
        </button>
      </div>
      <div className="week-toolbar">
        <div className="week-navigation">
          <button
            className="icon-button"
            aria-label="Vorherige Woche"
            onClick={() => setOffset((n) => n - 1)}
          >
            <ChevronLeft size={21} />
          </button>
          <div>
            <strong>
              {format(dates[0], { day: 'numeric', month: 'long' })} –{' '}
              {format(dates[6], { day: 'numeric', month: 'long', year: 'numeric' })}
            </strong>
            <span>
              {offset === 0
                ? 'Diese Woche'
                : offset === 1
                  ? 'Nächste Woche'
                  : offset === -1
                    ? 'Letzte Woche'
                    : 'Dein Wochenplan'}
            </span>
          </div>
          <button
            className="icon-button"
            aria-label="Nächste Woche"
            onClick={() => setOffset((n) => n + 1)}
          >
            <ChevronRight size={21} />
          </button>
        </div>
        {offset !== 0 && (
          <button className="text-button" onClick={() => setOffset(0)}>
            Zur aktuellen Woche
          </button>
        )}
        <label className="servings-select">
          <Users size={17} />
          Standardportionen
          <select
            aria-label="Standardportionen für Zufallsplan"
            value={servings}
            onChange={(e) => setServings(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="week-grid">
        {dates.map((date) => {
          const plan = plans.find((p) => p.date === date);
          const recipe = state.recipes.find((r) => r.id === plan?.recipeId);
          return (
            <article className={`day-card ${date === today ? 'today' : ''}`} key={date}>
              <div className="day-card-heading">
                <div>
                  <span>{format(date, { weekday: 'long' })}</span>
                  <strong>{format(date, { day: '2-digit', month: '2-digit' })}</strong>
                </div>
                {date === today && <span className="today-pill">Heute</span>}
              </div>
              {recipe ? (
                <>
                  <button className="day-meal" onClick={() => setSelected(date)}>
                    <Photo recipe={recipe} />
                    <strong>{recipe.name}</strong>
                    <span>
                      {totalMinutes(recipe)} Min. · {plan?.servings} Portionen
                    </span>
                  </button>
                  <div className="day-card-footer">
                    <label>
                      Portionen
                      <input
                        type="number"
                        min="1"
                        max="100"
                        aria-label={`Portionen ${date}`}
                        value={plan!.servings}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isInteger(n) && n > 0 && n <= 100)
                            void dispatch({
                              type: 'plan',
                              dates: [date],
                              entries: [{ ...plan!, servings: n }],
                            });
                        }}
                      />
                    </label>
                    <button
                      className="icon-button"
                      aria-label={`Gericht am ${date} entfernen`}
                      onClick={() => void dispatch({ type: 'plan', dates: [date], entries: [] })}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </>
              ) : (
                <button className="day-empty" onClick={() => setSelected(date)}>
                  <span>
                    <Plus size={24} />
                  </span>
                  <strong>Noch etwas frei</strong>
                  <small>Was darf auf den Teller?</small>
                </button>
              )}
            </article>
          );
        })}
      </div>
      <section className="plan-shopping-callout">
        <div className="callout-icon">
          <ShoppingBasket size={28} />
        </div>
        <div>
          <h2>Ein Plan. Ein Einkaufszettel.</h2>
          <p>
            {plans.length
              ? `${plans.length} geplante Gerichte · ${ingredients.length} zusammengefasste Zutaten. Mengen werden passend zu euren Portionen berechnet.`
              : 'Plane deine Gerichte und übernimm alle Zutaten mit einem Tipp.'}
          </p>
        </div>
        <button className="button" disabled={!ingredients.length} onClick={() => setBuy(true)}>
          <Plus size={17} />
          Alle Zutaten einkaufen
        </button>
      </section>
      {selected && (
        <Modal
          title={`Was gibt’s am ${format(selected, { weekday: 'long' })}?`}
          onClose={() => setSelected(null)}
        >
          <div className="modal-body">
            {state.recipes.length ? (
              <div className="recipe-picker">
                {state.recipes.map((r) => (
                  <button
                    key={r.id}
                    onClick={async () => {
                      const previous = state.plan.find((p) => p.date === selected);
                      await dispatch(
                        {
                          type: 'plan',
                          dates: [selected],
                          entries: [
                            {
                              date: selected,
                              recipeId: r.id,
                              servings: previous?.servings ?? servings,
                            },
                          ],
                        },
                        'Gericht eingeplant',
                      );
                      setSelected(null);
                    }}
                  >
                    <Photo recipe={r} />
                    <span>
                      <strong>{r.name}</strong>
                      <small>
                        {r.category} · {totalMinutes(r)} Min.
                      </small>
                    </span>
                    <Plus size={18} />
                  </button>
                ))}
              </div>
            ) : (
              <Empty icon={<CalendarDays size={30} />} title="Erst ein Rezept, dann ein Plan">
                Füge im Kochbuch ein Gericht hinzu oder übernimm deine alten Rezepte.
              </Empty>
            )}
          </div>
        </Modal>
      )}
      {buy && (
        <Confirm
          title="Wochenzutaten auf den Zettel?"
          label="Zutaten hinzufügen"
          onClose={() => setBuy(false)}
          onConfirm={async () => {
            await dispatch(addAction(ingredients), 'Alle Wochenzutaten stehen auf dem Zettel');
          }}
        >
          {ingredients.length} Zutaten werden mit offenen Artikeln zusammengerechnet. Ein erneuter
          Klick fügt die Mengen erneut hinzu.
        </Confirm>
      )}
      {random && (
        <Confirm
          title="Eine neue Wochenidee?"
          label="Woche planen"
          onClose={() => setRandom(false)}
          onConfirm={randomize}
        >
          Die Gerichte dieser Woche werden ersetzt. Wir verteilen bis zu sieben verschiedene Rezepte
          für jeweils {servings} Portionen; bei weniger Rezepten bleiben Tage frei.
        </Confirm>
      )}
    </>
  );
}
