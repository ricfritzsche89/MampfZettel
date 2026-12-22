import type { Ingredient, Kitchen } from './domain';

export const kauflandStations = [
  {
    id: 1,
    title: 'Obst, Gemüse, Öl & Essig',
    details: 'Öle, Essig, Obst, Gemüse, Kartoffeln, Knoblauch',
  },
  {
    id: 2,
    title: 'Nüsse, Gläser & Kochhelfer',
    details:
      'Nüsse, getrocknete Tomaten, Rotkraut, Obst im Glas, Dosentomaten, Brühe, Maggi, Fix, Fond',
  },
  {
    id: 3,
    title: 'Brot & süße Aufstriche',
    details: 'Kuchen, Marmelade, Honig, Nutella, Brötchen, Toast, Brot, Burgerbrötchen, Zwieback',
  },
  {
    id: 4,
    title: 'Süßigkeiten & Knabbereien',
    details: 'Gummibärchen, Pralinen, Schokolade, Chips, Kekse',
  },
  { id: 5, title: 'Kaffee, Tee & Kakao', details: 'Tee, Filtertüten, Kaffeeweißer, Kaffee, Kakao' },
  { id: 6, title: 'Wein & Spirituosen', details: 'Wein, Sekt, Schnaps, Likör' },
  {
    id: 7,
    title: 'Fleisch & Wurst',
    details: 'Wurst, Jagdwurst, Streichwurst, Wiener, Hähnchen-, Schweine- und Rindfleisch',
  },
  { id: 8, title: 'Wraps & Kokosmilch', details: 'Wraps, Kokosmilch, Curry' },
  {
    id: 9,
    title: 'Tiefkühlprodukte',
    details: 'Tiefkühlpizza, Pommes, Tiefkühlgemüse, Kuchen und Obst aus der Tiefkühlung',
  },
  {
    id: 10,
    title: 'Nudeln, Reis & Backzutaten',
    details: 'Nudeln, Sauce Hollandaise, Pizzasauce, Reis, Mehl, Salz, Backzutaten',
  },
  { id: 11, title: 'Gewürze', details: 'Gewürze und getrocknete Kräuter' },
  {
    id: 12,
    title: 'Fisch & frische Fertigteige',
    details: 'Räucherlachs, Garnelen, gekühlte Aufstriche, Klöße, Tortellini, Knödel',
  },
  {
    id: 13,
    title: 'Müsli, Konserven & Saucen',
    details: 'Kellogg’s, Müsli, Dosenessen, Fertiggerichte, Mayo, Ketchup',
  },
  {
    id: 14,
    title: 'Eier, Käse & Milchprodukte',
    details:
      'Eier, Mozzarella, Weichkäse, Parmesan, Käse am Stück, Käse, Frischkäse, Hefe, Butter, Joghurt, Milch, Quark, Sahne, Schmand',
  },
  { id: 15, title: 'Getränke', details: 'Energy, Sirup, Getränke' },
  {
    id: 16,
    title: 'Beutel, Folien & Backpapier',
    details: 'Müllbeutel, Alufolie, Backpapier, Gefriertüten',
  },
  {
    id: 17,
    title: 'Drogerie & Haushalt',
    details:
      'Shampoo, Haarwäsche, Hygieneartikel, Klopapier, Küchenrolle, Spülertabs, Spülmittel (Fit), Waschmittel',
  },
  { id: 18, title: 'Katzenartikel', details: 'Katzenartikel' },
] as const;

export const articleKey = (name: string) =>
  name.trim().toLocaleLowerCase('de-DE').replace(/\s+/g, ' ');
