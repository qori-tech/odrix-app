type Storage = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; removeItem: (key: string) => void };
const PREFERENCE = 'nego.auth.remember';

/** Remembered sessions use localStorage; other sessions stay in the current tab. */
export function createBrowserAuthStorage(local?: Storage, tab?: Storage) {
  const memory = new Map<string, string>();
  const read = (store: Storage | undefined, key: string) => { try { return store?.getItem(key) ?? null; } catch { return null; } };
  const remove = (store: Storage | undefined, key: string) => { try { store?.removeItem(key); } catch { /* Storage may be unavailable in private browsers. */ } };
  let remember = read(local, PREFERENCE) !== 'tab';
  return {
    setRemember(value: boolean) {
      remember = value;
      try { local?.setItem(PREFERENCE, value ? 'local' : 'tab'); } catch { /* In-memory fallback remains usable. */ }
    },
    storage: {
      getItem(key: string) { return memory.get(key) ?? read(tab, key) ?? read(local, key); },
      setItem(key: string, value: string) {
        // Remove both previous copies before falling back to memory.
        remove(local, key); remove(tab, key); memory.set(key, value);
        try { const target = remember ? local : tab; if (target) { target.setItem(key, value); memory.delete(key); } } catch { /* Keep the in-memory session. */ }
      },
      removeItem(key: string) { memory.delete(key); remove(local, key); remove(tab, key); },
    },
  };
}
