// Themes. The host picks one per movie night; everyone's app follows it.
// `t`, `fonts` and `copy` are the *current* theme — they're updated in place by
// applyTheme(), and the app redraws itself after a change.

const base = {
  good: '#7fc88a', bad: '#ff5560', onInk: '#2a1410',
  tabBar: 'rgba(18,13,11,0.97)', tabOn: 'rgba(244,182,63,0.1)', clockBg: '#140808', placeholder: '#8a7760',
  leaderBg: '#1a1513', leaderRing: '#6b625a', glow: 'rgba(255,200,100,0.5)', curtain: ['#7a0c12', '#a8141c', '#5e080c'],
  bulbs: true, statusBar: 'light', dotEdge: '#2a0507', heroText: null,
};

export const themes = {
  marquee: {
    ...base,
    bg: '#120d0b', bg2: '#1c1310', panel: '#231815', panel2: '#2d1f1a', line: '#4a332b',
    ink: '#f7ead0', muted: '#c2ad8d', red: '#a8141c', redDeep: '#6e0b10', redBright: '#d0242d',
    gold: '#f4b63f', goldSoft: '#ffd77a', goldDark: '#9a6514', onGold: '#3a1606',
    bulb: '#fff3c4', bulbGlow: '#ffc94a', bulbOff: '#5c3a1c',
    labelBg: '#f7ead0', labelFg: '#6e0b10', ticketBg: '#f7ead0', ticketFg: '#2a1410', ticketKicker: '#a8141c',
    marquee: ['#d0242d', '#a8141c', '#6e0b10'], marqueeBorder: '#f4b63f',
    stage: { planning: '#f4b63f', seating: '#ff7a3d', previews: '#ff3b4a', showtime: '#ffe27a' },
  },
  tapes: {
    ...base,
    bg: '#0a0a0f', bg2: '#14141c', panel: '#17171f', panel2: '#1e1e29', line: '#33334a',
    ink: '#ece9f5', muted: '#9b98b6', red: '#c4166c', redDeep: '#5c0a33', redBright: '#ff2e88',
    gold: '#19e3e3', goldSoft: '#8ff7f7', goldDark: '#0a8a8a', onGold: '#04262a',
    bulb: '#b8fbfb', bulbGlow: '#19e3e3', bulbOff: '#262636', good: '#7dffb0',
    labelBg: '#ff2e88', labelFg: '#ffffff', ticketBg: '#ece9f5', ticketFg: '#14141c', ticketKicker: '#c4166c',
    marquee: ['#1b1030', '#0d0d18', '#10202a'], marqueeBorder: '#ff2e88', bulbs: false,
    tabBar: 'rgba(10,10,15,0.97)', tabOn: 'rgba(25,227,227,0.1)', clockBg: '#050508', placeholder: '#6d6a88',
    leaderBg: '#050508', leaderRing: '#0b2a4a', glow: 'rgba(25,227,227,0.6)', curtain: ['#1b1030', '#ff2e88', '#0d0d18'], dotEdge: '#0a0a0f',
    stage: { planning: '#19e3e3', seating: '#ff2e88', previews: '#ffe14d', showtime: '#ffffff' },
  },
  storybook: {
    ...base,
    bg: '#f4e6d3', bg2: '#fbf2e6', panel: '#fffaf1', panel2: '#fff3e3', line: '#e2c9ae',
    ink: '#4b2d2a', muted: '#8a6a5e', red: '#e7889c', redDeep: '#b65a70', redBright: '#e7889c',
    gold: '#d9a441', goldSoft: '#b87a1f', goldDark: '#a87a24', onGold: '#3a2510', onInk: '#fffaf1',
    bulb: '#fffbe9', bulbGlow: '#f3c95c', bulbOff: '#f0d9c4', good: '#3f8a5a',
    labelBg: '#fffaf1', labelFg: '#b65a70', ticketBg: '#8fc7b8', ticketFg: '#24413a', ticketKicker: '#24413a',
    marquee: ['#f6b3c1', '#ee9fb0', '#e7889c'], marqueeBorder: '#d9a441',
    tabBar: 'rgba(255,250,241,0.97)', tabOn: 'rgba(217,164,65,0.15)', clockBg: '#fffaf1', placeholder: '#b09888',
    leaderBg: '#f4e6d3', leaderRing: '#f6b3c1', glow: 'rgba(120,50,60,0.2)', curtain: ['#f6b3c1', '#e7889c', '#fffaf1'],
    statusBar: 'dark', dotEdge: '#e7889c', heroText: '#fffaf1',
    stage: { planning: '#b65a70', seating: '#4f8f80', previews: '#c8702a', showtime: '#b65a70' },
  },
  twist: {
    ...base,
    bg: '#0d1311', bg2: '#131b18', panel: '#17201d', panel2: '#1c2723', line: '#2e3c36',
    ink: '#dbe3dd', muted: '#8fa198', red: '#34504a', redDeep: '#1c2b27', redBright: '#567a6f',
    gold: '#c9b27a', goldSoft: '#e4d4a4', goldDark: '#7d6c43', onGold: '#1c1a12',
    bulb: '#efe8cf', bulbGlow: '#d3c38c', bulbOff: '#26322d', good: '#9fd0b0',
    labelBg: '#dbe3dd', labelFg: '#1c2b27', ticketBg: '#dbe3dd', ticketFg: '#17201d', ticketKicker: '#34504a',
    marquee: ['#2d433d', '#22342f', '#17221f'], marqueeBorder: '#5c6f67',
    tabBar: 'rgba(13,19,17,0.97)', tabOn: 'rgba(201,178,122,0.1)', clockBg: '#0a0f0d', placeholder: '#6c7d75',
    leaderBg: '#0a0f0d', leaderRing: '#2b3833', glow: 'rgba(220,230,200,0.3)', curtain: ['#22342f', '#2d433d', '#17221f'], dotEdge: '#0d1311',
    stage: { planning: '#c9b27a', seating: '#9fd0b0', previews: '#e46a5a', showtime: '#efe8cf' },
  },
};

