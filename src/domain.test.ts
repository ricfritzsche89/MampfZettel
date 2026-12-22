import { describe, expect, it } from 'vitest';
import {
  aggregate,
  emptyKitchen,
  normalizeLegacyRecipe,
  parseItem,
  recipeBackupOrigin,
  reduceKitchen,
  scale,
  totalMinutes,
  weekDates,
} from './domain';
describe('Mengen ohne Datenverlust', () => {
  it('verschiebt abgehakte Artikel nach erledigt und entfernt nur die gewählten Einträge', () => {
    const state = reduceKitchen(emptyKitchen(), {
      type: 'add',
      items: [
        { id: 'a', name: 'Milch', quantity: 1, unit: 'l', category: 'Kühlregal' },
        { id: 'b', name: 'Brot', quantity: 1, unit: 'Stück', category: 'Vorrat' },
      ],
    });
    const checked = reduceKitchen(state, { type: 'bought', id: 'a', value: true });
    expect(checked.shopping.filter((i) => !i.bought).map((i) => i.id)).toEqual(['b']);
    expect(checked.shopping.filter((i) => i.bought).map((i) => i.id)).toEqual(['a']);
    const cleaned = reduceKitchen(checked, {
      type: 'remove',
      ids: checked.shopping.filter((i) => i.bought).map((i) => i.id),
    });
    expect(cleaned.shopping.map((i) => i.id)).toEqual(['b']);
    expect(cleaned.shoppingTrash?.map((i) => i.id)).toEqual(['a']);
    const restored = reduceKitchen(JSON.parse(JSON.stringify(cleaned)), {
      type: 'restoreShopping',
      ids: ['a'],
    });
    expect(restored.shopping.find((i) => i.id === 'a')).toEqual(checked.shopping[0]);
    expect(state.shopping).toHaveLength(2);
  });
  it('löscht einzelne offene Artikel und wiederholtes Löschen erzeugt keine Duplikate im Papierkorb', () => {
    const state = reduceKitchen(emptyKitchen(), {
      type: 'add',
      items: [{ id: 'a', name: 'Milch', quantity: 1, unit: 'l', category: 'Kühlregal' }],
    });
    const deleted = reduceKitchen(state, { type: 'remove', ids: ['a'] });
    const twice = reduceKitchen(deleted, { type: 'remove', ids: ['a'] });
    expect(twice.shopping).toHaveLength(0);
    expect(twice.shoppingTrash).toHaveLength(1);
    const restored = reduceKitchen(twice, { type: 'restoreShopping', ids: ['a'] });
    expect(reduceKitchen(restored, { type: 'restoreShopping', ids: ['a'] }).shopping).toHaveLength(
      1,
    );
  });
  it('summiert wiederholte Zutaten und kompatible Einheiten', () =>
    expect(
      aggregate([
        { name: 'Mehl', quantity: 200, unit: 'g' },
        { name: ' mehl ', quantity: 0.3, unit: 'kg' },
      ]),
    ).toEqual([{ name: 'Mehl', quantity: 500, unit: 'g' }]));
  it('addiert 100 + 200 + 300 wirklich zu 600', () => {
    const state = {
      ...emptyKitchen(),
      shopping: [
        { id: '1', name: 'Mehl', quantity: 100, unit: 'g', category: 'Vorrat', bought: false },
      ],
    };
    const next = reduceKitchen(state, {
      type: 'add',
      items: [200, 300].map((quantity) => ({
        id: 'x',
        name: 'Mehl',
        quantity,
        unit: 'g',
        category: 'Vorrat',
      })),
    });
    expect(next.shopping[0].quantity).toBe(600);
    expect(state.shopping[0].quantity).toBe(100);
  });
  it('führt gekaufte Artikel mit neuer Menge wieder als offen', () => {
    const state = {
      ...emptyKitchen(),
      shopping: [
        { id: '1', name: 'Milch', quantity: 500, unit: 'ml', category: 'Getränke', bought: true },
      ],
    };
    expect(
      reduceKitchen(state, {
        type: 'add',
        items: [{ id: '2', name: 'Milch', quantity: 1, unit: 'l', category: 'Getränke' }],
      }).shopping[0],
    ).toMatchObject({ quantity: 1000, unit: 'ml', bought: false });
  });
  it('trennt nicht umrechenbare Einheiten', () =>
    expect(
      aggregate([
        { name: 'Tomaten', quantity: 2, unit: 'Dose' },
        { name: 'Tomaten', quantity: 300, unit: 'g' },
      ]),
    ).toHaveLength(2));
  it('liest Kommazahlen und kompakte Einheiten', () =>
    expect(parseItem('1,5l Milch')).toEqual({ name: 'Milch', quantity: 1500, unit: 'ml' }));
});
describe('Rezeptumzug', () => {
  it('bewahrt getrennte Kochzeiten, Null-Minuten und Änderungszeitpunkt', () => {
    const recipe = normalizeLegacyRecipe(
      { name: 'Ofengericht', prepTime: 0, cookTime: 45, updatedAt: '2026-08-31T12:00:00Z' },
      'a',
      'firebase:home',
    );
    expect(recipe).toMatchObject({
      minutes: 0,
      cookMinutes: 45,
      updatedAt: '2026-08-31T12:00:00Z',
    });
    expect(totalMinutes(recipe)).toBe(45);
  });
  it('erkennt dieselbe Herkunft bei Original-Sicherung und direktem Firebase-Import', () => {
    expect(
      recipeBackupOrigin(
        { sourceProject: 'old-project', sourceHousehold: 'FritzHoff' },
        'old-project',
      ),
    ).toBe('firebase:FritzHoff');
    expect(
      recipeBackupOrigin({ sourceProject: 'other', sourceHousehold: 'FritzHoff' }, 'old-project'),
    ).toBe('backup');
  });
  it('erhält Bilder, Notizen, Schritte, Favoriten und fehlende Mengen', () => {
    const recipe = normalizeLegacyRecipe(
      {
        name: 'Omas Suppe',
        imageUrl: 'data:image/jpeg;base64,abc',
        isFavorite: true,
        servings: 4,
        prepTime: 45,
        notes: 'Von Oma',
        steps: ['Kochen'],
        ingredients: [{ name: 'Salz', quantity: null, unit: 'Prise' }],
      },
      'old-id',
      'firebase:house',
    );
    expect(recipe).toMatchObject({
      image: 'data:image/jpeg;base64,abc',
      notes: 'Von Oma',
      favorite: true,
      minutes: 45,
      sourceKey: 'firebase:house:old-id',
      steps: ['Kochen'],
    });
    expect(scale(recipe, 2)[0].quantity).toBeNull();
  });
  it('legt beim wiederholten Import keine Dublette an', () => {
    const first = normalizeLegacyRecipe({ name: 'Suppe' }, 'a', 'legacy');
    const second = normalizeLegacyRecipe({ name: 'Suppe' }, 'a', 'legacy');
    const state = reduceKitchen(reduceKitchen(emptyKitchen(), { type: 'recipe', value: first }), {
      type: 'recipe',
      value: second,
    });
    expect(state.recipes).toHaveLength(1);
  });
  it('weist ungültige Mengen zurück', () =>
    expect(() =>
      normalizeLegacyRecipe(
        { name: 'X', ingredients: [{ name: 'Mehl', quantity: 'oops' }] },
        'x',
        'old',
      ),
    ).toThrow());
  it('plant korrekt über den Jahreswechsel', () =>
    expect(weekDates(0, new Date(2026, 11, 31))).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]));
});
