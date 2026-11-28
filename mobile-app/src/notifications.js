// Movie night reminders, scheduled on this phone (they arrive even if the app is closed).
// When the host changes the times, the next time the app checks in they're rescheduled.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { fmtTime } from './format';

const ON_WEB = Platform.OS === 'web';
const PREFS = 'goodreelhunting.reminders'; // { [nightId]: false } when turned off
const KINDS = ['tomorrow', 'hour', 'doors', 'tenMin', 'reveal'];
const idFor = (nightId, kind) => `grh-${nightId}-${kind}`;

let ready = false;
export function setupNotifications() {
  if (ON_WEB || ready) return;
  ready = true;
  // Show reminders even while the app is open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('movie-night', {
      name: 'Movie night reminders',
      importance: Notifications.AndroidImportance.HIGH,
    }).catch(() => {});
  }
}

export async function askPermission() {
  if (ON_WEB) return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch { return false; }
}

async function prefs() {
  try { return JSON.parse((await AsyncStorage.getItem(PREFS)) || '{}'); } catch { return {}; }
}
export async function remindersOn(nightId) { return (await prefs())[nightId] !== false; }
export async function setRemindersOn(nightId, on) {
  const p = await prefs();
  if (on) delete p[nightId]; else p[nightId] = false;
  try { await AsyncStorage.setItem(PREFS, JSON.stringify(p)); } catch { /* ignore */ }
}

export async function cancelReminders(nightId) {
  if (ON_WEB) return;
  await Promise.all(KINDS.map((k) => Notifications.cancelScheduledNotificationAsync(idFor(nightId, k)).catch(() => {})));
}

// What to send, and when, for this person.
export function plan(v) {
  const mySnacks = (v.snacks || []).filter((s) => s.mine).map((s) => s.name);
  const nudge = !v.myPick ? 'You haven\'t picked a movie yet — drop yours in the bucket!' : mySnacks.length ? `Don't forget: you're bringing ${mySnacks.join(' & ')}.` : 'Your secret pick is in the bucket. 🤫';
  return [
    { kind: 'tomorrow', at: v.arriveAt - 24 * 3600e3, title: `🎬 ${v.title} is tomorrow!`, body: `Arrive by ${fmtTime(v.arriveAt)}. ${nudge}` },
    { kind: 'hour', at: v.arriveAt - 3600e3, title: '🍿 Doors open in 1 hour', body: `${v.title} — arrive by ${fmtTime(v.arriveAt)}. ${nudge}` },
    { kind: 'doors', at: v.arriveAt, title: '🎟️ Doors are open!', body: 'Picks are locked. Clues about tonight\'s movie are starting — guess early for more points!' },
    { kind: 'tenMin', at: v.startAt - 10 * 60e3, title: '🎬 Showtime in 10 minutes', body: 'Grab your snacks and find your seat!' },
    { kind: 'reveal', at: v.startAt, title: '🎉 The movie is being revealed!', body: `Open ${v.title} to see what you're watching.` },
  ];
}

// Schedule (or reschedule) this night's reminders. `v` is the night as this person sees it.
export async function scheduleReminders(v) {
  if (ON_WEB) return;
  await cancelReminders(v.id);
  if (v.stage === 'showtime' || !(await remindersOn(v.id))) return;
  const perm = await Notifications.getPermissionsAsync().catch(() => null);
  if (!perm?.granted) return;
  const soon = Date.now() + 15 * 1000;
  for (const r of plan(v)) {
    if (r.at <= soon) continue; // only future reminders
    if (r.kind === 'tomorrow' && v.arriveAt - Date.now() < 30 * 3600e3) continue; // not useful if it's nearly tomorrow already
    await Notifications.scheduleNotificationAsync({
      identifier: idFor(v.id, r.kind),
      content: { title: r.title, body: r.body, data: { nightId: v.id }, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'movie-night' },
    }).catch(() => {});
  }
}

// Tapping a reminder opens that movie night.
export function onReminderTap(open) {
  if (ON_WEB) return () => {};
  // If a reminder tap launched the app, open that night (only once per tap).
  Notifications.getLastNotificationResponseAsync().then(async (r) => {
    const id = r?.notification?.request?.content?.data?.nightId;
    if (!id) return;
    const key = `${r.notification.request.identifier}@${r.notification.date}`;
    const seen = await AsyncStorage.getItem('goodreelhunting.lastTap').catch(() => null);
    if (seen === key) return;
    await AsyncStorage.setItem('goodreelhunting.lastTap', key).catch(() => {});
    open(id);
  }).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const id = r?.notification?.request?.content?.data?.nightId;
    if (id) open(id);
  });
  return () => sub.remove();
}
