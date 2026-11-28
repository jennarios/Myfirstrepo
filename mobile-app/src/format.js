export const metaLine = (mv) => [mv.year, mv.rating, mv.runtime && `${mv.runtime}m`].filter(Boolean).join(' · ');
export const money = (a) => `${a.estimated ? '~' : ''}$${a.price}`;
export const moneyWords = (a) => `${a.estimated ? 'about ' : ''}$${a.price}`;
export const pad = (n) => String(n).padStart(2, '0');
export const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const fmtDay = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtMinutes = (mins) => {
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
