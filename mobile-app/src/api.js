import AsyncStorage from '@react-native-async-storage/async-storage';

// The live server. For local testing: EXPO_PUBLIC_API_URL=http://<your-mac-ip>:3000 npx expo start
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://good-reel-hunting.onrender.com').replace(/\/$/, '');

export async function api(path, body) {
  let r;
  try {
    r = await fetch(API_URL + path, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : undefined);
  } catch {
    throw new Error('Can\'t reach the server. Check your internet — if it\'s been quiet a while, it may take ~30 seconds to wake up.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}

// Which movie nights this phone has joined, and its secret token for each.
const KEY = 'goodreelhunting.nights';
export const local = {
  async nights() {
    try { return JSON.parse((await AsyncStorage.getItem(KEY)) || '{}'); } catch { return {}; }
  },
  async saveNight(id, info) {
    const all = await this.nights();
    all[id] = { ...all[id], ...info };
    try { await AsyncStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
  },
};
