import { createClient } from '@supabase/supabase-js';
import { openDB } from 'idb';
import { emptyKitchen, reduceKitchen, uid, type Action, type Kitchen } from '../domain';
import project from './project.json';

// Public browser configuration. All access remains subject to authentication and RLS.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || project.url;
const key =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || project.publishableKey;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;
export const localDB = openDB('mampfzettel-v1', 1, {
  upgrade(db) {
    db.createObjectStore('cache');
    db.createObjectStore('images');
  },
});
export interface Household {
  id: string;
  name: string;
  invite_code: string;
  owner_id: string;
}
export interface Member {
  user_id: string;
  display_name: string;
  role: string;
}
interface Pending {
  id: string;
  action: Action;
}
interface Cached {
  base: Kitchen;
  version: number;
  pending: Pending[];
}
export interface SyncView {
  state: Kitchen;
  pending: number;
  busy: boolean;
  error: string;
}
export const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message
    : error && typeof error === 'object' && 'message' in error
      ? String(error.message)
      : 'Das hat leider nicht geklappt. Bitte versuche es erneut.';

export async function householdForUser(userId: string): Promise<Household | null> {
  if (!supabase) return null;
  const db = await localDB;
  const cacheKey = `household:${userId}`;
  const cached = (await db.get('cache', cacheKey)) as Household | undefined;
  if (!navigator.onLine && cached) return cached;
  const { data, error } = await supabase
    .from('household_members')
    .select('household:households(id,name,invite_code,owner_id)')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    if (cached && /fetch|network|timeout/i.test(error.message)) return cached;
    throw error;
  }
  const result = data?.household ? (data.household as unknown as Household) : null;
  if (result) await db.put('cache', result, cacheKey);
  else await db.delete('cache', cacheKey);
  return result;
}
export async function membersForHousehold(id: string): Promise<Member[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('household_members')
    .select('user_id,display_name,role')
    .eq('household_id', id);
  if (error) throw error;
  return data as Member[];
}
export async function householdAction(
  name: 'create_household' | 'join_household' | 'leave_household',
  args: Record<string, unknown> = {},
) {
  if (!supabase) throw new Error('Die gemeinsame Küche ist noch nicht verbunden.');
  const { error } = await supabase.rpc(name, args);
  if (error) throw error;
}

