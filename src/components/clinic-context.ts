import { createContext, useContext } from 'react';
import type { ClinicStore } from './clinic-store';

// Keep the context identity stable when Fast Refresh reloads the provider.
export const ClinicContext = createContext<ClinicStore | null>(null);

export function useClinicStore() {
  const store = useContext(ClinicContext);
  if (!store) throw new Error('ClinicProvider is required.');
  return store;
}
