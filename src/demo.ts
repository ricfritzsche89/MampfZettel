import { emptyKitchen, type Kitchen, type Recipe } from './domain';
export function demoKitchen(): Kitchen {
  const make = (
    id: string,
    name: string,
    emoji: string,
    minutes: number,
    category: string,
    ingredients: Recipe['ingredients'],
    steps: string[],
  ): Recipe => ({
    id,
    name,
    emoji,
    minutes,
    category,
    ingredients,
    steps,
    servings: 2,
    description: 'Einfach gekocht. Gemeinsam genossen.',
    favorite: id === 'pasta',
    notes: '',
    image: '',
    createdAt: new Date().toISOString(),
  });
  return {
    ...emptyKitchen(),
    recipes: [
      make(
        'pasta',
        'Cremige Zitronenpasta',
        '🍋',
        20,
        'Pasta',
        [
          { name: 'Spaghetti', quantity: 250, unit: 'g' },
          { name: 'Zitrone', quantity: 1, unit: 'Stück' },
          { name: 'Sahne', quantity: 150, unit: 'ml' },
          { name: 'Parmesan', quantity: 50, unit: 'g' },
        ],
        [
          'Spaghetti in Salzwasser bissfest kochen. Etwas Kochwasser aufheben.',
          'Zitronenabrieb mit Sahne kurz erwärmen. Pasta und Parmesan unterheben.',
          'Mit Zitronensaft, Pfeffer und etwas Kochwasser cremig rühren.',
        ],
      ),
      make(
        'salad',
        'Bunter Ofengemüse-Bowl',
        '🥗',
        35,
        'Vegetarisch',
        [
          { name: 'Süßkartoffeln', quantity: 400, unit: 'g' },
          { name: 'Kichererbsen', quantity: 1, unit: 'Dose' },
          { name: 'Feta', quantity: 150, unit: 'g' },
        ],
        [
          'Gemüse würfeln und mit Öl und Gewürzen mischen.',
          'Bei 200 °C etwa 25 Minuten rösten.',
          'Mit Kichererbsen und Feta anrichten.',
        ],
      ),
      make(
        'curry',
        'Kokos-Curry mit Reis',
        '🍛',
        30,
        'Schnell & einfach',
        [
          { name: 'Reis', quantity: 200, unit: 'g' },
          { name: 'Kokosmilch', quantity: 400, unit: 'ml' },
          { name: 'Brokkoli', quantity: 1, unit: 'Stück' },
        ],
        [
          'Reis nach Packungsangabe kochen.',
          'Gemüse anbraten, Curry und Kokosmilch zugeben.',
          'Zehn Minuten köcheln und mit Reis servieren.',
        ],
      ),
    ],
    shopping: [
      {
        id: 's1',
        name: 'Cherrytomaten',
        quantity: 250,
        unit: 'g',
        category: 'Obst & Gemüse',
        bought: false,
      },
      {
        id: 's2',
        name: 'Avocados',
        quantity: 2,
        unit: 'Stück',
        category: 'Obst & Gemüse',
        bought: false,
      },
      { id: 's3', name: 'Hafermilch', quantity: 1, unit: 'l', category: 'Getränke', bought: false },
      { id: 's4', name: 'Feta', quantity: 150, unit: 'g', category: 'Kühlregal', bought: false },
      { id: 's5', name: 'Brot', quantity: 1, unit: 'Stück', category: 'Vorrat', bought: true },
    ],
    favorites: [
      { id: 'f1', name: 'Hafermilch', quantity: 1, unit: 'l', category: 'Getränke' },
      { id: 'f2', name: 'Eier', quantity: 6, unit: 'Stück', category: 'Kühlregal' },
      { id: 'f3', name: 'Bananen', quantity: 4, unit: 'Stück', category: 'Obst & Gemüse' },
    ],
  };
}
