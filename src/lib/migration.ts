import legacyConfig from './legacy-config.json';
import { normalizeLegacyRecipe, recipeBackupOrigin, type Kitchen, type Recipe } from '../domain';
import { photoBlob, savePhoto, type KitchenSync } from './backend';

export interface LegacyRecord {
  id: string;
  recipe: Recipe;
  raw: Record<string, unknown>;
}
export interface LegacyRead {
  householdId: string;
  records: LegacyRecord[];
}
export async function readOldRecipes(
  method: 'google' | 'password',
  email = '',
  password = '',
  householdOverride = '',
): Promise<LegacyRead> {
  // Named, in-memory auth. The old default Firebase app and all old documents stay untouched.
  const [
    { initializeApp, getApps },
    {
      initializeAuth,
      getAuth,
      inMemoryPersistence,
      signInWithEmailAndPassword,
      signInWithPopup,
      GoogleAuthProvider,
    },
    { getFirestore, getDoc, getDocs, doc, collection },
  ] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const name = 'mampfzettel-readonly-import';
  const existing = getApps().find((app) => app.name === name);
  const app = existing ?? initializeApp(legacyConfig, name);
  const auth = existing ? getAuth(app) : initializeAuth(app, { persistence: inMemoryPersistence });
  const user =
    auth.currentUser ??
    (method === 'google'
      ? (await signInWithPopup(auth, new GoogleAuthProvider())).user
      : (await signInWithEmailAndPassword(auth, email.trim(), password)).user);
  const db = getFirestore(app);
  const profile = await getDoc(doc(db, 'users', user.uid));
  const householdId = householdOverride.trim() || profile.data()?.householdId;
  if (typeof householdId !== 'string' || !householdId)
    throw new Error(
      'Kein alter Haushalt gefunden. Kopiere seine ID aus dem Profil der bisherigen App.',
    );
  const snapshot = await getDocs(collection(db, 'households', householdId, 'recipes'));
  return {
    householdId,
    records: snapshot.docs.map((record) => ({
      id: record.id,
      raw: record.data(),
      recipe: normalizeLegacyRecipe(record.data(), record.id, `firebase:${householdId}`),
    })),
  };
}
export function readRecipeFile(value: unknown): LegacyRecord[] {
  const recipes = Array.isArray(value)
    ? value
    : value && typeof value === 'object' && 'recipes' in value
      ? (value as { recipes: unknown }).recipes
      : null;
  if (!Array.isArray(recipes) || recipes.length > 2000)
    throw new Error('Die Datei muss eine Rezeptliste mit höchstens 2.000 Rezepten enthalten.');
  return recipes.map((raw, index) => {
    if (!raw || typeof raw !== 'object') throw new Error(`Rezept ${index + 1} ist ungültig.`);
    const record = raw as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id : `record-${index}`;
    const recipe = normalizeLegacyRecipe(
      record,
      id,
      recipeBackupOrigin(value, legacyConfig.projectId),
    );
    if (typeof record.sourceKey === 'string') recipe.sourceKey = record.sourceKey;
    return { id, raw: record, recipe };
  });
}
export async function importRecipes(
  records: LegacyRecord[],
  kitchen: Kitchen,
  household: string,
  preview: boolean,
  sync: KitchenSync,
  progress: (done: number, name: string) => void,
) {
  const known = new Set(kitchen.recipes.map((recipe) => recipe.sourceKey));
  const result = { imported: 0, skipped: 0, failed: [] as { name: string; error: string }[] };
  for (const [index, record] of records.entries()) {
    progress(index, record.recipe.name);
    if (known.has(record.recipe.sourceKey)) {
      result.skipped++;
      continue;
    }
    try {
      // Upgrade imports made by the first release while keeping recipe IDs and plans intact.
      const previous = record.recipe.sourceKey?.startsWith('firebase:')
        ? kitchen.recipes.find((item) => item.sourceKey === `backup:${record.id}`)
        : undefined;
      const recipe = { ...record.recipe, ...(previous ? { id: previous.id } : {}) };
      if (recipe.image) {
        if (!/^(data:image\/(jpeg|png|webp);base64,|https:\/\/)/i.test(recipe.image))
          throw new Error('Dieses Bildformat wird nicht unterstützt.');
        const response = await fetch(recipe.image, {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (!response.ok)
          throw new Error(`Bild konnte nicht geladen werden (HTTP ${response.status}).`);
        const blob = await response.blob();
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type))
          throw new Error('Das Rezeptbild ist kein unterstütztes Bild.');
        recipe.image = await savePhoto(blob, household, recipe.id, preview, true);
      }
      await sync.dispatch({ type: 'recipe', value: recipe });
      await sync.waitForSync();
      known.add(recipe.sourceKey);
      result.imported++;
    } catch (error) {
      result.failed.push({
        name: record.recipe.name,
        error: error instanceof Error ? error.message : 'Übernahme fehlgeschlagen.',
      });
    }
  }
  progress(records.length, 'Fertig');
  return result;
}
export function downloadJSON(value: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportRecipes(recipes: Recipe[]) {
  const result = [];
  for (const recipe of recipes) {
    const copy = { ...recipe };
    if (recipe.image.startsWith('storage:')) {
      const blob = await photoBlob(recipe.image);
      if (!blob)
        throw new Error(
          `Das Bild zu „${recipe.name}“ ist gerade nicht verfügbar. Bitte online erneut sichern.`,
        );
      copy.image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
    result.push(copy);
  }
  downloadJSON(
    { app: 'MampfZettel', schemaVersion: 1, exportedAt: new Date().toISOString(), recipes: result },
    `mampfzettel-rezepte-${new Date().toISOString().slice(0, 10)}.json`,
  );
}