const FONTS = {
  marquee: { display: 'Limelight_400Regular', num: 'BebasNeue_400Regular' },
  tapes: { display: 'VT323_400Regular', num: 'VT323_400Regular' },
  storybook: { display: 'Jost_500Medium', num: 'Jost_500Medium' },
  twist: { display: 'CormorantGaramond_600SemiBold_Italic', num: 'BebasNeue_400Regular' },
};
const body = { body: 'WorkSans_400Regular', bodyMed: 'WorkSans_500Medium', bodySemi: 'WorkSans_600SemiBold', bodyBold: 'WorkSans_700Bold' };
const storyBody = { body: 'Jost_400Regular', bodyMed: 'Jost_500Medium', bodySemi: 'Jost_600SemiBold', bodyBold: 'Jost_600SemiBold' };

const COPY = {
  marquee: { labels: { planning: 'COMING SOON', seating: 'NOW SEATING', previews: 'PREVIEWS', showtime: 'NOW SHOWING' }, reveal: 'The movie is…' },
  tapes: { labels: { planning: 'REWINDING', seating: 'TRACKING', previews: 'CUE', showtime: '▶ PLAY' }, reveal: 'Now playing…' },
  storybook: { labels: { planning: 'CHAPTER ONE', seating: 'CHAPTER TWO', previews: 'CHAPTER THREE', showtime: 'THE FEATURE' }, reveal: 'And now, presenting…' },
  twist: { labels: { planning: "SOMETHING'S COMING", seating: "THEY'RE ARRIVING", previews: "DON'T LOOK BACK", showtime: 'THE TWIST' }, reveal: 'The twist is…' },
};

// For the host's theme picker.
export const THEME_LIST = [
  { id: 'marquee', name: 'Marquee', desc: 'Light bulbs & velvet', swatch: ['#a8141c', '#f4b63f', '#120d0b'] },
  { id: 'tapes', name: 'TAPES', desc: 'VHS night', swatch: ['#ff2e88', '#19e3e3', '#0a0a0f'] },
  { id: 'storybook', name: 'Storybook', desc: 'Pastel & symmetrical', swatch: ['#e7889c', '#8fc7b8', '#f4e6d3'] },
  { id: 'twist', name: 'Plot Twist', desc: 'Moody & mysterious', swatch: ['#34504a', '#c9b27a', '#0d1311'] },
];

export const t = { ...themes.marquee };
export const fonts = { ...FONTS.marquee, ...body };
export const copy = { ...COPY.marquee };
export let currentTheme = 'marquee';

// Switch the current theme. Returns true if it actually changed.
export function applyTheme(name) {
  const id = themes[name] ? name : 'marquee';
  if (id === currentTheme) return false;
  currentTheme = id;
  for (const k of Object.keys(t)) delete t[k];
  Object.assign(t, themes[id]);
  Object.assign(fonts, FONTS[id], id === 'storybook' ? storyBody : body);
  Object.assign(copy, COPY[id]);
  return true;
}