const simplify = (value: string) =>
  articleKey(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss');

// Specific locations precede broad food names: coconut milk is not dairy, frozen
// vegetables are not fresh produce, and canned tomatoes are not fresh tomatoes.
const rules: [number, RegExp][] = [
  [18, /katzen|katze|katzenstreu|katzenfutter|whiskas|felix\b/],
  [
    17,
    /shampoo|haarwasche|dusch|seife|deo\b|zahnpasta|zahnburst|hygiene|tampon|binde\b|toilettenpapier|klopapier|kuchenrolle|kuchenpapier|spul|waschmittel|weichspuler|reiniger|^fit$/,
  ],
  [16, /mullbeutel|mulltute|alufolie|frischhaltefolie|backpapier|gefrier(beutel|tute)/],
  [9, /\btk\b|tiefkuhl|tiefgefroren|gefroren|pommes|fischstabchen|eiscreme|speiseeis/],
  [8, /wrap|tortilla|kokosmilch|kokoscreme|curry/],
  [3, /nutella|nuss.nougat|marmelade|konfiture|honig/],
  [13, /thunfisch.*(dose|konserv)|dosen.*fisch/],
  [
    12,
    /raucherlachs|garnelen|krabben|lachs|fisch|hering|tortellini|gnocchi|knodel|kloss|kloesse|aufstrich/,
  ],
  [
    2,
    /nuss|mandel|cashew|erdnuss|pistaz|walnuss|haselnuss|getrocknete.*tomat|tomat.*getrocknet|dosentomat|tomatenmark|tomat.*(dose|konserv|glas)|passierte.*tomat|gehackte.*tomat|rotkraut|rotkohl|apfelmus|obst.*glas|bruh|maggi|\bfix\b|\bfond\b/,
  ],
  [3, /marmelade|konfiture|honig|nutella|nuss.nougat|kuchen|brot|brotchen|toast|zwieback/],
  [4, /gummibar|praline|schokolad|chips|keks|bonbon/],
  [5, /kaffee|filtertute|kaffeefilter|kakao|\btee\b/],
  [6, /\bwein\b|rotwein|weisswein|sekt|schnaps|likor|vodka|wodka|rum\b|whisky|whiskey|gin\b/],
  [
    10,
    /hollandaise|pizzas(oss|auc)|nudel|spaghetti|pasta|penne|fusilli|lasagne|\breis\b|basmati|risotto|mehl|\bsalz\b|zucker|backpulver|vanillinzucker|vanillezucker|speisestarke|backzutat|trockenhefe|kuverture/,
  ],
  [
    11,
    /gewurz|pfeffer|paprikapulver|cayenne|zimt|muskat|oregano|thymian|rosmarin|kreuzkummel|kummel|lorbeer|nelken|getrocknete.*kraut/,
  ],
  [
    13,
    /kellogg|musli|cornflakes|cerealien|haferflock|dosenessen|fertiggericht|konserve|thunfisch|mayonnaise|mayo\b|ketchup|senf/,
  ],
  [
    14,
    /\beier\b|\bei\b|mozzarella|weichkase|parmesan|feta|gouda|emmentaler|camembert|kase|hefe|butter|joghurt|jogurt|milch|quark|sahne|schmand|creme fraiche|skyr|kefir/,
  ],
  [
    7,
    /fleisch|wurst|wiener|hahn|huhn|huhner|pute|schwein|rind|hack|bacon|speck|schinken|salami|schnitzel|roulade|gulasch|steak/,
  ],
  [15, /energy|energie|sirup|getrank|wasser|saft|cola|limonade|limo\b|fanta|sprite|bier/],
  [
    1,
    /\bol\b|olivenol|sonnenblumenol|rapsol|essig|obst|gemuse|kartoffel|knoblauch|zwiebel|tomat|paprika|gurke|salat|karotte|mohre|brokkoli|blumenkohl|zucchini|aubergine|pilz|champignon|spinat|kurbis|lauch|sellerie|apfel|apfel|banane|birne|zitrone|limette|orange|mandarine|beere|traube|avocado|ingwer|petersilie|schnittlauch|basilikum/,
  ],
];

export function stationFor(
  item: Pick<Ingredient, 'name' | 'category'> & Partial<Pick<Ingredient, 'unit'>>,
  state: Pick<Kitchen, 'shoppingStations'>,
): number {
  const saved = state.shoppingStations?.[articleKey(item.name)];
  if (saved !== undefined && Number.isInteger(saved) && saved >= 0 && saved <= 18) return saved;
  const name = simplify(item.name);
  // Explicit frozen labels always win over the product name.
  if (/tiefkuhl|tiefgefroren|gefroren|\btk\b/.test(name)) return 9;
  if (/tomat/.test(name) && /dose|glas/.test(simplify(item.unit ?? ''))) return 2;
  for (const [station, pattern] of rules) if (pattern.test(name)) return station;
  const category = simplify(item.category ?? '');
  if (/obst|gemuse/.test(category)) return 1;
  if (/fleisch/.test(category)) return 7;
  if (/getrank/.test(category)) return 15;
  return 0;
}

export function shoppingGroups(
  items: Kitchen['shopping'],
  state: Pick<Kitchen, 'shoppingStations'>,
) {
  return [
    ...kauflandStations,
    {
      id: 0,
      title: 'Noch zuordnen',
      details: 'Station auswählen – wir merken uns eure Zuordnung.',
    },
  ]
    .map((station) => ({
      ...station,
      items: items.filter((item) => stationFor(item, state) === station.id),
    }))
    .filter((group) => group.items.length > 0);
}