/** Durable outbox + versioned compare-and-swap: concurrent devices rebase instead of overwriting. */
export class KitchenSync {
  private cache: Cached = { base: emptyKitchen(), version: 0, pending: [] };
  private syncing = false;
  private closed = false;
  private error = '';
  private mutex: Promise<unknown> = Promise.resolve();
  private storageKey: string;
  private channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
  private broadcast: BroadcastChannel | null = null;
  private household: string;
  private notify: (view: SyncView) => void;
  private preview: boolean;
  constructor(household: string, user: string, notify: (view: SyncView) => void, preview = false) {
    this.household = household;
    this.notify = notify;
    this.preview = preview;
    this.storageKey = `${preview ? 'preview' : 'kitchen'}:${user}:${household}`;
  }
  get state() {
    return this.cache.pending.reduce(
      (state, pending) => reduceKitchen(state, pending.action),
      this.cache.base,
    );
  }
  private emit() {
    if (!this.closed)
      this.notify({
        state: this.state,
        pending: this.cache.pending.length,
        busy: this.syncing,
        error: this.error,
      });
  }
  private async persist() {
    await (await localDB).put('cache', this.cache, this.storageKey);
  }
  private serialized<T>(task: () => Promise<T>): Promise<T> {
    const locked = () =>
      navigator.locks.request(this.storageKey, async () => {
        if (!this.preview)
          this.cache = (await (await localDB).get('cache', this.storageKey)) ?? this.cache;
        return task();
      });
    const next = this.mutex.then(locked, locked);
    this.mutex = next.catch(() => {});
    return next;
  }
  async start(seed?: Kitchen) {
    this.cache = (await (await localDB).get('cache', this.storageKey)) ?? {
      base: seed ?? emptyKitchen(),
      version: 0,
      pending: [],
    };
    if (this.closed) return;
    this.emit();
    this.broadcast = new BroadcastChannel(this.storageKey);
    this.broadcast.onmessage = () => {
      if (!this.preview) void this.refresh();
      else
        void this.serialized(async () => {
          this.cache = (await (await localDB).get('cache', this.storageKey)) ?? this.cache;
          this.emit();
        });
    };
    window.addEventListener('online', this.online);
    if (!this.preview && supabase) {
      this.channel = supabase
        .channel(`kitchen:${this.household}:${uid()}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'household_snapshots',
            filter: `household_id=eq.${this.household}`,
          },
          () => {
            void this.refresh();
          },
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') void this.refresh();
        });
      await this.refresh();
    }
  }
  private online = () => {
    void this.refresh();
  };
  async dispatch(action: Action) {
    await this.serialized(async () => {
      if (this.closed) throw new Error('Bitte öffne deinen Haushalt erneut.');
      if (this.preview) {
        const db = await localDB;
        const tx = db.transaction('cache', 'readwrite');
        const current: Cached = (await tx.store.get(this.storageKey)) ?? this.cache;
        this.cache = { ...current, base: reduceKitchen(current.base, action), pending: [] };
        await tx.store.put(this.cache, this.storageKey);
        await tx.done;
      } else {
        this.cache.pending.push({ id: uid(), action });
        try {
          await this.persist();
        } catch (error) {
          this.cache.pending.pop();
          throw error;
        }
      }
      this.emit();
      this.broadcast?.postMessage('changed');
    });
    if (!this.preview) void this.flush();
  }
  async refresh() {
    if (this.closed || this.preview || !supabase || !navigator.onLine) return;
    // Never hold the local outbox lock while waiting for the network. A slow
    // connection must not block checking or deleting the next shopping item.
    const { data, error } = await supabase!
      .from('household_snapshots')
      .select('state,version')
      .eq('household_id', this.household)
      .single();
    await this.serialized(async () => {
      if (this.closed) return;
      if (error) {
        this.error = errorText(error);
        this.emit();
        return;
      }
      if (Number(data.version) >= this.cache.version) {
        this.cache.base = data.state as Kitchen;
        this.cache.version = Number(data.version);
      }
      this.error = '';
      await this.persist();
      this.emit();
    });
    await this.flush();
  }
  async flush() {
    if (this.syncing || this.closed || this.preview || !supabase || !navigator.onLine) return;
    this.syncing = true;
    this.emit();
    try {
      let conflicts = 0;
      while (this.cache.pending.length && !this.closed && navigator.onLine) {
        const request = await this.serialized(async () => {
          const pending = this.cache.pending[0];
          return pending
            ? {
                pending,
                version: this.cache.version,
                state: reduceKitchen(this.cache.base, pending.action),
              }
            : null;
        });
        if (!request) break;
        const { data, error } = await supabase!.rpc('commit_snapshot', {
          p_household: this.household,
          p_version: request.version,
          p_state: request.state,
          p_operation: request.pending.id,
        });
        if (error) throw error;
        const response = data as { applied: boolean; version: number; state: Kitchen };
        const result = await this.serialized(async () => {
          if (response.version >= this.cache.version) {
            this.cache.base = response.state;
            this.cache.version = response.version;
          }
          if (response.applied)
            this.cache.pending = this.cache.pending.filter((p) => p.id !== request.pending.id);
          await this.persist();
          this.error = '';
          this.emit();
          this.broadcast?.postMessage('changed');
          return response;
        });
        if (!result.applied && ++conflicts > 12)
          throw new Error(
            'Gerade ändern mehrere Personen die Liste. Bitte gleich erneut synchronisieren.',
          );
      }
    } catch (error) {
      this.error = errorText(error);
    } finally {
      this.syncing = false;
      this.emit();
    }
  }
  async waitForSync() {
    await this.mutex;
    if (this.preview) return;
    while (this.syncing && !this.closed) await new Promise((resolve) => setTimeout(resolve, 50));
    await this.flush();
    if (this.cache.pending.length)
      throw new Error(
        'Noch nicht vollständig übertragen. Bitte Verbindung prüfen und erneut synchronisieren.',
      );
  }
  close() {
    this.closed = true;
    window.removeEventListener('online', this.online);
    this.broadcast?.close();
    if (this.channel) void supabase?.removeChannel(this.channel);
  }
}

export async function savePhoto(
  file: File | Blob,
  household: string,
  recipeId: string,
  preview: boolean,
  preserveOriginal = false,
): Promise<string> {
  if (file.size > 8 * 1024 * 1024) throw new Error('Bitte ein Bild mit höchstens 8 MB wählen.');
  let blob: Blob;
  if (preserveOriginal) {
    if (
      file.size > 5 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    )
      throw new Error(
        'Das Originalbild muss JPEG, PNG oder WebP sein und darf höchstens 5 MB groß sein.',
      );
    blob = file;
  } else {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const factor = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht verarbeitet werden.'))),
        'image/jpeg',
        0.82,
      ),
    );
  }
  const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${household}/${recipeId}/${uid()}.${extension}`;
  if (!preview) {
    if (!supabase || !navigator.onLine)
      throw new Error('Für ein neues Foto brauchst du eine Internetverbindung.');
    const { error } = await supabase.storage
      .from('recipe-images')
      .upload(path, blob, { upsert: false, contentType: blob.type });
    if (error) throw error;
  }
  await (await localDB).put('images', blob, path);
  return `storage:${path}`;
}
export async function photoBlob(image: string): Promise<Blob | null> {
  if (!image.startsWith('storage:')) return null;
  const path = image.slice(8);
  const db = await localDB;
  const cached = (await db.get('images', path)) as Blob | undefined;
  if (cached) return cached;
  if (!supabase || !navigator.onLine) return null;
  const { data, error } = await supabase.storage.from('recipe-images').download(path);
  if (error) throw error;
  await db.put('images', data, path);
  return data;
}
