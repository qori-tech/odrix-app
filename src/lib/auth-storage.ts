import AsyncStorage from '@react-native-async-storage/async-storage';

let remember = true;
const memory = new Map<string, string>();
export function setRememberSession(value: boolean) { remember = value; }
export const authStorage = {
  async getItem(key: string) { return memory.get(key) ?? await AsyncStorage.getItem(key); },
  async setItem(key: string, value: string) {
    if (remember) { await AsyncStorage.setItem(key, value); memory.delete(key); }
    else { memory.set(key, value); await AsyncStorage.removeItem(key); }
  },
  async removeItem(key: string) { memory.delete(key); await AsyncStorage.removeItem(key); },
};
