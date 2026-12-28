import { createBrowserAuthStorage } from './browser-auth-storage';

let controller: ReturnType<typeof createBrowserAuthStorage> | undefined;
function getController() {
  if (!controller) {
    let local: Storage | undefined, tab: Storage | undefined;
    try { if (typeof window !== 'undefined') local = window.localStorage; } catch { /* Optional browser storage. */ }
    try { if (typeof window !== 'undefined') tab = window.sessionStorage; } catch { /* Optional browser storage. */ }
    controller = createBrowserAuthStorage(local, tab);
  }
  return controller;
}
export const authStorage = {
  getItem: (key: string) => getController().storage.getItem(key),
  setItem: (key: string, value: string) => getController().storage.setItem(key, value),
  removeItem: (key: string) => getController().storage.removeItem(key),
};
export function setRememberSession(remember: boolean) { getController().setRemember(remember); }
