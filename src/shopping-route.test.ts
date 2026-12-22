import { describe, expect, it } from 'vitest';
import { addAction, emptyKitchen, reduceKitchen } from './domain';
import { kauflandStations, shoppingGroups, stationFor } from './shopping-route';

describe('Kaufland-Laufweg', () => {
  it('enthält alle 18 Stationen der Zettel in Laufrichtung', () => {
    expect(kauflandStations.map((s) => s.id)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(kauflandStations[0].details).toContain('Essig');
    expect(kauflandStations[17].details).toContain('Katzenartikel');
  });
  it.each([
    ['Olivenöl', 1],
    ['Kartoffeln', 1],
    ['Knoblauch', 1],
    ['Tomaten', 1],
    ['getrocknete Tomaten', 2],
    ['gehackte Tomaten', 2],
    ['Gemüsebrühe', 2],
    ['Nüsse', 2],
    ['Nutella', 3],
    ['Burgerbrötchen', 3],
    ['Gummibärchen', 4],
    ['Schokolade', 4],
    ['Kaffeeweißer', 5],
    ['Filtertüten', 5],
    ['Rotwein', 6],
    ['Likör', 6],
    ['Jagdwurst', 7],
    ['Hähnchenbrust', 7],
    ['Rinderhackfleisch', 7],
    ['Kokosmilch', 8],
    ['Curry', 8],
    ['Wraps', 8],
    ['TK Gemüse', 9],
    ['Tiefkühlpizza', 9],
    ['Pommes', 9],
    ['Fischstäbchen', 9],
    ['Nudeln', 10],
    ['Hollandaise', 10],
    ['Pizzasauce', 10],
    ['Mehl', 10],
    ['Salz', 10],
    ['Pfeffer', 11],
    ['Paprikapulver', 11],
    ['Räucherlachs', 12],
    ['Tortellini', 12],
    ['Klöße', 12],
    ['Müsli', 13],
    ['Mayo', 13],
    ['Ketchup', 13],
    ['Eier', 14],
    ['Mozzarella', 14],
    ['Milch', 14],
    ['Butter', 14],
    ['Hefe', 14],
    ['Energy', 15],
    ['Sirup', 15],
    ['Mineralwasser', 15],
    ['Müllbeutel', 16],
    ['Gefriertüten', 16],
    ['Backpapier', 16],
    ['Shampoo', 17],
    ['Spülertabs', 17],
    ['Küchenrolle', 17],
    ['Fit', 17],
    ['Katzenfutter', 18],
    ['Katzenstreu', 18],
    ['Unbekanntes Produkt', 0],
  ])('ordnet %s Station %i zu', (name, station) => expect(stationFor({ name }, {})).toBe(station));
  it('unterscheidet frische Tomaten von Tomaten in Dosen', () => {
    expect(stationFor({ name: 'Tomaten', unit: 'Dose' }, {})).toBe(2);
    expect(stationFor({ name: 'Tomaten', unit: 'g' }, {})).toBe(1);
  });
  it('sortiert vorhandene Listen ohne Migration, lässt unbekannte Artikel am Ende und blendet leere Stationen aus', () => {
    const state = reduceKitchen(
      emptyKitchen(),
      addAction(
        ['Milch', 'Katzenfutter', 'Äpfel', 'Unbekanntes'].map((name) => ({
          name,
          quantity: null,
          unit: '',
        })),
      ),
    );
    expect(shoppingGroups(state.shopping, state).map((g) => g.id)).toEqual([1, 14, 18, 0]);
  });
  it('merkt manuelle Korrekturen haushaltsweit auch nach Entfernen und erneutem Hinzufügen und kann sie zurücksetzen', () => {
    const initial = emptyKitchen();
    const saved = reduceKitchen(initial, {
      type: 'shoppingStation',
      name: '  MILCH ',
      station: 15,
    });
    const reloaded = JSON.parse(JSON.stringify(saved));
    const added = reduceKitchen(reloaded, addAction([{ name: 'Milch', quantity: 1, unit: 'l' }]));
    expect(stationFor(added.shopping[0], added)).toBe(15);
    expect(initial.shoppingStations).toBeUndefined();
    const reset = reduceKitchen(added, { type: 'shoppingStation', name: 'Milch', station: null });
    expect(stationFor(reset.shopping[0], reset)).toBe(14);
  });
  it('übernimmt beim Zusammenführen keine falsche neue Station und verwirft ungültige Zuordnungen', () => {
    const state = reduceKitchen(emptyKitchen(), {
      type: 'shoppingStation',
      name: 'Milch',
      station: 99,
    });
    expect(stationFor({ name: 'Milch' }, state)).toBe(14);
  });
});
