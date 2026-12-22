import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Plus,
  ShoppingBasket,
  Sparkles,
} from 'lucide-react';
import { addAction, dateKey, totalMinutes, weekDates } from '../domain';
import { Empty, LinkButton, Photo, SectionTitle, useKitchen } from '../components';
export default function Home() {
  const { state, household, userName, navigate, dispatch } = useKitchen();
  const open = state.shopping.filter((i) => !i.bought);
  const dates = weekDates();
  const plan = state.plan.filter((p) => dates.includes(p.date));
  const today = plan.find((p) => p.date === dateKey(new Date()));
  const todayRecipe = state.recipes.find((r) => r.id === today?.recipeId);
  const recipes = [...state.recipes]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite))
    .slice(0, 3);
  const hour = new Date().getHours();
  const greeting = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend';
  return (
    <>
      <div className="page-heading home-heading">
        <div>
          <span className="eyebrow">{household.name.toUpperCase()}</span>
          <h1>
            {greeting}, {userName.split(' ')[0]}
            <span className="coral">!</span>
          </h1>
          <p>Schön, dass du da bist. Was kochen wir heute?</p>
        </div>
        <div className="date-badge">
          {new Date().toLocaleDateString('de-DE', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </div>
      </div>
      <section className="home-hero">
        <div className="hero-copy">
          <span className="pill">
            <Sparkles size={14} />
            WENIGER CHAOS. MEHR MAMPF.
          </span>
          <h2>
            Gutes Essen beginnt
            <br />
            mit einem guten Plan.
          </h2>
          <p>
            Einkaufen, Lieblingsrezepte sammeln und die Woche planen. Alles an einem gemütlichen
            Ort.
          </p>
          <button className="button light" onClick={() => navigate('week')}>
            Die Woche lecker machen <ArrowRight size={17} />
          </button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-note">
            <span>Heute auf dem Zettel</span>
            <p>
              <i>
                <Check size={14} />
              </i>
              Etwas Frisches
            </p>
            <p>
              <i>
                <Check size={14} />
              </i>
              Etwas Leckeres
            </p>
            <p>
              <i />
            </p>
            <strong>Eine Prise Vorfreude ♡</strong>
          </div>
          <span className="art-lemon">🍋</span>
          <span className="art-carrot">🥕</span>
          <span className="art-star">✳</span>
          <span className="art-flower">✻</span>
        </div>
      </section>
      <div className="stat-grid">
        <button className="stat-card" onClick={() => navigate('shopping')}>
          <span className="stat-icon sage">
            <ShoppingBasket size={23} />
          </span>
          <div>
            <strong>
              {open.length}
              <small>auf dem Einkaufszettel</small>
            </strong>
            <span>Bereit für den nächsten Einkauf</span>
          </div>
          <ArrowRight size={18} />
        </button>
        <button className="stat-card" onClick={() => navigate('recipes')}>
          <span className="stat-icon peach">
            <BookOpen size={23} />
          </span>
          <div>
            <strong>
              {state.recipes.length}
              <small>gesammelte Rezepte</small>
            </strong>
            <span>Deine Portion Inspiration</span>
          </div>
          <ArrowRight size={18} />
        </button>
        <button className="stat-card" onClick={() => navigate('week')}>
          <span className="stat-icon lavender">
            <CalendarDays size={23} />
          </span>
          <div>
            <strong>
              {plan.length}
              <small>leckere Tage geplant</small>
            </strong>
            <span>Diese Woche wird gut</span>
          </div>
          <ArrowRight size={18} />
        </button>
      </div>
      <div className="home-columns">
        <section className="card today-card">
          <SectionTitle
            eyebrow="HEUTE AUF DEM TELLER"
            title={todayRecipe ? 'Vorfreude ist die beste Zutat.' : 'Noch eine Portion Freiheit.'}
          />
          {todayRecipe ? (
            <div className="today-meal">
              <Photo recipe={todayRecipe} />
              <div>
                <span className="recipe-category">{todayRecipe.category}</span>
                <h3>{todayRecipe.name}</h3>
                <span className="recipe-meta">
                  <Clock3 size={15} />
                  {totalMinutes(todayRecipe)} Min. · {today?.servings} Portionen
                </span>
                <LinkButton onClick={() => navigate('week')}>Zum Wochenplan</LinkButton>
              </div>
            </div>
          ) : (
            <div className="today-empty">
              <span>🍽️</span>
              <p>
                Für heute ist noch nichts eingeplant.
                <br />
                Lust auf ein neues Lieblingsgericht?
              </p>
              <button className="button secondary" onClick={() => navigate('week')}>
                <Plus size={16} />
                Gericht einplanen
              </button>
            </div>
          )}
        </section>
        <section className="card favorites-home">
          <SectionTitle eyebrow="IMMER WIEDER GERN" title="Die kleinen Basics" />
          <p className="muted">Ein Tipp – und ab auf den Zettel.</p>
          {state.favorites.length ? (
            state.favorites.slice(0, 4).map((f) => (
              <button
                className="quick-favorite-row"
                key={f.id}
                onClick={() => void dispatch(addAction([f], f.category), `${f.name} hinzugefügt`)}
              >
                <span>{f.name}</span>
                <Plus size={18} />
              </button>
            ))
          ) : (
            <p className="muted">Markiere oft gekaufte Artikel mit einem Stern.</p>
          )}
        </section>
      </div>
      <section className="home-recipes">
        <SectionTitle eyebrow="FÜR DEN NÄCHSTEN HUNGER" title="Ein bisschen Inspiration">
          <LinkButton onClick={() => navigate('recipes')}>Zum Kochbuch</LinkButton>
        </SectionTitle>
        {recipes.length ? (
          <div className="mini-recipe-grid">
            {recipes.map((recipe, i) => (
              <button
                className={`mini-recipe palette-${i}`}
                key={recipe.id}
                onClick={() => navigate('recipes')}
              >
                <Photo recipe={recipe} />
                <div>
                  <span className="recipe-category">{recipe.category}</span>
                  <h3>{recipe.name}</h3>
                  <span className="recipe-meta">
                    <Clock3 size={14} />
                    {totalMinutes(recipe)} Min.
                  </span>
                </div>
                <ArrowRight size={19} />
              </button>
            ))}
          </div>
        ) : (
          <div className="card">
            <Empty
              icon={<BookOpen />}
              title="Dein Kochbuch wartet auf dich"
              action={
                <button className="button secondary" onClick={() => navigate('profile')}>
                  Bisherige Rezepte übernehmen
                </button>
              }
            >
              Deine vorhandenen Rezepte und Bilder ziehen unter „Haushalt“ mit um.
            </Empty>
          </div>
        )}
      </section>
    </>
  );
}
