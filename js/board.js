// Red Sea Run — private group leaderboard (Firebase project kingdom-streetz, Firestore REST, collection rsrGroups).
// What is shared: a made-up nickname, best score, distance and this week's best. Never a typed name, so nothing personal leaves the device.
const BASE = 'https://firestore.googleapis.com/v1/projects/kingdom-streetz/databases/(default)/documents/rsrGroups/';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = n => { const a = new Uint32Array(n); crypto.getRandomValues(a); return [...a]; };
export const newCode = () => rnd(8).map(x => ABC[x % ABC.length]).join('');
export const newId = () => rnd(12).map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 8);
export const showCode = c => c.slice(0, 4) + '-' + c.slice(4);
const FEEL = ['Brave', 'Joyful', 'Kind', 'Faithful', 'Gentle', 'Happy', 'Bold', 'Swift', 'Bright', 'Cheerful', 'Patient', 'Merry'];
const WHO = { Lion: '🦁', Lamb: '🐑', Eagle: '🦅', Dove: '🕊️', Camel: '🐫', Fish: '🐟', Bear: '🐻', Deer: '🦌', Whale: '🐳', Owl: '🦉', Bee: '🐝', Fox: '🦊' };
export const newNick = () => { const [a, b] = rnd(2), w = Object.keys(WHO); return FEEL[a % FEEL.length] + ' ' + w[b % w.length]; };
export const nickIcon = n => WHO[String(n).split(' ')[1]] || '🏃';
export const weekKey = (d = new Date()) => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`; };
async function call(path, opt = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try {
    const r = await fetch(BASE + path, { ...opt, signal: c.signal });
    if (!r.ok) { const e = new Error('http ' + r.status); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(t); }
}
export async function list(code) {
  const j = await call(`${code}/scores?pageSize=100`), n = v => Math.max(0, Number(v && v.integerValue) || 0);
  return (j.documents || []).map(d => { const f = d.fields || {}; return { id: d.name.split('/').pop(), nick: String((f.nick && f.nick.stringValue) || 'Runner').slice(0, 24), best: n(f.best), dist: n(f.dist), week: String((f.week && f.week.stringValue) || ''), wbest: n(f.wbest) }; });
}
export const put = (code, b) => call(`${code}/scores/${b.pid}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { nick: { stringValue: b.nick }, best: { integerValue: String(Math.floor(b.best)) }, dist: { integerValue: String(Math.floor(b.dist)) }, week: { stringValue: b.week }, wbest: { integerValue: String(Math.floor(b.wbest)) } } }) });
export const remove = (code, pid) => call(`${code}/scores/${pid}`, { method: 'DELETE' });
