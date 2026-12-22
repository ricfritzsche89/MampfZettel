import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyKitchen, type Kitchen } from '../domain';

const fake = vi.hoisted(() => ({
  cache: new Map<string, unknown>(),
  rpc: vi.fn(),
  single: vi.fn(),
}));
vi.mock('idb', () => ({
  openDB: () =>
    Promise.resolve({
      get: async (_: string, key: string) => structuredClone(fake.cache.get(key)),
      put: async (_: string, value: unknown, key: string) => {
        fake.cache.set(key, structuredClone(value));
      },
    }),
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: fake.rpc,
    from: () => ({ select: () => ({ eq: () => ({ single: fake.single }) }) }),
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: vi.fn(),
  }),
}));
import { KitchenSync } from './backend';
const milk = {
  id: 'milk',
  name: 'Milch',
  quantity: 1,
  unit: 'l',
  category: 'Kühlregal',
  bought: false,
};
const seed = () => ({ ...emptyKitchen(), shopping: [milk] });
beforeEach(() => {
  fake.cache.clear();
  fake.rpc.mockReset();
  fake.single.mockReset();
  fake.single.mockResolvedValue({ data: { state: seed(), version: 1 }, error: null });
  vi.stubGlobal('navigator', {
    onLine: true,
    locks: { request: async (_: string, task: () => unknown) => task() },
  });
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      postMessage() {}
      close() {}
    },
  );
});
describe('Einkaufsaktionen bei langsamer Verbindung', () => {
  it('löscht lokal sofort, während eine frühere Änderung noch auf den Server wartet', async () => {
    let finish!: (value: unknown) => void;
    fake.rpc
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockImplementation(async (_: string, args: { p_state: Kitchen; p_version: number }) => ({
        data: { applied: true, version: args.p_version + 1, state: args.p_state },
        error: null,
      }));
    const sync = new KitchenSync('house', 'user', () => {});
    await sync.start();
    await sync.dispatch({ type: 'bought', id: 'milk', value: true });
    await vi.waitFor(() => expect(fake.rpc).toHaveBeenCalledTimes(1));
    await sync.dispatch({ type: 'remove', ids: ['milk'] });
    expect(sync.state.shopping).toHaveLength(0);
    expect(sync.state.shoppingTrash).toHaveLength(1);
    const first = fake.rpc.mock.calls[0][1];
    finish({ data: { applied: true, version: 2, state: first.p_state }, error: null });
    await sync.waitForSync();
    expect(sync.state.shopping).toHaveLength(0);
    expect(fake.rpc).toHaveBeenCalledTimes(2);
    sync.close();
  });
  it('behält nach einem Versionskonflikt fremde Änderungen und die eigene Löschung', async () => {
    const remote = { ...seed(), recipes: [{ id: 'recipe', name: 'Unverändert' }] };
    fake.rpc
      .mockResolvedValueOnce({ data: { applied: false, version: 2, state: remote }, error: null })
      .mockImplementation(async (_: string, args: { p_state: Kitchen; p_version: number }) => ({
        data: { applied: true, version: args.p_version + 1, state: args.p_state },
        error: null,
      }));
    const sync = new KitchenSync('house', 'user', () => {});
    await sync.start();
    await sync.dispatch({ type: 'remove', ids: ['milk'] });
    await sync.waitForSync();
    expect(sync.state.shopping).toHaveLength(0);
    expect(sync.state.recipes[0].id).toBe('recipe');
    sync.close();
  });
  it('blockiert Abhaken nicht durch einen langsamen Refresh', async () => {
    const sync = new KitchenSync('house', 'user', () => {});
    await sync.start();
    let finish!: (value: unknown) => void;
    fake.single.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const refresh = sync.refresh();
    fake.rpc.mockImplementation(
      async (_: string, args: { p_state: Kitchen; p_version: number }) => ({
        data: { applied: true, version: args.p_version + 1, state: args.p_state },
        error: null,
      }),
    );
    await sync.dispatch({ type: 'bought', id: 'milk', value: true });
    expect(sync.state.shopping[0].bought).toBe(true);
    await sync.waitForSync();
    finish({ data: { state: seed(), version: 1 }, error: null });
    await refresh;
    expect(sync.state.shopping[0].bought).toBe(true);
    sync.close();
  });
});
