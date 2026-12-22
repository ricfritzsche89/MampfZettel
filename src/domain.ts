export interface Ingredient {
  name: string;
  quantity: number | null;
  unit: string;
  category?: string;
}
export interface ShoppingItem extends Ingredient {
  id: string;
  category: string;
  bought: boolean;
}
export interface Favorite extends Ingredient {
  id: string;
  category: string;
}
export interface Recipe {
  id: string;
  name: string;
  description: string;
  category: string;
  servings: number;
  minutes: number;
  ingredients: Ingredient[];
  steps: string[];
  notes: string;
  favorite: boolean;
  image: string;
  emoji: string;
  sourceKey?: string;
  createdAt: string;
  updatedAt?: string;
  cookMinutes?: number;
}
export interface PlanEntry {
  date: string;
  recipeId: string;
  servings: number;
}
export interface Kitchen {
  schemaVersion: 1;
  shopping: ShoppingItem[];
  favorites: Favorite[];
  recipes: Recipe[];
  plan: PlanEntry[];
  shoppingCategories: string[];
  recipeCategories: string[];
  shoppingStations?: Record<string, number>;
  shoppingTrash?: ShoppingItem[];
}
export type Action =
  | { type: 'shoppingStation'; name: string; station: number | null }
  | { type: 'add'; items: (Ingredient & { id: string; category: string })[] }
  | { type: 'bought'; id: string; value: boolean }
  | { type: 'remove'; ids: string[] }
  | { type: 'restoreShopping'; ids: string[] }
  | { type: 'favorite'; value: Favorite }
  | { type: 'removeFavorite'; id: string }
  | { type: 'recipe'; value: Recipe }
  | { type: 'removeRecipe'; id: string }
  | { type: 'plan'; entries: PlanEntry[]; dates: string[] }
  | { type: 'categories'; kind: 'shoppingCategories' | 'recipeCategories'; values: string[] };

export const uid = () => crypto.randomUUID();
export const normalName = (s: string) => s.trim().toLocaleLowerCase('de-DE').replace(/\s+/g, ' ');
const aliases: Record<string, string> = {
  stk: 'Stück',
  'stk.': 'Stück',
  stück: 'Stück',
  stueck: 'Stück',
  liter: 'l',
  gramm: 'g',
  kilogramm: 'kg',
  tl: 'TL',
  el: 'EL',
  prise: 'Prise',
  dose: 'Dose',
  packung: 'Packung',
};
export function canonical(i: Ingredient): Ingredient {
  let unit = aliases[i.unit.trim().toLowerCase()] ?? i.unit.trim();
  let quantity = i.quantity;
  if (unit.toLowerCase() === 'kg') {
    unit = 'g';
    if (quantity !== null) quantity *= 1000;
  }
  if (unit.toLowerCase() === 'l') {
    unit = 'ml';
    if (quantity !== null) quantity *= 1000;
  }
  if (quantity !== null) quantity = Math.round(quantity * 1000000) / 1000000;
  return { name: i.name.trim(), quantity, unit };
}
export function aggregate(ingredients: Ingredient[]): Ingredient[] {
  const grouped = new Map<string, Ingredient>();
  for (const raw of ingredients) {
    const ing = canonical(raw);
    if (!ing.name) continue;
    const key = `${normalName(ing.name)}|${ing.unit.toLowerCase()}`;
    const previous = grouped.get(key);
    if (previous)
      previous.quantity =
        previous.quantity === null
          ? ing.quantity
          : ing.quantity === null
            ? previous.quantity
            : Math.round((previous.quantity + ing.quantity) * 1000000) / 1000000;
    else grouped.set(key, { ...ing });
  }
  return [...grouped.values()];
}
export function scale(recipe: Recipe, servings: number): Ingredient[] {
  if (!(servings > 0) || !(recipe.servings > 0))
    throw new Error('Portionen müssen größer als null sein.');
  return recipe.ingredients.map((i) => ({
    ...i,
    quantity: i.quantity === null ? null : (i.quantity * servings) / recipe.servings,
  }));
}
export function amount(i: Ingredient): string {
  let { quantity, unit } = canonical(i);
  if (quantity !== null && quantity >= 1000 && ['g', 'ml'].includes(unit)) {
    quantity /= 1000;
    unit = unit === 'g' ? 'kg' : 'l';
  }
  return [
    quantity === null
      ? ''
      : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(quantity),
    unit,
  ]
    .filter(Boolean)
    .join(' ');
}
export function parseItem(text: string): Ingredient {
  const match = text
    .trim()
    .match(
      /^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|liter|stück|stk\.?|tl|el|prise|packung|dose)?\s+(.+)$/i,
    );
  if (!match) return { name: text.trim(), quantity: null, unit: '' };
  return canonical({
    name: match[3],
    quantity: Number(match[1].replace(',', '.')),
    unit: match[2] ?? '',
  });
}
export function emptyKitchen(): Kitchen {
  return {
    schemaVersion: 1,
    shopping: [],
    favorites: [],
    recipes: [],
    plan: [],
    shoppingCategories: [
      'Obst & Gemüse',
      'Kühlregal',
      'Vorrat',
      'Fleisch & Fisch',
      'Getränke',
      'Sonstiges',
    ],
    recipeCategories: [
      'Schnell & einfach',
      'Vegetarisch',
      'Pasta',
      'Fleisch',
      'Fisch',
      'Suppen',
      'Salate',
      'Desserts',
      'Sonstiges',
    ],
  };
}
export function reduceKitchen(current: Kitchen, action: Action): Kitchen {
  const state = structuredClone(current);
  switch (action.type) {
    case 'shoppingStation': {
      const key = normalName(action.name);
      if (
        !key ||
        (action.station !== null &&
          (!Number.isInteger(action.station) || action.station < 0 || action.station > 18))
      )
        break;
      state.shoppingStations ??= {};
      if (action.station === null) delete state.shoppingStations[key];
      else state.shoppingStations[key] = action.station;
      break;
    }
    case 'add':
      for (const raw of action.items) {
        const ing = canonical(raw);
        if (!ing.name) continue;
        const match = state.shopping.find(
          (item) =>
            normalName(item.name) === normalName(ing.name) &&
            canonical(item).unit.toLowerCase() === ing.unit.toLowerCase(),
        );
        if (match) {
          const previous = canonical(match);
          match.quantity = match.bought ? ing.quantity : aggregate([previous, ing])[0].quantity;
          match.unit = ing.unit;
          match.bought = false;
        } else
          state.shopping.push({
            ...ing,
            id: raw.id,
            category: raw.category || 'Sonstiges',
            bought: false,
          });
      }
      break;
    case 'bought':
      state.shopping = state.shopping.map((i) =>
        i.id === action.id ? { ...i, bought: action.value } : i,
      );
      break;
    case 'remove':
      state.shoppingTrash = [
        ...(state.shoppingTrash ?? []),
        ...state.shopping.filter((i) => action.ids.includes(i.id)),
      ];
      state.shopping = state.shopping.filter((i) => !action.ids.includes(i.id));
      break;
    case 'restoreShopping': {
      const restored = (state.shoppingTrash ?? []).filter((i) => action.ids.includes(i.id));
      state.shopping.push(...restored.filter((i) => !state.shopping.some((s) => s.id === i.id)));
      state.shoppingTrash = (state.shoppingTrash ?? []).filter((i) => !action.ids.includes(i.id));
      break;
    }
    case 'favorite':
      state.favorites = [...state.favorites.filter((i) => i.id !== action.value.id), action.value];
      break;
    case 'removeFavorite':
      state.favorites = state.favorites.filter((i) => i.id !== action.id);
      break;
    case 'recipe': {
      const duplicate =
        action.value.sourceKey &&
        state.recipes.find(
          (r) => r.sourceKey === action.value.sourceKey && r.id !== action.value.id,
        );
      if (!duplicate)
        state.recipes = [...state.recipes.filter((i) => i.id !== action.value.id), action.value];
      break;
    }
    case 'removeRecipe':
      state.recipes = state.recipes.filter((i) => i.id !== action.id);
      state.plan = state.plan.filter((p) => p.recipeId !== action.id);
      break;
    case 'plan':
      state.plan = [
        ...state.plan.filter((p) => !action.dates.includes(p.date)),
        ...action.entries.filter((p) => state.recipes.some((r) => r.id === p.recipeId)),
      ];
      break;
    case 'categories':
      state[action.kind] = [
        ...new Set(action.values.map((s) => s.trim()).filter(Boolean)),
        'Sonstiges',
      ].filter((s, i, a) => a.indexOf(s) === i);
      break;
  }
  return state;
}
export function addAction(items: Ingredient[], category = 'Sonstiges'): Action {
  return { type: 'add', items: aggregate(items).map((i) => ({ ...i, id: uid(), category })) };
}
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function weekDates(offset = 0, date = new Date()): string[] {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(day.getDate() + i);
    return dateKey(day);
  });
}
export function planIngredients(state: Kitchen, dates: string[]): Ingredient[] {
  return aggregate(
    state.plan
      .filter((p) => dates.includes(p.date))
      .flatMap((p) => {
        const r = state.recipes.find((r) => r.id === p.recipeId);
        return r ? scale(r, p.servings) : [];
      }),
  );
}
export function shuffled<T>(values: T[]): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function normalizeLegacyRecipe(
  raw: Record<string, unknown>,
  id: string,
  origin: string,
): Recipe {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const positive = (v: unknown, fallback: number) =>
    Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : fallback;
  const nonNegative = (v: unknown, fallback: number) =>
    v !== undefined && v !== null && Number.isFinite(Number(v)) && Number(v) >= 0
      ? Number(v)
      : fallback;
  if (!text(raw.name).trim()) throw new Error('Rezept ohne Namen kann nicht übernommen werden.');
  const ingredients = Array.isArray(raw.ingredients)
    ? raw.ingredients.map((i: unknown) => {
        if (!i || typeof i !== 'object') throw new Error('Ungültige Zutat.');
        const item = i as Record<string, unknown>;
        const quantity =
          item.quantity === null || item.quantity === undefined || item.quantity === ''
            ? null
            : Number(String(item.quantity).replace(',', '.'));
        if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0))
          throw new Error('Ungültige Zutatenmenge.');
        return {
          name: text(item.name),
          quantity,
          unit: text(item.unit),
          ...(text(item.category) ? { category: text(item.category) } : {}),
        };
      })
    : [];
  return {
    id: uid(),
    sourceKey: `${origin}:${id}`,
    name: text(raw.name).trim(),
    description: text(raw.description),
    category: text(raw.category) || 'Sonstiges',
    servings: positive(raw.servings, 4),
    minutes: nonNegative(raw.prepTime ?? raw.minutes, 30),
    cookMinutes: nonNegative(raw.cookTime ?? raw.cookMinutes, 0),
    ingredients,
    steps: Array.isArray(raw.steps)
      ? raw.steps.filter((s): s is string => typeof s === 'string')
      : [],
    notes: text(raw.notes),
    favorite: Boolean(raw.isFavorite ?? raw.favorite),
    image: text(raw.imageUrl ?? raw.image),
    emoji: '🍽️',
    createdAt: text(raw.createdAt) || new Date().toISOString(),
    ...(text(raw.updatedAt) ? { updatedAt: text(raw.updatedAt) } : {}),
  };
}
export const totalMinutes = (recipe: Recipe) => recipe.minutes + (recipe.cookMinutes ?? 0);
export function recipeBackupOrigin(value: unknown, legacyProject: string): string {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const backup = value as Record<string, unknown>;
    if (
      backup.sourceProject === legacyProject &&
      typeof backup.sourceHousehold === 'string' &&
      backup.sourceHousehold
    )
      return `firebase:${backup.sourceHousehold}`;
  }
  return 'backup';
}
