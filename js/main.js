// Red Sea Run — a Temple Run–style endless runner through the parted Red Sea (Exodus 14)
// Built on the Kingdom Streetz engine: rigged humans, generative hymn music, particle FX.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { makeHuman, animateHuman, disposeHuman, SKIN_TONES, HAIR_COLS, CLOTH_COLS, OUTFITS, PATTERNS, HAIR_STYLES, randomLook } from './human.js';
import { roundedBox } from './models.js';
import { FX } from './fx.js';
import { Music } from './music.js';
import { Narrator } from './voice.js';
import { CHAPTERS } from './story.js';
import * as Board from './board.js';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const ri = n => Math.floor(Math.random() * n);
const pick = a => a[ri(a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const angLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const fmt = n => Math.floor(n).toLocaleString('en-GB');
const XMAS = (() => { const d = new Date(), m = d.getMonth(); return m === 11 || (m === 0 && d.getDate() <= 6); })();

/* =========================================================
   SCRIPTURE (King James Version, public domain)
   ========================================================= */
const MILESTONES = [
  ['Speak unto the children of Israel, that they go forward.', 'Exodus 14:15'],
  ['When thou passest through the waters, I will be with thee.', 'Isaiah 43:2'],
  ['Let us lay aside every weight, and the sin which doth so easily beset us, and let us run with patience the race that is set before us.', 'Hebrews 12:1'],
  ['Resist the devil, and he will flee from you.', 'James 4:7'],
  ['Put on the whole armour of God, that ye may be able to stand against the wiles of the devil.', 'Ephesians 6:11'],
  ['Thy word have I hid in mine heart, that I might not sin against thee.', 'Psalm 119:11'],
  ['By my God have I leaped over a wall.', 'Psalm 18:29'],
  ['They shall run, and not be weary; and they shall walk, and not faint.', 'Isaiah 40:31'],
  ['I press toward the mark for the prize of the high calling of God in Christ Jesus.', 'Philippians 3:14'],
  ['The LORD is my strength and song, and he is become my salvation.', 'Exodus 15:2'],
  ['So run, that ye may obtain.', '1 Corinthians 9:24'],
  ['Thy word is a lamp unto my feet, and a light unto my path.', 'Psalm 119:105'],
  ['God is faithful, who will not suffer you to be tempted above that ye are able; but will with the temptation also make a way to escape.', '1 Corinthians 10:13'],
  ['He will not fail thee, nor forsake thee.', 'Deuteronomy 31:6'],
];
const OVER_VERSES = [
  ['For a just man falleth seven times, and riseth up again.', 'Proverbs 24:16'],
  ['The LORD shall fight for you, and ye shall hold your peace.', 'Exodus 14:14'],
  ['Fear ye not, stand still, and see the salvation of the LORD.', 'Exodus 14:13'],
  ['I can do all things through Christ which strengtheneth me.', 'Philippians 4:13'],
  ['Be strong and of a good courage; be not afraid.', 'Joshua 1:9'],
];
const SCROLLS = [
  { t: 'Stand Still', v: 'Fear ye not, stand still, and see the salvation of the LORD, which he will shew to you to day.', r: 'Exodus 14:13' },
  { t: 'The Battle Is His', v: 'The LORD shall fight for you, and ye shall hold your peace.', r: 'Exodus 14:14' },
  { t: 'Go Forward', v: 'Wherefore criest thou unto me? speak unto the children of Israel, that they go forward.', r: 'Exodus 14:15' },
  { t: 'Walls of Water', v: 'And the children of Israel went into the midst of the sea upon the dry ground: and the waters were a wall unto them on their right hand, and on their left.', r: 'Exodus 14:22' },
  { t: 'Pillar of Fire', v: 'And the LORD went before them by day in a pillar of a cloud, to lead them the way; and by night in a pillar of fire, to give them light.', r: 'Exodus 13:21' },
  { t: 'Bread from Heaven', v: 'Behold, I will rain bread from heaven for you.', r: 'Exodus 16:4' },
  { t: 'The Song of Moses', v: 'The LORD is my strength and song, and he is become my salvation: he is my God.', r: 'Exodus 15:2' },
  { t: 'Through the Waters', v: 'When thou passest through the waters, I will be with thee; and through the rivers, they shall not overflow thee.', r: 'Isaiah 43:2' },
  { t: "Eagles' Wings", v: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary.', r: 'Isaiah 40:31' },
  { t: 'Refuge', v: 'God is our refuge and strength, a very present help in trouble.', r: 'Psalm 46:1' },
  { t: 'The Race', v: 'Let us run with patience the race that is set before us, looking unto Jesus the author and finisher of our faith.', r: 'Hebrews 12:1-2' },
  { t: 'Good Courage', v: 'Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.', r: 'Joshua 1:9' },
];
const DAY_VERSES = [...MILESTONES, ...OVER_VERSES, ...SCROLLS.map(s => [s.v, s.r])];

/* ---------- worlds: the journey from the Red Sea, through the wilderness, to Jericho ---------- */
const WORLDS = XMAS ? ['sea', 'wild', 'jordan', 'jericho', 'bethlehem'] : ['sea', 'wild', 'jordan', 'jericho'], WORLD_LEN = 1500;
const WORLD_INFO = {
  sea: { n: 'The Red Sea', e: '🌊', v: ['And the children of Israel went into the midst of the sea upon the dry ground.', 'Exodus 14:22'], say: 'Go forward!' },
  wild: { n: 'The Wilderness', e: '🏜️', v: ['And thou shalt remember all the way which the LORD thy God led thee these forty years in the wilderness.', 'Deuteronomy 8:2'], say: 'Follow the cloud!' },
  jordan: { n: 'The Jordan', e: '🏞️', v: ['And the priests that bare the ark of the covenant of the LORD stood firm on dry ground in the midst of Jordan.', 'Joshua 3:17'], say: 'Cross over!' },
  bethlehem: { n: 'Bethlehem', e: '⭐', v: ['For unto you is born this day in the city of David a Saviour, which is Christ the Lord.', 'Luke 2:11'], say: 'Glory to God!' },
  jericho: { n: 'Jericho', e: '🧱', v: ['By faith the walls of Jericho fell down, after they were compassed about seven days.', 'Hebrews 11:30'], say: 'Shout!' },
};
const WILD_PAL = { top: [52, 120, 210], mid: [140, 185, 235], hor: [250, 226, 182], fog: [236, 214, 176], light: 1.15, sun: [255, 242, 215] };
const JORDAN_PAL = { top: [64, 132, 205], mid: [150, 196, 228], hor: [232, 236, 210], fog: [196, 214, 200], light: 1.1, sun: [255, 246, 226] };
const SONG_FOR = { sea: 'Joyful, Joyful, We Adore Thee', wild: 'Amazing Grace', jordan: 'Joyful, Joyful, We Adore Thee', jericho: 'When the Saints Go Marching In', bethlehem: 'Joy to the World' };
const BETH_PAL = { top: [8, 12, 40], mid: [26, 32, 84], hor: [78, 64, 128], fog: [36, 34, 78], light: 0.78, sun: [200, 210, 255] };
const MAGI = { gold: { e: '🪙', n: 'Gold' }, frank: { e: '🏺', n: 'Frankincense' }, myrrh: { e: '⚱️', n: 'Myrrh' } };
const JERICHO_PAL = { top: [58, 70, 140], mid: [222, 132, 92], hor: [255, 198, 128], fog: [226, 160, 118], light: 1.0, sun: [255, 188, 128] };
let startWorld = 0, curTheme = 'sea', worldEnter = 0;
let story = null, nextTokAt = 0, tokN = 0, wonT = 0, wonShown = false; // the story chapter being played, if any
const themeAt = d => story ? story.world : WORLDS[(startWorld + Math.floor(d / WORLD_LEN)) % WORLDS.length];

/* ---------- companions who run with you ---------- */
const PETS = {
  lamb: { e: '🐑', n: 'Lamb', cost: 250, d: 'Runs in the next lane and gathers the manna there' },
  donkey: { e: '🫏', n: 'Donkey', cost: 400, d: 'Carries 25% extra manna home after every run' },
  dove: { e: '🕊️', n: 'Dove', cost: 350, d: 'Your Spirit meter fills 30% faster' },
};
/* ---------- sins to leap, duck and dodge; temptations to avoid ---------- */
const SIN_WORDS = {
  rock: ['LIES', 'GOSSIP', 'BAD WORDS', 'GRUMBLING', 'CHEATING', 'LAZINESS', 'MOCKING'],
  pool: ['DOUBT', 'DESPAIR', 'WORRY'],
  arch: ['PRIDE', 'ANGER', 'HATRED', 'ENVY', 'JEALOUSY', 'BOASTING', 'UNFORGIVENESS'],
  block: ['STEALING', 'GREED', 'IDOLATRY', 'BULLYING', 'DISOBEDIENCE', 'SELFISHNESS', 'REVENGE'],
  wheel: ['FEAR'], snake: ['THE TEMPTER'],
};
const TEMPTS = { calf: 'IDOLS', fruit: 'FORBIDDEN FRUIT', silver: 'LOVE OF MONEY' };
/* ---------- gifts from God: the armour of God (Ephesians 6), Grace, the Holy Spirit ---------- */
const ARMOR = ['belt', 'breast', 'shoes', 'shield', 'helmet', 'sword'];
const PW = {
  belt: { e: '🥋', n: 'Belt of Truth', dur: 8, d: 'Temptations are exposed and turn into manna', v: ['Stand therefore, having your loins girt about with truth, and having on the breastplate of righteousness.', 'Ephesians 6:14'] },
  breast: { e: '🦺', n: 'Breastplate of Righteousness', dur: 9, d: "Stumbles can't hurt you", v: ['Stand therefore, having your loins girt about with truth, and having on the breastplate of righteousness.', 'Ephesians 6:14'] },
  shoes: { e: '👡', n: 'Gospel Shoes', dur: 8, d: 'Your feet leap and duck sin by themselves', v: ['And your feet shod with the preparation of the gospel of peace.', 'Ephesians 6:15'] },
  shield: { e: '🛡️', n: 'Shield of Faith', dur: 9, d: 'Blocks the next sin or temptation', v: ['Above all, taking the shield of faith, wherewith ye shall be able to quench all the fiery darts of the wicked.', 'Ephesians 6:16'] },
  helmet: { e: '⛑️', n: 'Helmet of Salvation', dur: 0, d: 'Saves you once if you are caught', v: ['And take the helmet of salvation, and the sword of the Spirit, which is the word of God.', 'Ephesians 6:17'] },
  sword: { e: '⚔️', n: 'Sword of the Spirit', dur: 7, d: 'Cuts down every sin in your way', v: ['For the word of God is quick, and powerful, and sharper than any twoedged sword.', 'Hebrews 4:12'] },
  grace: { e: '✝️', n: 'Grace', dur: 10, d: 'Every manna counts double', v: ['And of his fulness have all we received, and grace for grace.', 'John 1:16'] },
  dove: { e: '🕊️', n: 'Holy Spirit', dur: 0, d: 'Fills your Spirit meter', v: ['And the Holy Ghost descended in a bodily shape like a dove upon him.', 'Luke 3:22'] },
  staff: { e: '🪄', n: "Shepherd's Staff", dur: 9, d: 'Draws manna to you', v: ['Thy rod and thy staff they comfort me.', 'Psalm 23:4'] },
  rod: { e: '🌊', n: "Moses' Rod", dur: 7, d: 'The path is parted!', v: ['Lift thou up thy rod, and stretch out thine hand over the sea, and divide it.', 'Exodus 14:16'] },
  sling: { e: '🎯', n: "David's Sling", dur: 9, d: 'Stones knock down sin', v: ['So David prevailed over the Philistine with a sling and with a stone.', '1 Samuel 17:50'] },
  sun: { e: '☀️', n: "Joshua's Long Day", dur: 7, d: 'Everything slows down', v: ['And the sun stood still, and the moon stayed.', 'Joshua 10:13'] },
  fire: { e: '🔥', n: 'Chariot of Fire', dur: 5, d: 'Burst through every sin!', v: ['Behold, there appeared a chariot of fire, and horses of fire.', '2 Kings 2:11'] },
  jar: { e: '🏺', n: 'Never-Empty Jar', dur: 9, d: 'Manna keeps pouring out', v: ['And the barrel of meal wasted not, neither did the cruse of oil fail.', '1 Kings 17:16'] },
  lamp: { e: '🪔', n: 'Lamp to My Feet', dur: 12, d: 'Follow the safest path', v: ['Thy word is a lamp unto my feet, and a light unto my path.', 'Psalm 119:105'] },
};
const EXTRA = ['rod', 'sling', 'sun', 'fire', 'jar', 'lamp'];
const X = { rod: 0, sling: 0, sun: 0, fire: 0, jar: 0, lamp: 0 }; // seconds left of each
const clearX = () => { for (const k of EXTRA) X[k] = 0; };
const GIFTS = [
  { t: 'Wisdom', d: 'Knowing the right thing to do, and doing it God’s way.' },
  { t: 'Knowledge', d: 'Understanding the truth that God shows us.' },
  { t: 'Faith', d: 'Trusting God completely, even when it looks impossible.' },
  { t: 'Healing', d: 'God working through His people to make the sick well.' },
  { t: 'Miracles', d: 'God doing wonders that only He can do, like parting the sea.' },
  { t: 'Prophecy', d: 'Speaking God’s message to build people up and encourage them.' },
  { t: 'Discerning of spirits', d: 'Telling the difference between what is from God and what is not.' },
  { t: 'Tongues', d: 'Praying and praising God in languages given by the Spirit.' },
  { t: 'Interpretation of tongues', d: 'Explaining what was spoken in tongues so the church is helped.' },
];

/* =========================================================
   SAVE
   ========================================================= */
const KEY = 'redSeaRun.v2';
const todayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayIndex = () => { const d = new Date(); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000); };
const DEFAULT_LOOK = { body: 'm', skin: '#8d5524', hair: '#141010', eyes: '#3b2416', hairStyle: 'headcloth', clothCol: '#3f6db3', outfit: 'robe', robeCol: '#e6d3a8', top: '#e6d3a8', pattern: 'plain', bottom: '#5c4b3a', shoes: '#6b3a1e', beard: false, glasses: false, earrings: false, bag: false, watch: false, cross: false };
function fresh() {
  return { v: 2, name: '', look: null, bank: 0, best: 0, bestDist: 0, fruits: [], ach: [], scrolls: [], gifts: [], top: [], hints: {}, mlevel: 1, mdone: [],
    stats: { runs: 0, manna: 0, dist: 0, jumps: 0, slides: 0, turns: 0, powers: 0, revives: 0, praise: 0, cut: 0, full: 0 },
    set: { speak: false, vol: 0.8, music: 0.5, style: 'fm', shake: true, quality: 'auto', hints: true, vibe: true, diff: 'normal', pad: false, text: 'normal', motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full' }, headstart: false, worlds: ['sea'], world: 'sea', pets: [], pet: null, story: {}, board: null,
    daily: { last: null, streak: 0, done: null, gift: null } };
}
/* ---------- family players: each child keeps their own progress ---------- */
const PKEY = 'redSeaRun.players';
function loadPlayers() { try { const o = JSON.parse(localStorage.getItem(PKEY) || 'null'); if (o && o.list && o.list.length) return o; } catch (e) { /* storage unavailable */ } return { list: [{ id: 'p1', name: '' }], cur: 'p1' }; }
let PL = loadPlayers();
const keyFor = id => id === 'p1' ? KEY : KEY + '.' + id;
function savePlayers() { try { localStorage.setItem(PKEY, JSON.stringify(PL)); } catch (e) { /* ignore */ } }
function load() { const o = loadRaw(); if (XMAS && !o.worlds.includes('bethlehem')) o.worlds.push('bethlehem'); return o; }
function loadRaw() {
  try {
    const o = JSON.parse(localStorage.getItem(keyFor(PL.cur)) || 'null');
    if (o && o.v === 2) { const f = fresh(); for (const k of ['stats', 'set', 'daily', 'hints']) o[k] = Object.assign(f[k], o[k] || {}); return Object.assign(f, o); }
  } catch (e) { /* storage unavailable */ }
  return fresh();
}
let S = load();

function save() {
  try { localStorage.setItem(keyFor(PL.cur), JSON.stringify(S)); } catch (e) { /* ignore */ }
  const me = PL.list.find(x => x.id === PL.cur); if (me && me.name !== (S.name || '')) { me.name = S.name || ''; savePlayers(); }
}
const look = () => Object.assign({}, DEFAULT_LOOK, S.look || {});

/* =========================================================
   FRUIT OF THE SPIRIT, ACHIEVEMENTS, DAILY
   ========================================================= */
const FRUITS = [
  { id: 'love', e: '❤️', name: 'Love', cost: 150, d: 'Start every run holding the Shield of Faith.' },
  { id: 'joy', e: '😊', name: 'Joy', cost: 250, d: 'Every manna is worth double points.' },
  { id: 'peace', e: '🕊️', name: 'Peace', cost: 200, d: 'Recover from a stumble twice as fast.' },
  { id: 'patience', e: '⏳', name: 'Patience', cost: 300, d: 'Power-ups last 50% longer.' },
  { id: 'kindness', e: '🤝', name: 'Kindness', cost: 200, d: "The Shepherd's Staff reaches twice as far." },
  { id: 'goodness', e: '🌟', name: 'Goodness', cost: 400, d: 'Earn 25% more score on every run.' },
  { id: 'faith', e: '🙏', name: 'Faithfulness', cost: 500, d: 'Rise again once per run when you are caught.' },
  { id: 'gentle', e: '🍃', name: 'Gentleness', cost: 350, d: 'The pace quickens more gently.' },
  { id: 'self', e: '🧘', name: 'Self-control', cost: 250, d: 'A wider window to make each turn.' },
];
const has = id => S.fruits.includes(id);
let R = null; // current run stats
const ACH = [
  { id: 'run1', e: '👣', n: 'First Steps', d: 'Finish your first run', c: () => S.stats.runs >= 1 },
  { id: 'd500', e: '🌊', n: 'Into the Sea', d: 'Run 500 m in one run', c: () => R && R.dist >= 500 },
  { id: 'd1500', e: '🌅', n: 'Morning Watch', d: 'Run 1,500 m in one run', c: () => R && R.dist >= 1500 },
  { id: 'd3000', e: '🏝️', n: 'The Far Shore', d: 'Run 3,000 m in one run', c: () => R && R.dist >= 3000 },
  { id: 'm100', e: '🍞', n: 'Daily Bread', d: 'Gather 100 manna in one run', c: () => R && R.manna >= 100 },
  { id: 'm300', e: '🧺', n: 'Basket Full', d: 'Gather 300 manna in one run', c: () => R && R.manna >= 300 },
  { id: 'tot2k', e: '🏺', n: 'Omer Jar', d: 'Gather 2,000 manna in total', c: () => S.stats.manna >= 2000 },
  { id: 'turn25', e: '↪️', n: 'Narrow Way', d: 'Make 25 turns in one run', c: () => R && R.turns >= 25 },
  { id: 'jump100', e: '🦘', n: 'Leaped a Wall', d: 'Jump 100 obstacles in total', c: () => S.stats.jumps >= 100 },
  { id: 'slide100', e: '🛷', n: 'Low and Humble', d: 'Slide under 100 arches in total', c: () => S.stats.slides >= 100 },
  { id: 'shield', e: '🛡️', n: 'Quenched the Darts', d: 'Let the Shield of Faith block a sin', c: () => R && R.blocked >= 1 },
  { id: 'eagle', e: '🦅', n: "Eagles' Wings", d: 'Praise and soar on eagles\' wings', c: () => R && R.eagle >= 1 },
  { id: 'armor', e: '⚔️', n: 'Whole Armour of God', d: 'Put on all six pieces in one run', c: () => S.stats.full >= 1 },
  { id: 'cut25', e: '📖', n: 'It Is Written', d: 'Cut down 25 sins with the Sword of the Spirit', c: () => S.stats.cut >= 25 },
  { id: 'resist', e: '🙅', n: 'Flee Temptation', d: 'Run 1,000 m without touching temptation', c: () => R && R.dist >= 1000 && R.tempted === 0 },
  { id: 'gifts9', e: '🎁', n: 'Gifts of the Spirit', d: 'Receive all nine gifts of the Spirit', c: () => S.gifts.length >= GIFTS.length },
  { id: 'scroll1', e: '📜', n: 'Seeker', d: 'Find a hidden scroll', c: () => S.scrolls.length >= 1 },
  { id: 'scrollAll', e: '📚', n: 'Scribe', d: 'Find all 12 scrolls', c: () => S.scrolls.length >= SCROLLS.length },
  { id: 'fruit1', e: '🍇', n: 'Fruitful', d: 'Grow a Fruit of the Spirit', c: () => S.fruits.length >= 1 },
  { id: 'fruitAll', e: '🌳', n: 'Planted by Rivers', d: 'Grow all nine fruits', c: () => S.fruits.length >= FRUITS.length },
  { id: 'clean', e: '✨', n: 'Sure-Footed', d: 'Run 1,000 m without stumbling', c: () => R && R.dist >= 1000 && R.stumbles === 0 },
  { id: 'revive', e: '🙌', n: 'Rise Again', d: 'Rise again after being caught', c: () => S.stats.revives >= 1 },
  { id: 'daily', e: '📅', n: 'Faithful Daily', d: 'Complete a daily challenge', c: () => !!S.daily.done },
  { id: 'streak3', e: '🔥', n: 'Three-Day Streak', d: 'Visit 3 days in a row', c: () => S.daily.streak >= 3 },
  { id: 'lvl5', e: '⭐', n: 'Pressing On', d: 'Reach mission level 5', c: () => S.mlevel >= 5 },
  { id: 'pet', e: '🐑', n: 'A Faithful Friend', d: 'Adopt a companion', c: () => S.pets.length >= 1 },
  { id: 'wild', e: '🏜️', n: 'Into the Wilderness', d: 'Reach the Wilderness', c: () => S.worlds.includes('wild') },
  { id: 'jordan', e: '🏞️', n: 'Cross the Jordan', d: 'Reach the Jordan River', c: () => S.worlds.includes('jordan') },
  { id: 'rod', e: '🌊', n: 'Stretch Out Thine Hand', d: "Part the path with Moses' Rod", c: () => (S.stats.rod || 0) >= 1 },
  { id: 'story1', e: '📖', n: 'Once Upon a Time', d: 'Finish a story chapter', c: () => Object.keys(S.story).length >= 1 },
  { id: 'storyAll', e: '🌟', n: 'The Whole Story', d: 'Finish all six story chapters', c: () => CHAPTERS.every(c => S.story[c.id]) },
  { id: 'magi', e: '🎁', n: 'Gifts for the King', d: 'Bring gold, frankincense and myrrh in one run', c: () => (S.stats.magi || 0) >= 1 },
  { id: 'quiz', e: '📖', n: 'Bible Scholar', d: 'Score 5 out of 5 in the Bible quiz', c: () => (S.stats.quizPerfect || 0) >= 1 },
  { id: 'jericho', e: '🧱', n: 'Walls of Jericho', d: 'Reach Jericho', c: () => S.worlds.includes('jericho') },
  { id: 'praise10', e: '🙌', n: 'Song of Moses', d: 'Praise 10 times in total', c: () => S.stats.praise >= 10 },
];
/* ---------- missions: three at a time; finish all three to level up your score multiplier ---------- */
const MKINDS = [
  { k: 'dist', b: 600, d: g => `Run ${fmt(g)} m in one run` },
  { k: 'manna', b: 60, d: g => `Gather ${g} manna in one run` },
  { k: 'jumps', b: 8, d: g => `Jump ${g} obstacles in one run` },
  { k: 'slides', b: 6, d: g => `Slide under ${g} arches in one run` },
  { k: 'turns', b: 6, d: g => `Make ${g} turns in one run` },
  { k: 'powers', b: 2, d: g => `Pick up ${g} power-ups in one run` },
  { k: 'score', b: 2500, d: g => `Score ${fmt(g)} in one run` },
  { k: 'praise', b: 1, d: g => `Fill the Spirit meter and praise ${g === 1 ? 'once' : g + ' times'} in one run` },
  { k: 'clean', b: 400, d: g => `Run ${fmt(g)} m without stumbling` },
  { k: 'snakes', b: 2, d: g => `Jump over ${g} serpents in one run` },
  { k: 'armorN', b: 2, d: g => `Put on ${g} pieces of the armour of God in one run` },
  { k: 'sins', b: 15, d: g => `Overcome ${g} sins in one run` },
];
function seeded(n) { let t = n * 2654435761 >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ t >>> 15, 1 | t); r ^= r + Math.imul(r ^ r >>> 7, 61 | r); return ((r ^ r >>> 14) >>> 0) / 4294967296; }; }
function missions(level = S.mlevel) {
  const rnd = seeded(level * 977 + 13), pool = MKINDS.slice(), out = [];
  if (level === 1) pool.splice(pool.findIndex(m => m.k === 'snakes'), 1);
  while (out.length < 3) { const m = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; let g = m.b * (1 + (level - 1) * 0.45); g = g >= 100 ? Math.round(g / 50) * 50 : Math.ceil(g); out.push({ k: m.k, g, d: m.d(g) }); }
  return out;
}
const mult = () => Math.min(30, S.mlevel);
function checkMissions() {
  if (!R) return;
  missions().forEach((m, i) => {
    if (S.mdone.includes(i) || (R[m.k] || 0) < m.g) return;
    S.mdone.push(i); R.mDone.push(m.d); save(); sfx('ach'); toast(`✅ Mission complete: ${m.d}`, 'ach', 3200);
  });
}
const DAILY = [
  { d: 'Run 1,200 m in one run', g: 1200, k: 'dist' },
  { d: 'Gather 200 manna in one run', g: 200, k: 'manna' },
  { d: 'Make 15 turns in one run', g: 15, k: 'turns' },
  { d: 'Pick up 3 power-ups in one run', g: 3, k: 'powers' },
  { d: 'Jump over 25 obstacles in one run', g: 25, k: 'jumps' },
  { d: 'Slide under 20 arches in one run', g: 20, k: 'slides' },
  { d: 'Score 4,000 in one run', g: 4000, k: 'score' },
];
const challenge = () => DAILY[dayIndex() % DAILY.length];
const DAILY_REWARD = 150;
function dailyGift() {
  const t = todayStr();
  if (S.daily.gift === t) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  S.daily.streak = S.daily.last === todayStr(y) ? S.daily.streak + 1 : 1;
  S.daily.last = t; S.daily.gift = t;
  const amt = 25 * Math.min(7, S.daily.streak);
  S.bank += amt; save();
  return amt;
}

/* =========================================================
   RENDERER, QUALITY
   ========================================================= */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400);
let composer = null, bloom = null, Q = null, camDist = 6.4, camUp = 3.5, baseFov = 60;
const weak = (navigator.hardwareConcurrency || 4) <= 4 || /Android [4-8]\b/.test(navigator.userAgent);
const TIERS = {
  high: { pr: Math.min(devicePixelRatio || 1, 2), shadows: true, bloom: true },
  medium: { pr: Math.min(devicePixelRatio || 1, 1.5), shadows: true, bloom: false },
  low: { pr: 1, shadows: false, bloom: false },
};
let autoTier = weak ? 'medium' : 'high';
function tierName() { return S.set.quality === 'auto' ? autoTier : S.set.quality; }
function applyQuality() {
  Q = TIERS[tierName()];
  renderer.setPixelRatio(Q.pr);
  renderer.shadowMap.enabled = Q.shadows;
  sun.castShadow = Q.shadows;
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  if (Q.bloom && !composer) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.5, 0.55, 0.85);
    composer.addPass(bloom);
    composer.addPass(new ShaderPass({ // gentle vignette and warm grade
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; c.rgb *= 1.0 - dot(d, d) * 0.85; c.rgb = mix(c.rgb, c.rgb * vec3(1.05, 1.0, 0.95), 0.6); gl_FragColor = c; }',
    }));
    composer.addPass(new OutputPass());
  }
  onResize();
}
function onResize() {
  const a = innerWidth / innerHeight;
  camera.aspect = a; baseFov = a < 1 ? 74 : 60; camera.fov = baseFov;
  camDist = a < 1 ? 7.6 : 6.4; camUp = a < 1 ? 3.9 : 3.4;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(Q ? Q.pr : 1); composer.setSize(innerWidth, innerHeight); }
}
addEventListener('resize', onResize);

/* =========================================================
   TEXTURES
   ========================================================= */
function canvasTex(w, h, draw, { wrap = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const sandTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c9a56c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) {
    const l = Math.random() > 0.5;
    g.fillStyle = l ? `rgba(255,238,196,${Math.random() * 0.3})` : `rgba(110,80,40,${Math.random() * 0.25})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  g.lineWidth = 3;
  for (let y = 12; y < h; y += 32) {
    g.strokeStyle = 'rgba(130,92,48,.32)'; g.beginPath();
    for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x / w * Math.PI * 4) * 5; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
    g.stroke();
  }
});
const sandNormal = (() => { // ripple height field → normal map
  const N = 256, hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.sin((y + Math.sin(x / N * Math.PI * 4) * 5) / 32 * Math.PI * 2);
    hgt[y * N + x] = r * 0.6 + (Math.random() - 0.5) * 0.25;
  }
  return canvasTex(N, N, (g) => {
    const img = g.createImageData(N, N), H = (x, y) => hgt[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * 1.4, dy = (H(x, y + 1) - H(x, y - 1)) * 1.4, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
})();
const crackTex = canvasTex(256, 256, (g, w, h) => { // glowing red veins for sin stones
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.shadowColor = '#ff3a10'; g.shadowBlur = 10; g.lineCap = 'round';
  for (let k = 0; k < 9; k++) {
    let x = Math.random() * w, y = Math.random() * h; g.strokeStyle = k % 3 ? '#ff4a18' : '#ffb040'; g.lineWidth = 1.5 + Math.random() * 2.5;
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 9; i++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
});
const shaftTex = canvasTex(64, 256, (g, w, h) => {
  const gv = g.createLinearGradient(0, 0, 0, h); gv.addColorStop(0, 'rgba(255,255,255,1)'); gv.addColorStop(0.6, 'rgba(255,255,255,.35)'); gv.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gv; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-in';
  const gh = g.createLinearGradient(0, 0, w, 0); gh.addColorStop(0, 'rgba(0,0,0,0)'); gh.addColorStop(0.5, 'rgba(0,0,0,1)'); gh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gh; g.fillRect(0, 0, w, h);
}, { wrap: false });
const canyonTex = canvasTex(256, 512, (g, w, h) => { // layered sandstone
  const bands = ['#b5562f', '#c96a3a', '#d98a4e', '#a84a2a', '#e0a066', '#c27040', '#9a4428', '#d48450'];
  let y = 0; while (y < h) { const bh = 8 + Math.random() * 34; g.fillStyle = pick(bands); g.fillRect(0, y, w, bh); y += bh; }
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,25,10' : '255,220,170'},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = 'rgba(60,20,8,.35)';
  for (let i = 0; i < 14; i++) { let x = Math.random() * w, yy = Math.random() * h; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(x, yy); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 14; yy += 20 + Math.random() * 30; g.lineTo(x, yy); } g.stroke(); }
});
const stoneTex = canvasTex(256, 256, (g, w, h) => { // Jericho's limestone blocks
  g.fillStyle = '#7a6a52'; g.fillRect(0, 0, w, h); const rows = 8, bh = h / rows;
  for (let r = 0; r < rows; r++) { const off = r % 2 ? 32 : 0; for (let x = -off; x < w; x += 64) {
    const c = 175 + Math.random() * 45 | 0; g.fillStyle = `rgb(${c},${c - 16},${c - 44})`; g.fillRect(x + 2, r * bh + 2, 60, bh - 4);
    for (let k = 0; k < 70; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.09})`; g.fillRect(x + 2 + Math.random() * 58, r * bh + 2 + Math.random() * (bh - 4), 2, 2); }
  } }
});
const pavingTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5e5040'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const v = 150 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v},${v - 12},${v - 34})`; g.beginPath(); g.roundRect(c * 64 + 3 + Math.random() * 3, r * 64 + 3 + Math.random() * 3, 56, 56, 6); g.fill(); }
  for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
});
const causticTex = canvasTex(256, 256, (g, w, h) => {
  g.strokeStyle = 'rgba(190,235,255,.55)'; g.lineWidth = 2.2;
  for (let i = 0; i < 55; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 22;
    g.beginPath();
    for (let a = 0; a <= 6.3; a += 0.5) { const rr = r * (0.7 + 0.3 * Math.sin(a * 3 + i)); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; a ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.closePath(); g.stroke();
  }
});
const waterTex = canvasTex(256, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#9fe6ff'); gr.addColorStop(0.18, '#3aa3dd'); gr.addColorStop(0.55, '#16609f'); gr.addColorStop(1, '#0a3466');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.15})`; g.lineWidth = 1 + Math.random() * 4;
    const x = Math.random() * w, y = Math.random() * h, l = 20 + Math.random() * 90;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 14, y + l / 3, x - 14, y + 2 * l / 3, x, y + l); g.stroke();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(200,240,255,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, 0, 2 + Math.random() * 6, h * 0.5); }
});
waterTex.wrapT = THREE.ClampToEdgeWrapping;
const bubbleTex = canvasTex(256, 256, (g, w, h) => {
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(225,248,255,${0.3 + Math.random() * 0.5})`; g.lineWidth = 1.2;
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 5, 0, 7); g.stroke();
  }
});
const glyphTex = canvasTex(128, 192, (g, w, h) => {
  g.fillStyle = '#c99f68'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,30,${Math.random() * 0.18})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = '#5e3f22'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 2.5;
  for (let cx = 0; cx < 3; cx++) for (let cy = 0; cy < 5; cy++) {
    const x = 24 + cx * 40, y = 24 + cy * 36, k = ri(5); g.beginPath();
    if (k === 0) g.arc(x, y, 9, 0, 7);
    else if (k === 1) { g.ellipse(x, y, 12, 6, 0, 0, 7); g.moveTo(x + 3, y); g.arc(x, y, 3, 0, 7); }
    else if (k === 2) { g.arc(x, y - 7, 5, 0, 7); g.moveTo(x, y - 2); g.lineTo(x, y + 12); g.moveTo(x - 7, y + 3); g.lineTo(x + 7, y + 3); }
    else if (k === 3) { g.moveTo(x - 12, y); for (let i = 0; i < 6; i++) g.lineTo(x - 12 + i * 5, y + (i % 2 ? -5 : 5)); }
    else { g.moveTo(x - 8, y + 8); g.lineTo(x, y - 10); g.lineTo(x + 8, y + 8); g.closePath(); }
    g.stroke();
  }
});
const glowTex = canvasTex(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}, { wrap: false });
const shadowTex = canvasTex(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}, { wrap: false });
const arrowTex = canvasTex(256, 160, (g, w, h) => {
  g.fillStyle = 'rgba(40,20,4,.85)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 24); g.fill();
  g.strokeStyle = '#ffc861'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#ffd86b'; g.beginPath();
  g.moveTo(40, h / 2); g.lineTo(120, 26); g.lineTo(120, 58); g.lineTo(216, 58); g.lineTo(216, 102); g.lineTo(120, 102); g.lineTo(120, 134); g.closePath(); g.fill();
}, { wrap: false });
const rayTex = canvasTex(256, 128, g => {
  g.fillStyle = 'rgba(4,20,45,.9)'; g.beginPath();
  g.moveTo(128, 30); g.quadraticCurveTo(200, 40, 250, 70); g.quadraticCurveTo(180, 75, 140, 100); g.lineTo(128, 125); g.lineTo(116, 100);
  g.quadraticCurveTo(76, 75, 6, 70); g.quadraticCurveTo(56, 40, 128, 30); g.fill();
}, { wrap: false });
const poolTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, '#0d0612'); gr.addColorStop(0.7, '#2a1630'); gr.addColorStop(0.9, '#5a3a5e'); gr.addColorStop(1, 'rgba(90,58,94,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  for (const r of [18, 32, 46]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
}, { wrap: false });
const wingTex = canvasTex(256, 128, (g, w, h) => {
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 26, len = 110 - i * 7;
    const gr = g.createLinearGradient(x, 10, x, 10 + len); gr.addColorStop(0, '#fffdf2'); gr.addColorStop(1, '#e8c98a');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, 10 + len / 2, 13, len / 2, 0.15, 0, 7); g.fill();
  }
}, { wrap: false });
function textSprite(text, { size = 0.9, fg = '#3a2410', bg = '#f8ecd0' } = {}) {
  const t = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(6, 6, w - 12, h - 30, 30); g.fill();
    g.beginPath(); g.moveTo(w / 2 - 20, h - 25); g.lineTo(w / 2, h - 4); g.lineTo(w / 2 + 20, h - 25); g.fill();
    g.fillStyle = fg; g.font = '900 54px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, (h - 24) / 2 + 4);
  }, { wrap: false });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(size * 4, size, 1); return s;
}
function glowSprite(color, scale, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(scale); return s;
}

/* =========================================================
   MATERIALS & SHARED GEOMETRY
   ========================================================= */
const std = (color, rough = 0.85, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const MAT = {
  sand: new THREE.MeshStandardMaterial({ map: sandTex, normalMap: sandNormal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.93 }),
  wet: std(0x6e5c3e, 0.35, 0, { transparent: true, opacity: 0.6 }),
  caustic: new THREE.MeshBasicMaterial({ map: causticTex, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }),
  wall: new THREE.MeshBasicMaterial({ map: waterTex, side: THREE.DoubleSide }),
  bubble: new THREE.MeshBasicMaterial({ map: bubbleTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  foam: new THREE.MeshBasicMaterial({ color: 0xeefaff }),
  ray: new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
  arrow: new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, side: THREE.DoubleSide, toneMapped: false }),
  rock: std(0x7d6c5a, 0.95, 0, { flatShading: true }), rock2: std(0x5f5244, 0.95, 0, { flatShading: true }),
  coral: std(0xe8705a, 0.7), coral2: std(0xf29a6e, 0.7), weed: std(0x3f8f4a, 0.8), weed2: std(0x2f6e3a, 0.8),
  shell: std(0xf2b6a0, 0.5), block: new THREE.MeshStandardMaterial({ map: glyphTex, roughness: 0.9 }), cap: std(0x9d7546),
  pillar: std(0xd8c39a, 0.8), gold: std(0xd2a93e, 0.35, 0.7), wood: std(0x5a3b1e, 0.9), linen: std(0xf0ece0, 0.9),
  blue: std(0x2f5fb3, 0.6), horse: std(0x3b2a1e, 0.7), red: std(0xc8302a, 0.7), steel: std(0xbfc5c8, 0.3, 0.8),
  pool: new THREE.MeshStandardMaterial({ map: poolTex, transparent: true, roughness: 0.05, metalness: 0.2, depthWrite: false }),
  manna: std(0xfff3cf, 0.4, 0, { emissive: 0xffd98a, emissiveIntensity: 0.9 }),
  fire: new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false }), fireIn: new THREE.MeshBasicMaterial({ color: 0xffe25a, toneMapped: false }),
  staff: std(0x7a4b25, 0.8), parch: std(0xf3e2b5, 0.8, 0, { emissive: 0x4a3410, emissiveIntensity: 0.3 }),
  star: std(0xffe27a, 0.2, 0.6, { emissive: 0xffc840, emissiveIntensity: 1.6 }),
  wing: new THREE.MeshStandardMaterial({ map: wingTex, transparent: true, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x6b5020, emissiveIntensity: 0.3 }),
};
const fishMats = [0xffb347, 0xffe066, 0x9be7ff, 0xff7aa2, 0xc9f27a].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.88 }));
const GEO = {
  rock: new THREE.DodecahedronGeometry(0.6, 0),
  post: new THREE.CylinderGeometry(0.12, 0.17, 2.3, 8), beam: roundedBox(2.3, 0.45, 0.5, 0.12, 2),
  knob: new THREE.ConeGeometry(0.07, 0.36, 5), strand: new THREE.BoxGeometry(0.05, 0.42, 0.05),
  block: roundedBox(1.8, 2.6, 1.2, 0.08, 2), cap: roundedBox(2.0, 0.25, 1.35, 0.06, 2),
  column: new THREE.CylinderGeometry(0.62, 0.7, 2.6, 16), capital: roundedBox(1.7, 0.3, 1.7, 0.08, 2),
  cart: roundedBox(1.5, 0.6, 0.95, 0.1, 2), wheel: new THREE.TorusGeometry(0.5, 0.07, 8, 18), spoke: new THREE.BoxGeometry(0.06, 0.95, 0.05),
  pool: new THREE.CircleGeometry(1.15, 24), pebble: new THREE.SphereGeometry(0.12, 6, 5),
  manna: new THREE.CylinderGeometry(0.22, 0.22, 0.07, 16).rotateX(Math.PI / 2),
  fire: new THREE.CylinderGeometry(0.18, 0.28, 1.3, 12), fireIn: new THREE.CylinderGeometry(0.1, 0.16, 1.1, 8),
  staff: new THREE.CylinderGeometry(0.045, 0.05, 1.3, 6), crook: new THREE.TorusGeometry(0.16, 0.045, 6, 12, Math.PI * 1.3),
  scroll: new THREE.CylinderGeometry(0.12, 0.12, 0.7, 12).rotateZ(Math.PI / 2), rod: new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8).rotateZ(Math.PI / 2),
  star: new THREE.OctahedronGeometry(0.4, 0),
  fish: new THREE.ConeGeometry(0.16, 0.55, 6).rotateX(-Math.PI / 2), tail: new THREE.ConeGeometry(0.13, 0.22, 4).rotateX(Math.PI / 2),
  weed: new THREE.ConeGeometry(0.08, 1, 5), shell: new THREE.SphereGeometry(0.14, 8, 6),
  wing: new THREE.PlaneGeometry(1.5, 0.75),
  crab: new THREE.SphereGeometry(0.34, 14, 10), claw: new THREE.SphereGeometry(0.14, 10, 8), crabLeg: new THREE.CylinderGeometry(0.025, 0.02, 0.34, 5), eye: new THREE.SphereGeometry(0.05, 6, 5),
  boulder: new THREE.IcosahedronGeometry(0.6, 1), shaft: new THREE.PlaneGeometry(1, 15),
  woolBall: new THREE.SphereGeometry(0.17, 10, 8), petHead: new THREE.SphereGeometry(0.12, 10, 8), petEar: new THREE.SphereGeometry(0.06, 6, 5), petLeg: new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6),
  merlon: new THREE.BoxGeometry(0.9, 1.0, 0.9), trunk: new THREE.CylinderGeometry(0.12, 0.17, 1.3, 7), frond: new THREE.PlaneGeometry(2.0, 0.45), window: new THREE.PlaneGeometry(0.9, 1.3), cord: new THREE.BoxGeometry(0.06, 1, 0.06), torch: new THREE.CylinderGeometry(0.05, 0.07, 0.9, 6),
  seg: new THREE.SphereGeometry(0.17, 10, 8), snakeHead: new THREE.SphereGeometry(0.17, 12, 10), tongue: new THREE.BoxGeometry(0.03, 0.01, 0.22),
  thorn: new THREE.ConeGeometry(0.06, 0.34, 5),
  calfBody: roundedBox(0.7, 0.36, 0.3, 0.12, 2), calfHead: roundedBox(0.22, 0.24, 0.24, 0.07, 2), leg: new THREE.BoxGeometry(0.08, 0.34, 0.08), horn: new THREE.ConeGeometry(0.035, 0.16, 6), plinth: roundedBox(0.95, 0.3, 0.6, 0.05, 1),
  apple: new THREE.SphereGeometry(0.3, 18, 14), stem: new THREE.CylinderGeometry(0.02, 0.025, 0.16, 5), leaf: new THREE.SphereGeometry(0.1, 8, 6),
  bag: new THREE.SphereGeometry(0.3, 14, 12), coin: new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14),
  shieldDisc: new THREE.CylinderGeometry(0.48, 0.48, 0.07, 28).rotateX(Math.PI / 2), crossV: new THREE.BoxGeometry(0.1, 0.58, 0.04), crossH: new THREE.BoxGeometry(0.4, 0.1, 0.04),
  blade: new THREE.BoxGeometry(0.07, 1.0, 0.02), guard: new THREE.BoxGeometry(0.34, 0.06, 0.06), hilt: new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), pommel: new THREE.SphereGeometry(0.05, 8, 6),
  helm: new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), crest: roundedBox(0.06, 0.18, 0.5, 0.03, 1), cheek: new THREE.BoxGeometry(0.06, 0.22, 0.18),
  beltRing: new THREE.TorusGeometry(0.34, 0.06, 6, 24), buckle: roundedBox(0.16, 0.14, 0.05, 0.02, 1),
  plate: roundedBox(0.62, 0.72, 0.18, 0.12, 3), sandal: roundedBox(0.16, 0.06, 0.38, 0.03, 2), strap: new THREE.TorusGeometry(0.08, 0.015, 5, 12),
  doveBody: new THREE.SphereGeometry(0.2, 14, 10), doveHead: new THREE.SphereGeometry(0.11, 10, 8), beak: new THREE.ConeGeometry(0.035, 0.1, 6), doveWing: new THREE.PlaneGeometry(0.62, 0.3),
};
MAT.snake = std(0x3f7d2a, 0.45); MAT.snake2 = std(0xc9b23a, 0.5); MAT.snakeEye = new THREE.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false });
MAT.rock.color.set(0x3b3138); MAT.rock.emissive = new THREE.Color(0xff5a30); MAT.rock.emissiveMap = crackTex; MAT.rock.emissiveIntensity = 1.5;
MAT.shaft = new THREE.MeshBasicMaterial({ map: shaftTex, color: 0xbfe6ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
MAT.haze = new THREE.SpriteMaterial({ map: glowTex, color: 0x1a0420, transparent: true, opacity: 0.55, depthWrite: false });
MAT.spray = new THREE.SpriteMaterial({ map: glowTex, color: 0xe8f8ff, transparent: true, opacity: 0.35, depthWrite: false });
MAT.canyon = new THREE.MeshStandardMaterial({ map: canyonTex, roughness: 0.95, side: THREE.DoubleSide });
MAT.city = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, side: THREE.DoubleSide });
MAT.desert = new THREE.MeshStandardMaterial({ map: sandTex, normalMap: sandNormal, color: 0xffe6c0, roughness: 0.95 });
MAT.paving = new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.85 });
MAT.rimRock = std(0x9a4a2a, 0.95, 0, { flatShading: true }); MAT.merlon = std(0xc8b89a, 0.9);
MAT.shrub = std(0x8a8a46, 0.95); MAT.palmTrunk = std(0x8a6a44, 0.9); MAT.palmLeaf = std(0x3f8a3a, 0.75, 0, { side: THREE.DoubleSide });
MAT.window = new THREE.MeshBasicMaterial({ color: 0x1a120a }); MAT.windowLit = new THREE.MeshBasicMaterial({ color: 0xffc66a, toneMapped: false });
MAT.lantern = std(0x3a2a18, 0.8); MAT.hay = std(0xe0b84a, 0.95); MAT.swaddle = std(0xf8f4ea, 0.8, 0, { emissive: 0xfff0c0, emissiveIntensity: 0.5 });
const angelTex = canvasTex(128, 160, (g, w, h) => { // a glowing angel for the night sky
  const gl = g.createRadialGradient(64, 70, 4, 64, 70, 70); gl.addColorStop(0, 'rgba(255,246,210,.9)'); gl.addColorStop(1, 'rgba(255,246,210,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.beginPath(); g.moveTo(64, 52); g.quadraticCurveTo(18, 30, 6, 74); g.quadraticCurveTo(34, 70, 56, 82); g.fill();
  g.beginPath(); g.moveTo(64, 52); g.quadraticCurveTo(110, 30, 122, 74); g.quadraticCurveTo(94, 70, 72, 82); g.fill();
  g.beginPath(); g.moveTo(64, 50); g.lineTo(40, 146); g.lineTo(88, 146); g.closePath(); g.fill();
  g.beginPath(); g.arc(64, 40, 11, 0, 7); g.fill();
  g.strokeStyle = '#ffd86b'; g.lineWidth = 4; g.beginPath(); g.ellipse(64, 24, 14, 5, 0, 0, 7); g.stroke();
}, { wrap: false });
MAT.angel = new THREE.SpriteMaterial({ map: angelTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); MAT.cord = std(0xc1121f, 0.6); MAT.torch = std(0x5a3b1e, 0.9);
MAT.flame = new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a3a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
/* living water: waves, caustic light, rising bubbles and foam, all in one shader */
const WATER = { uTime: { value: 0 }, uLight: { value: 1 }, uFogColor: { value: new THREE.Color() }, uFogNear: { value: 40 }, uFogFar: { value: 150 }, uBub: { value: bubbleTex } };
const waterCols = (d, m, t) => ({ uDeep: { value: new THREE.Vector3(...d) }, uMidC: { value: new THREE.Vector3(...m) }, uTopC: { value: new THREE.Vector3(...t) } });
MAT.wall = new THREE.ShaderMaterial({
  uniforms: { ...WATER, ...waterCols([0.004, 0.035, 0.12], [0.015, 0.2, 0.5], [0.3, 0.72, 0.95]) }, side: THREE.DoubleSide,
  vertexShader: `uniform float uTime; varying vec2 vUv; varying float vDist;
    void main(){ vUv = uv; vec3 p = position;
      float w = sin(uv.x * 6.2831 + uTime * 1.3 + uv.y * 3.0) * 0.12 + sin(uv.x * 17.0 - uTime * 0.9 + uv.y * 7.0) * 0.05;
      p.z += w * (0.25 + 0.75 * uv.y);
      vec4 mv = modelViewMatrix * vec4(p, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uTime, uLight, uFogNear, uFogFar; uniform vec3 uFogColor, uDeep, uMidC, uTopC; uniform sampler2D uBub; varying vec2 vUv; varying float vDist;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
    void main(){
      float h = vUv.y; vec2 q = vec2(vUv.x * 4.0, h * 6.0);
      vec3 deep = uDeep, mid = uMidC, top = uTopC;
      vec3 col = mix(deep, mid, smoothstep(0.0, 0.6, h)); col = mix(col, top, smoothstep(0.55, 1.0, h));
      float n = fbm(q + vec2(uTime * 0.05, -uTime * 0.12));
      float n2 = fbm(q * 1.7 - vec2(uTime * 0.08, uTime * 0.05) + n);
      col *= 0.7 + 0.6 * n2;
      float c = abs(sin((q.x + n * 2.0) * 3.0 + uTime * 0.6)) * abs(sin((q.y * 0.6 + n2 * 2.0) * 2.5 - uTime * 0.8));
      col += vec3(0.45, 0.85, 1.0) * pow(1.0 - c, 9.0) * (0.12 + 0.55 * h);
      float shaft = pow(max(0.0, sin(vUv.x * 9.0 + n * 3.0 + uTime * 0.15)), 6.0) * smoothstep(0.2, 1.0, h);
      col += vec3(0.3, 0.55, 0.75) * shaft * 0.3;
      vec4 b = texture2D(uBub, vec2(vUv.x * 2.0, h * 1.5 - uTime * 0.06)); col += b.rgb * b.a * 0.3;
      float foam = smoothstep(0.935, 0.995, h + (n - 0.5) * 0.07);
      col = mix(col, vec3(0.9, 0.97, 1.0), foam);
      col *= uLight;
      col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, vDist));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
MAT.rock2.color.set(0x2a2228);
MAT.coral.color.set(0x4a2a1c); MAT.coral2.color.set(0x6a1f1f);
MAT.idol = std(0xffc840, 0.22, 0.95, { emissive: 0x6a4a00, emissiveIntensity: 0.55 }); MAT.apple = std(0xd0201c, 0.22, 0.1, { emissive: 0x500000, emissiveIntensity: 0.45 });
MAT.leaf = std(0x3f9a3a, 0.6); MAT.silver = std(0xdfe4ea, 0.22, 0.95, { emissive: 0x303540, emissiveIntensity: 0.4 }); MAT.bag = std(0x7a5230, 0.9);
MAT.armour = std(0xd9dee6, 0.25, 0.9, { emissive: 0x2a3a5a, emissiveIntensity: 0.35 }); MAT.armourGold = std(0xffcc55, 0.25, 0.9, { emissive: 0x5a3a00, emissiveIntensity: 0.45 });
MAT.faith = std(0x2f5fb3, 0.35, 0.4, { emissive: 0x10306a, emissiveIntensity: 0.5 }); MAT.blade = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.15, metalness: 1, emissive: 0x6ab8ff, emissiveIntensity: 0.9 });
MAT.leather = std(0x7a4b25, 0.85); MAT.horn = std(0xe9d3a6, 0.5, 0, { emissive: 0x5a4010, emissiveIntensity: 0.4 }); MAT.memorial = std(0xe8e2d2, 0.8, 0, { flatShading: true, emissive: 0x6a5a30, emissiveIntensity: 0.35 }); MAT.dove = std(0xffffff, 0.6, 0, { emissive: 0x8899aa, emissiveIntensity: 0.35, side: THREE.DoubleSide }); MAT.graceGold = std(0xffe08a, 0.3, 0.6, { emissive: 0xffb020, emissiveIntensity: 1.2 });

/* =========================================================
   SKY, STARS, LIGHTS
   ========================================================= */
const skyCanvas = document.createElement('canvas'); skyCanvas.width = 4; skyCanvas.height = 256;
const skyTex = new THREE.CanvasTexture(skyCanvas); skyTex.colorSpace = THREE.SRGBColorSpace;
scene.background = new THREE.Color(0x0b1236);
scene.fog = new THREE.Fog(0x6a5a9a, 40, 150);
const PALETTES = [ // night → dawn (morning watch) → sunrise
  { top: [11, 18, 54], mid: [39, 48, 106], hor: [106, 90, 154], fog: [70, 64, 120], light: 0.55, sun: [150, 170, 255] },
  { top: [42, 47, 107], mid: [160, 96, 142], hor: [255, 176, 122], fog: [210, 140, 130], light: 0.85, sun: [255, 190, 150] },
  { top: [61, 111, 182], mid: [240, 160, 112], hor: [255, 224, 160], fog: [240, 190, 150], light: 1.1, sun: [255, 224, 180] },
];
let tod = 0, skyDrawT = 0, curPal = null;
const mix3 = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
function palette(t) { const k = clamp(t, 0, 1) * 2, i = Math.min(1, Math.floor(k)), f = k - i, A = PALETTES[i], B = PALETTES[i + 1]; return { top: mix3(A.top, B.top, f), mid: mix3(A.mid, B.mid, f), hor: mix3(A.hor, B.hor, f), fog: mix3(A.fog, B.fog, f), light: lerp(A.light, B.light, f), sun: mix3(A.sun, B.sun, f) }; }
const hemi = new THREE.HemisphereLight(0xffe9cc, 0x3d5d80, 0.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd6a6, 1.4);
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
sun.shadow.bias = -0.0008; scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xfff0dc, 0); scene.add(fill, fill.target); // lights the runner's face whenever the camera is in front
const fireLight = new THREE.PointLight(0xff8a3a, 0, 22, 1.6); scene.add(fireLight);
function drawSky(p) {
  const g = skyCanvas.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, `rgb(${p.top})`); gr.addColorStop(0.55, `rgb(${p.mid})`); gr.addColorStop(1, `rgb(${p.hor})`);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const lin = a => new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace);
  SKY.uTop.value.copy(lin(p.top)); SKY.uMid.value.copy(lin(p.mid)); SKY.uHor.value.copy(lin(p.hor)); SKY.uSunCol.value.copy(lin(p.sun)).multiplyScalar(0.6 + tod);
  SKY.uNight.value = clamp(1 - tod * 2.2, 0, 1); SKY.uSunDir.value.set(0.35, lerp(-0.12, 0.18, tod), -1).normalize();
  scene.background.copy(lin(p.top));
  scene.fog.color.setRGB(p.fog[0] / 255, p.fog[1] / 255, p.fog[2] / 255, THREE.SRGBColorSpace);
  hemi.intensity = 0.5 + p.light * 0.5; sun.intensity = p.light * 1.4;
  sun.color.setRGB(p.sun[0] / 255, p.sun[1] / 255, p.sun[2] / 255, THREE.SRGBColorSpace);
  WATER.uLight.value = 0.5 + p.light * 0.5; WATER.uFogColor.value.copy(scene.fog.color); WATER.uFogNear.value = scene.fog.near; WATER.uFogFar.value = scene.fog.far;
  MAT.shaft.color.copy(lin(p.sun)).lerp(new THREE.Color(0x9fd8ff), 0.5 - tod * 0.4); MAT.shaft.opacity = 0.08 + tod * 0.1;
  moon.material.opacity = clamp(1 - tod * 1.8, 0, 1);
}
MAT.river = MAT.wall.clone(); // the Jordan: greener, siltier water; same clock and fog
MAT.river.uniforms = { ...WATER, ...waterCols([0.01, 0.05, 0.04], [0.03, 0.24, 0.22], [0.42, 0.78, 0.66]) };
MAT.reed = std(0x9aa84a, 0.85); MAT.reed2 = std(0x6f8a3a, 0.85);
/* sky dome: gradient, glow of the rising sun and twinkling stars */
const SKY = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.3, -0.1, -1).normalize() }, uSunCol: { value: new THREE.Color(1, 0.8, 0.6) }, uNight: { value: 1 }, uTime: WATER.uTime };
const stars = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), new THREE.ShaderMaterial({
  uniforms: SKY, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `uniform vec3 uTop, uMid, uHor, uSunDir, uSunCol; uniform float uNight, uTime; varying vec3 vDir;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main(){ vec3 d = normalize(vDir); float y = d.y;
      vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.22, y)); col = mix(col, uTop, smoothstep(0.22, 0.75, y));
      float sd = max(dot(d, uSunDir), 0.0); col += uSunCol * (pow(sd, 6.0) * 0.45 + pow(sd, 90.0) * 1.2 + pow(sd, 900.0) * 6.0) * (1.0 - uNight * 0.85);
      vec3 g = floor(d * 260.0); float st = step(0.9965, hash(g)), tw = 0.55 + 0.45 * sin(uTime * 2.5 + hash(g + 3.1) * 40.0);
      col += vec3(st * tw * uNight * smoothstep(0.02, 0.25, y)) * 1.4;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
stars.frustumCulled = false; stars.renderOrder = -10;
scene.add(stars);
const moon = glowSprite(0xdfe8ff, 40, 1); moon.material.fog = false; scene.add(moon);
const moonCore = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xf4f6ff, fog: false, map: glowTex })); moonCore.scale.setScalar(12); moon.add(moonCore); moonCore.scale.setScalar(0.3);
const MOTES = 260, moteGeo = new THREE.BufferGeometry(), mp = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) { mp[i * 3] = rand(-3.4, 3.4); mp[i * 3 + 1] = rand(0.3, 11); mp[i * 3 + 2] = rand(-42, -1.5); }
moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: glowTex, color: 0xbfeaff, size: 0.07, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
motes.frustumCulled = false; scene.add(motes);
function setMotes(th) { motes.material.color.set(th === 'sea' ? 0xbfeaff : th === 'wild' ? 0xffe2b0 : th === 'jordan' ? 0xc8ffd8 : th === 'bethlehem' ? 0xfff1c2 : 0xffa050); }
const cloudPillar = new THREE.Group(); // "by day in a pillar of a cloud" (Exodus 13:21)
const cloudMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
for (let i = 0; i < 9; i++) { const c = new THREE.Sprite(cloudMat); c.scale.set(rand(30, 44), rand(34, 46), 1); c.position.set(rand(-4, 4), 18 + i * 15, 0); cloudPillar.add(c); }
scene.add(cloudPillar);
let xmasStar = null;
{ xmasStar = glowSprite(0xfff1c2, 34, 1); xmasStar.material.fog = false; const core = glowSprite(0xffffff, 0.35, 1); core.material.fog = false; xmasStar.add(core); scene.add(xmasStar); }

/* =========================================================
   TRACK: straight corridors joined by left / right turns
   ========================================================= */
const TW = 7.4, HW = 3.7, WALL_H = 16, LANES = [-2, 0, 2];
const dirOf = h => [-Math.sin(h), -Math.cos(h)], rightOf = h => [Math.cos(h), -Math.sin(h)];
let pieces = [], cur = 0;
function uvScale(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }
function wallMesh(p, len, th) {
  const geo = th === 'sea' || th === 'jordan' ? uvScale(new THREE.PlaneGeometry(len, WALL_H, Math.max(4, Math.ceil(len / 2)), 10), len / 10, 1)
    : th === 'wild' ? uvScale(new THREE.PlaneGeometry(len, WALL_H), len / 14, 1) : uvScale(new THREE.PlaneGeometry(len, WALL_H), len / 8, 2);
  p.geos.push(geo); return new THREE.Mesh(geo, th === 'sea' ? MAT.wall : th === 'jordan' ? MAT.river : th === 'wild' ? MAT.canyon : MAT.city);
}
function battlements(p, x, s0, s1, along = 'z') {
  const n = Math.max(1, Math.floor((s1 - s0) / 2)), im = new THREE.InstancedMesh(GEO.merlon, MAT.merlon, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const t = s0 + 1 + i * 2; if (along === 'z') o.position.set(x, WALL_H + 0.5, -t); else o.position.set(t, WALL_H + 0.5, x); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  p.group.add(im); p.inst = (p.inst || []).concat(im);
}
function wallPlane(p, x, s0, s1, side) { // side: -1 wall on left (faces +x), +1 right; s range along piece
  if (p.theme !== 'sea' && p.theme !== 'jordan') return themedWall(p, x, s0, s1, side);
  const riv = p.theme === 'jordan';
  const len = s1 - s0, geo = uvScale(new THREE.PlaneGeometry(len, WALL_H, Math.max(4, Math.ceil(len / 2)), 10), len / 10, 1); p.geos.push(geo);
  const m = new THREE.Mesh(geo, riv ? MAT.river : MAT.wall); m.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; m.position.set(x, WALL_H / 2, -(s0 + s1) / 2); p.group.add(m);
  for (let i = 0; i < len / 12; i++) { const sp2 = new THREE.Sprite(MAT.spray); sp2.scale.set(rand(3, 5), rand(1.2, 2), 1); sp2.position.set(x - side * 0.3, WALL_H + rand(0, 0.6), -rand(s0, s1)); p.group.add(sp2); }
  const fg = new THREE.BoxGeometry(0.8, 0.4, len); p.geos.push(fg);
  const f = new THREE.Mesh(fg, MAT.foam); f.position.set(x, WALL_H, m.position.z); p.group.add(f);
  for (let i = 0; i < len / 14; i++) { // fish swimming in the wall
    const fish = new THREE.Group(), mt = pick(fishMats);
    fish.add(new THREE.Mesh(GEO.fish, mt)); const tl = new THREE.Mesh(GEO.tail, mt); tl.position.z = 0.36; fish.add(tl);
    const dir = Math.random() < 0.5 ? 1 : -1; if (dir > 0) fish.rotation.y = Math.PI;
    fish.position.set(x - side * 0.18, rand(2, 12), -rand(s0, s1));
    fish.userData = { sp: rand(1, 2.5) * dir, y0: fish.position.y, ph: rand(0, 6), z0: -s1, z1: -s0 };
    p.group.add(fish); p.fish.push(fish);
  }
  if (!riv && len > 40 && Math.random() < 0.5) { // great shadows of sea creatures deep in the wall
    const r = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), MAT.ray); p.geos.push(r.geometry);
    r.rotation.y = m.rotation.y; r.position.set(x - side * 0.12, rand(6, 11), -rand(s0 + 10, s1 - 10));
    r.userData = { sp: rand(0.8, 1.6) * (Math.random() < 0.5 ? 1 : -1), y0: r.position.y, ph: rand(0, 6), z0: -s1, z1: -s0 };
    p.group.add(r); p.fish.push(r);
  }
  for (let i = 0; i < len / 7; i++) { // seaweed and shells along the foot of the wall
    const tuft = new THREE.Group();
    for (let j = 0; j < (riv ? 5 : 3); j++) { const w = new THREE.Mesh(GEO.weed, riv ? (j % 2 ? MAT.reed : MAT.reed2) : j % 2 ? MAT.weed : MAT.weed2), hh = riv ? rand(1.2, 2.4) : rand(0.6, 1.5); if (riv) w.scale.x = w.scale.z = 0.5; w.scale.set(1, hh, 1); w.position.set(rand(-0.15, 0.15), hh / 2, rand(-0.15, 0.15)); w.rotation.z = rand(-0.3, 0.3); tuft.add(w); }
    tuft.position.set(x - side * rand(0.15, 0.55), 0, -rand(s0, s1)); p.group.add(tuft); p.weeds.push(tuft);
    if (Math.random() < 0.5) { const sh = new THREE.Mesh(GEO.shell, MAT.shell); sh.scale.set(1, 0.45, 1.2); sh.position.set(x - side * rand(0.5, 0.9), 0.05, -rand(s0, s1)); p.group.add(sh); }
  }
}
function themedWall(p, x, s0, s1, side) {
  const len = s1 - s0, z = -(s0 + s1) / 2, rotY = side < 0 ? Math.PI / 2 : -Math.PI / 2, th = p.theme;
  const m = wallMesh(p, len, th); m.rotation.y = rotY; m.position.set(x, WALL_H / 2, z); p.group.add(m);
  if (th === 'wild') {
    for (let i = 0; i < len / 6; i++) { const r = new THREE.Mesh(GEO.rock, MAT.rimRock); r.scale.setScalar(rand(1.2, 2.6)); r.position.set(x - side * rand(-0.3, 0.4), WALL_H + rand(-0.4, 0.3), -rand(s0, s1)); r.rotation.set(rand(0, 6), rand(0, 6), 0); p.group.add(r); }
    for (let i = 0; i < len / 7; i++) {
      const sh = new THREE.Group();
      for (let j = 0; j < 4; j++) { const c = new THREE.Mesh(GEO.weed, MAT.shrub), hh = rand(0.3, 0.7); c.scale.set(1.6, hh, 1.6); c.position.set(rand(-0.25, 0.25), hh / 2, rand(-0.25, 0.25)); c.rotation.z = rand(-0.8, 0.8); sh.add(c); }
      sh.position.set(x - side * rand(0.3, 0.8), 0, -rand(s0, s1)); p.group.add(sh); p.weeds.push(sh);
      if (Math.random() < 0.6) { const st = new THREE.Mesh(GEO.rock, MAT.rimRock); st.scale.setScalar(rand(0.25, 0.5)); st.position.set(x - side * rand(0.4, 0.9), 0.12, -rand(s0, s1)); p.group.add(st); }
    }
    for (let i = 0; i < len / 30; i++) { if (Math.random() > 0.45) continue; // palms of Elim (Exodus 15:27)
      const palm = new THREE.Group(); let y = 0, lean = rand(-0.12, 0.12);
      for (let k = 0; k < 5; k++) { const t = new THREE.Mesh(GEO.trunk, MAT.palmTrunk); t.position.set(lean * k * k * 0.25, y + 0.65, 0); t.rotation.z = -lean * k * 0.3; palm.add(t); y += 1.25; }
      for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(GEO.frond, MAT.palmLeaf); f.position.set(lean * 6, y, 0); f.rotation.set(0, k / 7 * Math.PI * 2, -0.45); f.translateX(0.9); palm.add(f); }
      palm.position.set(x - side * rand(0.7, 1.1), 0, -rand(s0 + 3, s1 - 3)); palm.rotation.y = rand(0, 6); p.group.add(palm);
    }
  } else if (th === 'bethlehem') { // the little town at night (Luke 2)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, len), MAT.cap); p.geos.push(cap.geometry); cap.position.set(x, WALL_H + 0.17, z); p.group.add(cap);
    for (let t = s0 + rand(1, 5); t < s1 - 1; t += rand(5, 9)) { // warm lit windows
      const wy = rand(3.5, 11.5), w = new THREE.Mesh(GEO.window, Math.random() < 0.8 ? MAT.windowLit : MAT.window); w.rotation.y = rotY; w.position.set(x - side * 0.03, wy, -t); p.group.add(w);
    }
    for (let t = s0 + rand(3, 8); t < s1; t += rand(8, 12)) { // hanging lanterns
      const ln = new THREE.Mesh(GEO.merlon, MAT.lantern); ln.scale.set(0.3, 0.42, 0.3); ln.position.set(x - side * 0.5, 3.4, -t); p.group.add(ln);
      const fl = new THREE.Sprite(MAT.flame); fl.material = MAT.flame; fl.scale.setScalar(1.4); fl.position.set(x - side * 0.5, 3.4, -t); fl.userData.ph = rand(0, 6); p.group.add(fl); p.flames.push(fl);
    }
    for (let t = s0 + rand(6, 20); t < s1 - 4; t += rand(18, 30)) { // sheep resting by the road
      const sh = sheep(); sh.position.set(x - side * rand(0.6, 0.9), 0, -t); sh.rotation.y = rand(0, 6); sh.scale.setScalar(rand(0.85, 1.1)); p.group.add(sh);
    }
    if (side < 0) for (let t = s0 + rand(10, 25); t < s1; t += rand(25, 40)) { // angels in the sky (Luke 2:13)
      const a = new THREE.Sprite(MAT.angel); a.scale.set(4, 5, 1); a.position.set(rand(-3, 3), rand(19, 24), -t); a.userData.y0 = a.position.y; a.userData.ph = rand(0, 6); p.group.add(a); p.angels.push(a);
    }
  } else {
    battlements(p, x, s0, s1);
    for (let t = s0 + rand(2, 8); t < s1; t += rand(9, 14)) { // torches
      const tc = new THREE.Mesh(GEO.torch, MAT.torch); tc.position.set(x - side * 0.25, 3.1, -t); tc.rotation.z = side * 0.35; p.group.add(tc);
      const fl = new THREE.Sprite(MAT.flame); fl.scale.setScalar(1.2); fl.position.set(x - side * 0.42, 3.7, -t); fl.userData.ph = rand(0, 6); p.group.add(fl); p.flames.push(fl);
    }
    for (let t = s0 + rand(4, 12); t < s1 - 1; t += rand(12, 20)) { // windows, some with Rahab's scarlet cord (Joshua 2:18)
      const wy = rand(6.5, 10.5), w = new THREE.Mesh(GEO.window, MAT.window); w.rotation.y = rotY; w.position.set(x - side * 0.03, wy, -t); p.group.add(w);
      if (Math.random() < 0.22) { const ch = rand(3.5, 5.5), c = new THREE.Mesh(GEO.cord, MAT.cord); c.scale.y = ch; c.position.set(x - side * 0.08, wy - 0.6 - ch / 2, -t); p.group.add(c); }
    }
  }
}
function floorStrip(p, s0, s1) {
  const len = s1 - s0, z = -(s0 + s1) / 2;
  if (p.theme !== 'sea' && p.theme !== 'jordan') {
    const jer = p.theme === 'jericho' || p.theme === 'bethlehem', g = uvScale(new THREE.PlaneGeometry(TW, len), jer ? TW / 3 : 2, jer ? len / 3 : len / 4.3); p.geos.push(g);
    const m = new THREE.Mesh(g, jer ? MAT.paving : MAT.desert); m.rotation.x = -Math.PI / 2; m.position.z = z; m.receiveShadow = true; m.userData.keep = true; p.group.add(m);
    return;
  }
  const g = uvScale(new THREE.PlaneGeometry(TW, len), 2, len / 4.3); p.geos.push(g);
  const m = new THREE.Mesh(g, MAT.sand); m.rotation.x = -Math.PI / 2; m.position.z = z; m.receiveShadow = true; m.userData.keep = true; p.group.add(m);
  const cg = uvScale(new THREE.PlaneGeometry(TW, len), 1.5, len / 5); p.geos.push(cg);
  const c = new THREE.Mesh(cg, MAT.caustic); c.rotation.x = -Math.PI / 2; c.position.set(0, 0.015, z); p.group.add(c);
  for (const sd of [-1, 1]) { const wg = new THREE.PlaneGeometry(0.9, len); p.geos.push(wg); const w = new THREE.Mesh(wg, MAT.wet); w.rotation.x = -Math.PI / 2; w.position.set(sd * (HW - 0.45), 0.01, z); p.group.add(w); }
}
function makePiece(prev) {
  let h = 0, ox = 0, oz = 0, d0 = 0;
  if (prev) {
    const [dx, dz] = dirOf(prev.h), [rx, rz] = rightOf(prev.h), sg = prev.turn === 'L' ? -1 : 1;
    ox = prev.ox + dx * (prev.L + HW) + rx * HW * sg; oz = prev.oz + dz * (prev.L + HW) + rz * HW * sg;
    h = prev.h + (prev.turn === 'L' ? Math.PI / 2 : -Math.PI / 2); d0 = prev.d0 + prev.L + HW;
  }
  h = Math.round(h / (Math.PI / 2)) * (Math.PI / 2);
  const north = Math.abs(h) < 0.1;
  const turn = north ? (Math.random() < 0.5 ? 'L' : 'R') : (h > 0 ? 'R' : 'L'); // never doubles back on itself
  const L = !prev ? 150 : north ? rand(90, 150) : rand(60, 100);
  const p = { h, ox, oz, L, turn, d0, first: !prev, theme: themeAt(d0), group: new THREE.Group(), items: [], fish: [], weeds: [], flames: [], angels: [], humans: [], geos: [] };
  p.group.position.set(ox, 0, oz); p.group.rotation.y = h;
  const s0 = prev ? 0 : -45;
  floorStrip(p, s0, L + TW);
  wallPlane(p, -HW, s0, L, -1); wallPlane(p, HW, s0, L, 1);
  // corner: blocked straight ahead, open on the turning side
  const front = wallMesh(p, TW, p.theme); front.position.set(0, WALL_H / 2, -(L + TW)); p.group.add(front);
  if (p.theme === 'sea' || p.theme === 'jordan') { const ffoam = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.8, 0.4, 0.8), MAT.foam); p.geos.push(ffoam.geometry); ffoam.position.set(0, WALL_H, -(L + TW)); p.group.add(ffoam); }
  else if (p.theme === 'jericho') battlements(p, -(L + TW), -HW, HW, 'x');
  if (p.turn === 'L') wallPlane(p, HW, L, L + TW, 1); else wallPlane(p, -HW, L, L + TW, -1);
  const arrow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), MAT.arrow); p.geos.push(arrow.geometry);
  arrow.position.set(0, 3.2, -(L + TW) + 0.15); if (p.turn === 'R') arrow.scale.x = -1; p.group.add(arrow);
  const ag = glowSprite(0xffc861, 5, 0.45); ag.position.copy(arrow.position); ag.position.z += 0.2; p.group.add(ag);
  if (p.theme === 'sea' || p.theme === 'jordan') for (let i = 0; i < (L + s0 * -1) / 22; i++) { // shafts of light down into the corridor
    const sh = new THREE.Mesh(GEO.shaft, MAT.shaft); sh.scale.set(rand(1.2, 3), 1, 1); sh.position.set(rand(-2.6, 2.6), 7.4, -rand(s0 + 8, L - 4)); sh.rotation.z = rand(-0.3, 0.3); p.group.add(sh);
  }
  if (!prev) addLeader(p);
  if (p.theme === 'jordan' && (!prev || prev.theme !== 'jordan')) addArk(p);
  spawnRows(p);
  scene.add(p.group);
  return p;
}
function disposePiece(p) { scene.remove(p.group); (p.humans || []).forEach(h => disposeHuman(h)); p.geos.forEach(g => g.dispose()); (p.inst || []).forEach(im => im.dispose()); if (p.moses) { p.moses.children.forEach(c => c.material && c.material.map && c.material.map.dispose()); disposeHuman(p.moses); } }
function ensurePieces() { while (pieces.length - cur < 3) pieces.push(makePiece(pieces[pieces.length - 1])); }
function resetTrack() {
  pieces.forEach(disposePiece); pieces = []; cur = 0;
  pieces.push(makePiece(null)); ensurePieces();
}

/* ---------- Moses at the start, staff raised ---------- */
function addArk(p, at = 9) { // the ark of the covenant resting by the path (Joshua 3)
  const a = new THREE.Group(), gold = MAT.armourGold;
  const box = new THREE.Mesh(roundedBox(1.3, 0.75, 0.8, 0.04, 2), gold); box.position.y = 0.95; box.castShadow = true; a.add(box);
  const lid = new THREE.Mesh(roundedBox(1.4, 0.1, 0.9, 0.03, 1), gold); lid.position.y = 1.37; a.add(lid);
  for (const sd of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), MAT.wood); pole.rotation.z = Math.PI / 2; pole.position.set(0, 0.8, sd * 0.47); a.add(pole);
    const ch = new THREE.Group(); ch.position.set(sd * 0.42, 1.42, 0);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), gold); bd.position.y = 0.14; ch.add(bd);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gold); hd.position.y = 0.32; ch.add(hd);
    for (const w of [-1, 1]) { const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), gold); wg.material = gold; wg.position.set(-sd * 0.2, 0.35, w * 0.14); wg.rotation.set(0, 0, sd * 0.6); ch.add(wg); }
    a.add(ch);
  }
  for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(GEO.rock, MAT.rock2); st.scale.setScalar(0.45); st.position.set(rand(-0.8, 0.8), 0.25, rand(-0.6, 0.6)); a.add(st); }
  const gl = glowSprite(0xffe08a, 4, 0.6); gl.position.y = 1.3; a.add(gl);
  a.position.set(2.6, 0, -at); a.rotation.y = 0.3; p.group.add(a);
}
let sheepTpl = null;
function sheep() { if (!sheepTpl) sheepTpl = makePet('lamb'); return sheepTpl.clone(); }
function addNativity(p, at = 0, dx = 0) { // the stable, the manger, Mary and Joseph (Luke 2:7)
  const st = new THREE.Group(), wood = MAT.wood;
  for (const [x, z] of [[-1.1, -0.8], [1.1, -0.8], [-1.1, 0.8], [1.1, 0.8]]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), wood); post.position.set(x, 1.2, z); st.add(post); }
  for (const sd of [-1, 1]) { const rf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.15), MAT.hay); rf.position.set(0, 2.6, sd * 0.5); rf.rotation.x = sd * 0.5; st.add(rf); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 0.1), wood); back.position.set(0, 1.15, 0.85); st.add(back);
  const mg = new THREE.Mesh(roundedBox(0.8, 0.35, 0.45, 0.04, 1), wood); mg.position.set(0, 0.45, 0); st.add(mg);
  const hay = new THREE.Mesh(roundedBox(0.72, 0.12, 0.38, 0.05, 1), MAT.hay); hay.position.set(0, 0.66, 0); st.add(hay);
  const baby = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.26, 4, 8), MAT.swaddle); baby.rotation.z = Math.PI / 2; baby.position.set(0, 0.76, 0); st.add(baby);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), std(0xa86b3c, 0.8)); head.position.set(0.22, 0.78, 0); st.add(head);
  const gl = glowSprite(0xfff0c0, 2.6, 0.8); gl.position.set(0, 0.9, 0); st.add(gl);
  st.position.set(-2.2 + dx, 0, 4.2 - at); st.rotation.y = Math.PI; st.scale.setScalar(0.95); p.group.add(st);
  const base = { pattern: 'plain', glasses: false, bag: false, watch: false, earrings: false };
  const mary = makeHuman({ ...base, body: 'f', skin: '#a86b3c', outfit: 'robe', robeCol: '#2f5fb3', hairStyle: 'headcloth', clothCol: '#f5f5f5', hair: '#2b1a10' });
  mary.position.set(-1.5 + dx, 0, 3.2 - at); mary.rotation.y = Math.PI / 2 - 0.8; p.group.add(mary); p.humans.push(mary);
  const jo = makeHuman({ ...base, body: 'm', skin: '#8d5524', outfit: 'robe', robeCol: '#7f5539', hairStyle: 'headcloth', clothCol: '#d8c39a', hair: '#2b1a10', beard: true, beardCol: '#2b1a10', staff: true });
  jo.position.set(-3.0 + dx, 0, 2.9 - at); jo.rotation.y = Math.PI / 2 - 0.3; p.group.add(jo); p.moses = jo; jo.userData.cheer = true;
  const b = textSprite('Glory to God!'); b.position.set(0, 2.55, 0); jo.add(b);
}
function addLeader(p) { // Moses at the sea and in the wilderness, Joshua at the Jordan and Jericho
  if (p.theme === 'bethlehem') return addNativity(p);
  const jos = p.theme === 'jericho' || p.theme === 'jordan';
  const m = makeHuman(jos ? { body: 'm', skin: '#8d5524', outfit: 'robe', robeCol: '#c1121f', hairStyle: 'short', hair: '#2b1a10', beard: true, beardCol: '#2b1a10', staff: false, pattern: 'plain', glasses: false, bag: false, watch: false, earrings: false }
    : { body: 'm', skin: '#a86b3c', outfit: 'robe', robeCol: '#7a4a2a', hairStyle: 'headcloth', clothCol: '#e9e1cf', hair: '#dcdcdc', beard: true, beardCol: '#e8e8e8', staff: true, pattern: 'plain', glasses: false, bag: false, watch: false, earrings: false });
  m.position.set(-2.4, 0, 2.5); m.rotation.y = Math.PI / 2 - 0.45; m.userData.cheer = true;
  const b = textSprite(WORLD_INFO[p.theme].say); b.position.set(0, 2.55, 0); m.add(b);
  p.group.add(m); p.moses = m;
}

/* ---------- word labels over sins and temptations ---------- */
const labelCache = new Map();
function wordLabel(word, kind = 'sin') {
  const key = kind + word; let mt = labelCache.get(key);
  if (!mt) {
    const tex = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = kind === 'sin' ? 'rgba(36,6,10,.9)' : 'rgba(60,20,70,.9)'; g.beginPath(); g.roundRect(6, 12, w - 12, h - 24, 24); g.fill();
      g.strokeStyle = kind === 'sin' ? '#ff5a4a' : '#d77bff'; g.lineWidth = 6; g.stroke();
      let fs = 62; g.font = `900 ${fs}px Nunito, sans-serif`;
      while (g.measureText(word).width > w - 60 && fs > 24) { fs -= 4; g.font = `900 ${fs}px Nunito, sans-serif`; }
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, w / 2, h / 2 + 3);
    }, { wrap: false });
    mt = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }); labelCache.set(key, mt);
  }
  const sp2 = new THREE.Sprite(mt); sp2.scale.set(2.2, 0.55, 1); return sp2;
}
const LABEL_Y = { rock: 1.45, pool: 0.8, arch: 2.3, block: 3.3, wheel: 1.65, snake: 1.05 };
/* ---------- obstacles and pickups ---------- */
const DEPTH = { rock: 1.1, arch: 0.5, block: 1.3, pool: 2.2, snake: 0.9, wheel: 0.6 };
function makeObstacle(type) {
  const g = new THREE.Group(), cast = o => { o.castShadow = true; return o; };
  if (type === 'rock') {
    const m = cast(new THREE.Mesh(GEO.rock, MAT.rock)); m.scale.set(1.2, 0.8, 1); m.position.y = 0.42; m.rotation.y = rand(0, 6); g.add(m);
    const s = new THREE.Mesh(GEO.rock, MAT.rock2); s.scale.setScalar(0.35); s.position.set(rand(-0.6, 0.6), 0.15, 0.35); g.add(s);
  } else if (type === 'arch') {
    for (const x of [-1, 1]) { const p = cast(new THREE.Mesh(GEO.post, MAT.coral)); p.position.set(x, 1.15, 0); g.add(p); }
    const b = cast(new THREE.Mesh(GEO.beam, MAT.coral)); b.position.y = 1.45; g.add(b);
    for (let i = 0; i < 12; i++) { const k = new THREE.Mesh(GEO.knob, i % 2 ? MAT.coral2 : MAT.coral); k.position.set(rand(-1.1, 1.1), rand(1.25, 1.75), rand(-0.25, 0.25)); k.rotation.set(rand(-1.4, 1.4), 0, rand(-1.4, 1.4)); k.scale.setScalar(rand(0.7, 1.3)); g.add(k); }
    for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(GEO.strand, MAT.weed); s.position.set(-0.9 + i * 0.3, 1.04, 0.12); s.scale.y = rand(0.7, 1.3); g.add(s); }
  } else if (type === 'snake') { // the serpent (Genesis 3): slithers across the path
    const c = new THREE.Group(), segs = [];
    for (let i = 0; i < 10; i++) { const k = 1 - i * 0.065, sg = cast(new THREE.Mesh(GEO.seg, i % 3 === 1 ? MAT.snake2 : MAT.snake)); sg.scale.setScalar(k); sg.position.set(0, 0.16 * k, i * 0.2 - 0.38); c.add(sg); segs.push(sg); }
    const hd = new THREE.Mesh(GEO.snakeHead, MAT.snake); hd.position.set(0, 0.22, -0.62); hd.scale.set(1.05, 0.7, 1.35); c.add(hd);
    for (const sd of [-1, 1]) { const ey = new THREE.Mesh(GEO.eye, MAT.snakeEye); ey.position.set(sd * 0.1, 0.32, -0.72); c.add(ey); }
    const tg = new THREE.Mesh(GEO.tongue, MAT.red); tg.position.set(0, 0.2, -0.94); c.add(tg);
    c.scale.setScalar(1.35); g.add(c); g.userData.body = c; g.userData.segs = segs;
  } else if (type === 'wheel') {
    const spin = new THREE.Group(); spin.position.y = 0.56; g.add(spin);
    const b = cast(new THREE.Mesh(GEO.boulder, MAT.rock)); b.scale.setScalar(0.95); spin.add(b);
    for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(GEO.rock, MAT.rock2); k.scale.setScalar(0.22); const a = i * 1.26; k.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.45, (i % 2 ? 0.2 : -0.2)); spin.add(k); }
    const dust = glowSprite(0xd8b47a, 1.6, 0.35); dust.position.set(0, 0.15, 0.4); g.add(dust);
    g.userData.spin = spin;
  } else if (type === 'pool') {
    const m = new THREE.Mesh(GEO.pool, MAT.pool); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.scale.set(0.95, 1, 1); g.add(m);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, pb = new THREE.Mesh(GEO.pebble, MAT.rock2); pb.position.set(Math.cos(a) * 1.1, 0.04, Math.sin(a) * 1.1); g.add(pb); }
  } else {
    const v = ri(3);
    if (v === 0) { const b = cast(new THREE.Mesh(GEO.block, MAT.block)); b.position.y = 1.3; g.add(b); const c = cast(new THREE.Mesh(GEO.cap, MAT.cap)); c.position.y = 2.7; g.add(c); }
    else if (v === 1) { const c = cast(new THREE.Mesh(GEO.column, MAT.pillar)); c.position.y = 1.3; g.add(c); const cp = cast(new THREE.Mesh(GEO.capital, MAT.pillar)); cp.position.y = 2.75; g.add(cp); }
    else { // wrecked Egyptian chariot
      const c = cast(new THREE.Mesh(GEO.cart, MAT.gold)); c.position.set(0, 0.7, 0); c.rotation.z = 0.35; g.add(c);
      const w = cast(new THREE.Mesh(GEO.wheel, MAT.wood)); w.position.set(0.55, 1.3, 0.1); w.rotation.y = 0.3; g.add(w);
      for (let i = 0; i < 3; i++) { const sp2 = new THREE.Mesh(GEO.spoke, MAT.wood); sp2.rotation.z = i * 1.05; w.add(sp2); }
      const w2 = cast(new THREE.Mesh(GEO.wheel, MAT.wood)); w2.position.set(-0.6, 0.12, 0.2); w2.rotation.x = Math.PI / 2; g.add(w2);
      const rail = cast(new THREE.Mesh(roundedBox(1.5, 0.35, 0.12, 0.05, 1), MAT.blue)); rail.position.set(-0.1, 1.3, -0.4); rail.rotation.z = 0.35; g.add(rail);
      const tall = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 0.9), new THREE.MeshBasicMaterial({ visible: false })); tall.position.y = 1.2; g.add(tall);
    }
  }
  const word = pick(SIN_WORDS[type]), lb = wordLabel(word); lb.position.y = LABEL_Y[type]; g.add(lb); g.userData.word = word; g.userData.label = lb;
  const hz = new THREE.Sprite(MAT.haze); g.userData.haze = hz; const hs = { rock: 2.6, pool: 2.8, arch: 3.4, block: 4, wheel: 2.6, snake: 2.4 }[type];
  hz.scale.setScalar(hs); hz.position.y = type === 'block' ? 1.4 : type === 'arch' ? 1.3 : 0.6; hz.renderOrder = -1; g.add(hz);
  return g;
}
function makeGift(type) { // gold, frankincense and myrrh (Matthew 2:11)
  const g = new THREE.Group();
  if (type === 'gold') { const c = new THREE.Mesh(roundedBox(0.6, 0.38, 0.42, 0.05, 2), MAT.armourGold); c.position.y = 0.9; g.add(c); const l = new THREE.Mesh(roundedBox(0.64, 0.12, 0.46, 0.04, 1), MAT.armourGold); l.position.y = 1.14; g.add(l); }
  else if (type === 'frank') { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.55, 16), std(0xf1e6cf, 0.4, 0.2)); j.position.y = 0.9; g.add(j); const lid = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, 6.3, 0, 1.6), MAT.armourGold); lid.position.y = 1.17; g.add(lid); const sm = glowSprite(0xffffff, 1.2, 0.5); sm.position.y = 1.5; g.add(sm); }
  else { const f = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), std(0x6a2a1a, 0.25, 0.3)); f.position.y = 0.88; g.add(f); const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 10), MAT.armourGold); nk.position.y = 1.22; g.add(nk); }
  const gl = glowSprite(0xffe08a, 2.6, 0.8); gl.position.y = 1; g.add(gl);
  return g;
}
function makeToken(type) { // things to find in the story chapters
  if (type === 'magi') return makeGift(Object.keys(MAGI)[tokN % 3]);
  const g = new THREE.Group();
  if (type === 'stone') { const m = new THREE.Mesh(GEO.rock, MAT.memorial); m.scale.set(0.75, 0.62, 0.7); m.position.y = 0.85; m.castShadow = true; g.add(m); const b = new THREE.Mesh(GEO.beltRing, MAT.armourGold); b.scale.set(1.15, 1.15, 0.6); b.rotation.x = Math.PI / 2; b.position.y = 0.85; g.add(b); }
  else { // a ram's-horn trumpet
    let r = 0.05; for (let i = 0; i < 11; i++) { const a = i * 0.17, sg = new THREE.Mesh(GEO.seg, i > 8 ? MAT.armourGold : MAT.horn); r = 0.05 + i * 0.012; sg.scale.setScalar(r / 0.13); sg.position.set(-0.42 + i * 0.085, 0.72 + a * a * 0.17, 0); g.add(sg); }
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.3, 18, 1, true), MAT.armourGold); bell.position.set(0.52, 1.33, 0); bell.rotation.z = 2.5; g.add(bell);
  }
  const gl = glowSprite(0xffe08a, 2.6, 0.8); gl.position.y = 0.95; g.add(gl); return g;
}
function makeTempt(type) { // shiny on the outside: touch it and it costs you
  const g = new THREE.Group();
  if (type === 'calf') {
    const pl = new THREE.Mesh(GEO.plinth, MAT.cap); pl.position.y = 0.15; g.add(pl);
    const b = new THREE.Mesh(GEO.calfBody, MAT.idol); b.position.y = 0.72; g.add(b);
    const hd = new THREE.Mesh(GEO.calfHead, MAT.idol); hd.position.set(0, 0.92, -0.4); g.add(hd);
    for (const sd of [-1, 1]) { const hn = new THREE.Mesh(GEO.horn, MAT.idol); hn.position.set(sd * 0.1, 1.08, -0.42); hn.rotation.z = -sd * 0.5; g.add(hn); }
    for (const [lx, lz] of [[-0.1, -0.24], [0.1, -0.24], [-0.1, 0.24], [0.1, 0.24]]) { const lg = new THREE.Mesh(GEO.leg, MAT.idol); lg.position.set(lx, 0.45, lz); g.add(lg); }
  } else if (type === 'fruit') {
    const a = new THREE.Mesh(GEO.apple, MAT.apple); a.position.y = 0.95; a.scale.set(1, 0.92, 1); g.add(a);
    const st = new THREE.Mesh(GEO.stem, MAT.wood); st.position.y = 1.28; g.add(st);
    const lf = new THREE.Mesh(GEO.leaf, MAT.leaf); lf.position.set(0.09, 1.3, 0); lf.scale.set(1, 0.3, 0.55); lf.rotation.z = -0.5; g.add(lf);
  } else {
    const b = new THREE.Mesh(GEO.bag, MAT.bag); b.position.y = 0.55; b.scale.set(1, 1.1, 1); g.add(b);
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(GEO.coin, MAT.silver); c.position.set(rand(-0.45, 0.45), 0.03 + (i % 3) * 0.035, rand(-0.35, 0.35)); g.add(c); }
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(GEO.coin, MAT.silver); c.position.set(-0.05 + i * 0.03, 0.95 + i * 0.03, -0.1); c.rotation.x = 1.2; g.add(c); }
  }
  const gl = glowSprite(type === 'fruit' ? 0xff6a5a : 0xffd25a, 2.4, 0.7); gl.position.y = 0.9; g.add(gl);
  const lb = wordLabel(TEMPTS[type], 'tempt'); lb.position.y = 1.85; g.add(lb); g.userData.label = lb;
  return g;
}
const mannaGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffe39a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
function makeManna() { const g = new THREE.Group(); g.add(new THREE.Mesh(GEO.manna, MAT.manna)); const s = new THREE.Sprite(mannaGlowMat); s.scale.setScalar(0.85); g.add(s); return g; }
// shared shapes for the newer power-ups
const PG = {
  rod: new THREE.CylinderGeometry(0.035, 0.055, 1.6, 8), knob: new THREE.SphereGeometry(0.075, 10, 8), wave: new THREE.TorusGeometry(0.34, 0.09, 8, 16, Math.PI * 0.75),
  loop: new THREE.TorusGeometry(0.34, 0.028, 6, 28), stone: new THREE.DodecahedronGeometry(0.15, 1), sun: new THREE.SphereGeometry(0.32, 20, 14), ray: new THREE.ConeGeometry(0.07, 0.22, 6),
  wheel: new THREE.TorusGeometry(0.46, 0.055, 8, 28), spoke: new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), spout: new THREE.ConeGeometry(0.13, 0.4, 10), flame: new THREE.ConeGeometry(0.07, 0.24, 8),
  jar: new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.3, 0.22], [0.32, 0.42], [0.2, 0.62], [0.15, 0.68], [0.2, 0.76]].map(v => new THREE.Vector2(v[0], v[1])), 20),
};
MAT.clay = std(0xb5653a, 0.75, 0, { side: THREE.DoubleSide });
MAT.partWave = std(0x3fb4f2, 0.2, 0, { emissive: 0x1a78c8, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 });
function makePower(type) {
  const g = new THREE.Group(), at = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  if (type === 'shield') {
    at(new THREE.Mesh(GEO.shieldDisc, MAT.faith), 0, 1.0, 0); at(new THREE.Mesh(GEO.crossV, MAT.armourGold), 0, 1.0, 0.05); at(new THREE.Mesh(GEO.crossH, MAT.armourGold), 0, 1.08, 0.06);
    const rim = at(new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 28), MAT.armourGold), 0, 1.0, 0);
    at(glowSprite(0x8cc8ff, 2.6), 0, 1, 0);
  } else if (type === 'sword') {
    const sw = new THREE.Group(); sw.rotation.z = 0.5; at(sw, 0, 1.0, 0);
    const bl = new THREE.Mesh(GEO.blade, MAT.blade); bl.position.y = 0.25; sw.add(bl);
    const gd = new THREE.Mesh(GEO.guard, MAT.armourGold); gd.position.y = -0.27; sw.add(gd);
    const ht = new THREE.Mesh(GEO.hilt, MAT.leather); ht.position.y = -0.4; sw.add(ht);
    const pm = new THREE.Mesh(GEO.pommel, MAT.armourGold); pm.position.y = -0.53; sw.add(pm);
    at(glowSprite(0xbfe0ff, 2.8), 0, 1, 0);
  } else if (type === 'helmet') {
    at(new THREE.Mesh(GEO.helm, MAT.armour), 0, 0.85, 0);
    const cr = at(new THREE.Mesh(GEO.crest, MAT.red), 0, 1.25, 0);
    for (const sd of [-1, 1]) at(new THREE.Mesh(GEO.cheek, MAT.armour), sd * 0.3, 0.8, -0.08);
    at(glowSprite(0xdfe8ff, 2.6), 0, 1, 0);
  } else if (type === 'belt') {
    const r = at(new THREE.Mesh(GEO.beltRing, MAT.leather), 0, 0.95, 0); r.scale.set(1, 1, 2.2); r.rotation.x = Math.PI / 2 - 0.4;
    at(new THREE.Mesh(GEO.buckle, MAT.armourGold), 0, 0.82, -0.34);
    at(glowSprite(0xffe2a0, 2.4), 0, 0.95, 0);
  } else if (type === 'breast') {
    at(new THREE.Mesh(GEO.plate, MAT.armour), 0, 1.0, 0);
    at(new THREE.Mesh(GEO.crossV, MAT.armourGold), 0, 1.02, -0.1); at(new THREE.Mesh(GEO.crossH, MAT.armourGold), 0, 1.1, -0.11);
    at(glowSprite(0xdfe8ff, 2.6), 0, 1, 0);
  } else if (type === 'shoes') {
    for (const sd of [-1, 1]) { at(new THREE.Mesh(GEO.sandal, MAT.leather), sd * 0.13, 0.7, 0); const st = at(new THREE.Mesh(GEO.strap, MAT.armourGold), sd * 0.13, 0.76, -0.05); st.rotation.y = Math.PI / 2; }
    for (const sd of [-1, 1]) { const w = at(new THREE.Mesh(GEO.doveWing, MAT.dove), sd * 0.38, 0.82, 0.1); w.scale.setScalar(0.6); w.rotation.z = sd * 0.5; }
    at(glowSprite(0xfff0c0, 2.2), 0, 0.8, 0);
  } else if (type === 'grace') {
    at(new THREE.Mesh(GEO.crossV, MAT.graceGold), 0, 1.0, 0).scale.set(1.4, 1.6, 1.4);
    at(new THREE.Mesh(GEO.crossH, MAT.graceGold), 0, 1.18, 0).scale.set(1.4, 1.4, 1.4);
    at(glowSprite(0xffd060, 3.2), 0, 1.05, 0);
  } else if (type === 'dove') {
    const d = new THREE.Group(); at(d, 0, 1.15, 0);
    const bd = new THREE.Mesh(GEO.doveBody, MAT.dove); bd.scale.set(0.8, 0.8, 1.4); d.add(bd);
    const hd = new THREE.Mesh(GEO.doveHead, MAT.dove); hd.position.set(0, 0.12, -0.28); d.add(hd);
    const bk = new THREE.Mesh(GEO.beak, MAT.armourGold); bk.rotation.x = -Math.PI / 2; bk.position.set(0, 0.1, -0.4); d.add(bk);
    for (const sd of [-1, 1]) { const w = new THREE.Mesh(GEO.doveWing, MAT.dove); w.position.set(sd * 0.36, 0.06, 0); w.rotation.z = sd * 0.35; d.add(w); }
    g.userData.dove = d; at(glowSprite(0xffffff, 3.2, 0.8), 0, 1.15, 0);
  } else if (type === 'staff') {
    const s = new THREE.Mesh(GEO.staff, MAT.staff); s.position.y = 0.9; s.rotation.z = 0.2; g.add(s);
    const c = new THREE.Mesh(GEO.crook, MAT.staff); c.position.set(-0.27, 1.55, 0); c.rotation.z = -0.4; g.add(c);
    const gl = glowSprite(0xffd25a, 2.4); gl.position.y = 1; g.add(gl);
  } else if (type === 'rod') {
    const r = at(new THREE.Mesh(PG.rod, MAT.staff), 0, 1.0, 0); r.rotation.z = -0.18; at(new THREE.Mesh(PG.knob, MAT.armourGold), 0.14, 1.78, 0);
    for (const sd of [-1, 1]) { const w = at(new THREE.Mesh(PG.wave, MAT.partWave), sd * 0.5, 0.75, 0); w.rotation.y = sd > 0 ? 0 : Math.PI; }
    at(glowSprite(0x59c8ff, 2.3, 0.9), 0, 1.15, 0);
  } else if (type === 'sling') {
    const l = at(new THREE.Mesh(PG.loop, MAT.leather), 0, 1.15, 0); l.scale.set(0.75, 1.25, 1);
    at(new THREE.Mesh(PG.stone, MAT.memorial), 0, 0.72, 0); at(glowSprite(0xffd9a0, 2.6), 0, 1, 0);
  } else if (type === 'sun') {
    at(new THREE.Mesh(PG.sun, MAT.star), 0, 1.1, 0);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = at(new THREE.Mesh(PG.ray, MAT.star), Math.cos(a) * 0.48, 1.1 + Math.sin(a) * 0.48, 0); r.rotation.z = a - Math.PI / 2; }
    at(glowSprite(0xffc040, 2.3, 0.8), 0, 1.15, 0);
  } else if (type === 'fire') {
    at(new THREE.Mesh(PG.wheel, MAT.graceGold), 0, 0.95, 0); for (let i = 0; i < 3; i++) at(new THREE.Mesh(PG.spoke, MAT.graceGold), 0, 0.95, 0).rotation.z = i * Math.PI / 3;
    for (let i = 0; i < 5; i++) at(glowSprite(i % 2 ? 0xff7a1a : 0xffc040, 1.3, 0.8), -0.5 + i * 0.25, 1.35 + (i % 2) * 0.25, 0);
    at(glowSprite(0xff6a10, 2.2, 0.8), 0, 1.1, 0);
  } else if (type === 'jar') {
    at(new THREE.Mesh(PG.jar, MAT.clay), 0, 0.55, 0); for (let i = 0; i < 5; i++) at(new THREE.Mesh(GEO.manna, MAT.manna), Math.cos(i * 1.26) * 0.13, 1.3 + (i % 2) * 0.09, Math.sin(i * 1.26) * 0.13);
    at(glowSprite(0xffe39a, 2.1), 0, 1.05, 0);
  } else if (type === 'lamp') {
    const b = at(new THREE.Mesh(PG.sun, MAT.clay), 0, 0.85, 0); b.scale.set(1.35, 0.6, 1); const sp = at(new THREE.Mesh(PG.spout, MAT.clay), 0.4, 0.92, 0); sp.rotation.z = -1.1;
    at(new THREE.Mesh(PG.flame, MAT.star), 0.55, 1.18, 0); at(glowSprite(0xffb040, 1.7, 1), 0.55, 1.2, 0); at(glowSprite(0xffd890, 2.1, 0.7), 0, 1.05, 0);
  } else if (type === 'scroll') {
    const sc = new THREE.Mesh(GEO.scroll, MAT.parch); sc.position.y = 1.1; g.add(sc);
    const rod = new THREE.Mesh(GEO.rod, MAT.wood); rod.position.y = 1.1; g.add(rod);
    const rb = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 14), MAT.red); rb.position.y = 1.1; rb.rotation.y = Math.PI / 2; g.add(rb);
    const gl = glowSprite(0xfff0b0, 3); gl.position.y = 1.1; g.add(gl);
  } else if (type === 'star') {
    const st = new THREE.Mesh(GEO.star, MAT.star); st.position.y = 1.2; st.scale.set(1, 1.4, 1); g.add(st);
    const gl = glowSprite(0xfff1c2, 3.4); gl.position.y = 1.2; g.add(gl);
  }
  return g;
}
function addItem(p, obj, kind, type, lane, s, extra = {}) {
  obj.position.x = LANES[lane]; obj.position.z = -s; p.group.add(obj);
  const it = Object.assign({ obj, kind, type, lane, x: LANES[lane], s, hit: false, dead: false, depth: DEPTH[type] || 0.9 }, extra);
  p.items.push(it); return it;
}
let nextGiftAt = 60;
let genSpeed = 14, nextPowerAt = 300, scrollAt = 99999, starAt = 99999;
let rodFirst = false, lastPower = '';
function pickPower() {
  const need = ARMOR.filter(a => !(R && R.armor.includes(a)));
  if (rodFirst) { rodFirst = false; return 'rod'; }
  let t; do t = pick([...need, ...need, 'grace', 'dove', 'staff', 'shield', 'sword', ...EXTRA, ...EXTRA, 'rod']); while (t === lastPower);
  return lastPower = t;
}
function tutorialRows(p) { // a gentle, scripted first stretch
  for (let i = 0; i < 3; i++) addItem(p, makeObstacle('rock'), 'obs', 'rock', i, 55);
  mannaLine(p, 1, 55, 'rock');
  for (let i = 0; i < 3; i++) addItem(p, makeObstacle('arch'), 'obs', 'arch', i, 90);
  mannaLine(p, 1, 90, 'arch');
  for (const i of [0, 1]) addItem(p, makeObstacle('block'), 'obs', 'block', i, 125);
  mannaLine(p, 2, 125, null);
}
function spawnRows(p) {
  if (p.first && tut) { tutorialRows(p); return; }
  let s = p.first ? 75 : 26;
  const sp = Math.min(MAX_SPEED, genSpeed + 1);
  while (s < p.L - 18) {
    const gap = Math.max(13, 26 - (sp - 14) * 0.5) / D().dens;
    const extra = spawnRow(p, s, gap, sp, p.L - 18 - s) || 0;
    if (story && story.tok && p.d0 + s >= nextTokAt && s - gap * 0.5 > 8) {
      const at = s - gap * 0.5, free = [0, 1, 2].filter(l => !p.items.some(i => i.kind !== 'manna' && i.lane === l && Math.abs(i.s - at) < 5));
      addItem(p, makeToken(story.tok), 'token', story.tok === 'magi' ? Object.keys(MAGI)[tokN % 3] : story.tok, free.length ? pick(free) : 1, at); tokN++; nextTokAt = p.d0 + s + story.every;
    }
    s += gap * rand(0.95, 1.25) + extra;
  }
}
function mannaLine(p, l, s, t) {
  for (let k = -3; k <= 3; k++) {
    let y = 0.75;
    if (t === 'rock' || t === 'pool') y = 0.75 + 1.4 * Math.max(0, 1 - (k / 3.3) ** 2);
    else if (t === 'arch') y = 0.45;
    const m = makeManna(); m.position.y = y;
    addItem(p, m, 'manna', 'manna', l, s + k * 2, { baseY: y });
  }
}
function spawnRow(p, s, gap, sp, room = 99) {
  const lvl = clamp((sp - 14) / 18, 0, 1), r = Math.random(), types = ['rock', 'arch', 'block'];
  const sr = Math.random();
  if (lvl > 0.25 && room > 26 && sr > 0.86) { // patterns that need quick feet
    if (Math.random() < 0.5) { // zig-zag: the open path moves lane to lane
      const path = Math.random() < 0.5 ? [0, 1, 2] : [2, 1, 0], step = 7 + (1 - lvl) * 3;
      path.forEach((free, k) => { for (let i = 0; i < 3; i++) if (i !== free) addItem(p, makeObstacle('block'), 'obs', 'block', i, s + k * step); const m = makeManna(); m.position.y = 0.75; addItem(p, m, 'manna', 'manna', free, s + k * step, { baseY: 0.75 }); });
      return step * 2;
    }
    const t1 = Math.random() < 0.5 ? 'rock' : 'arch', t2 = t1 === 'rock' ? 'arch' : 'rock', d2 = 9; // leap, then duck (or the other way)
    for (let i = 0; i < 3; i++) { addItem(p, makeObstacle(t1), 'obs', t1, i, s); addItem(p, makeObstacle(t2), 'obs', t2, i, s + d2); }
    mannaLine(p, ri(3), s, t1);
    return d2;
  }
  if (lvl > 0.04 && sr < 0.08) { addItem(p, makeObstacle('snake'), 'obs', 'snake', 1, s, { ph: rand(0, 6) }); return; }
  if (lvl > 0.08 && sr < 0.15) { const l = ri(3); addItem(p, makeObstacle('wheel'), 'obs', 'wheel', l, Math.min(s + 22, p.L - 4)); mannaLine(p, (l + 1 + ri(2)) % 3, s, null); return; }
  let row = [null, null, null];
  if (r < 0.4 - lvl * 0.15) row[ri(3)] = pick(types);
  else if (r < 0.8) { const free = ri(3); for (let i = 0; i < 3; i++) if (i !== free) row[i] = pick(types); }
  else if (r < 0.9) { const t = Math.random() < 0.5 ? 'rock' : 'arch'; row = [t, t, t]; }
  else row = ['pool', 'pool', 'pool'];
  row.forEach((t, i) => { if (t) addItem(p, makeObstacle(t), 'obs', t, i, s); });
  let ml = -1;
  if (Math.random() < 0.8) { // manna line that teaches the move
    const ok = [0, 1, 2].filter(i => row[i] !== 'block'); ml = pick(ok);
    mannaLine(p, ml, s, row[ml]);
  }
  const at = p.d0 + s, ps = s - gap * 0.5;
  if (p.theme === 'bethlehem' && !story && R && R.magi.length < 3 && at >= nextGiftAt && ps > 12) {
    const left = Object.keys(MAGI).filter(k => !R.magi.includes(k)); const t = pick(left);
    addItem(p, makeGift(t), 'gift', t, ri(3), ps); nextGiftAt = at + rand(140, 240); return;
  }
  if (at > (story ? 90 : 140) && Math.random() < (story && story.tempt ? 0.8 : 0.3 + lvl * 0.15) && s + gap * 0.45 < p.L - 12) { // temptation between rows
    const lanes = [0, 1, 2].filter(i => i !== ml), t = (story && story.tempt) || pick(['calf', 'fruit', 'silver']);
    addItem(p, makeTempt(t), 'tempt', t, pick(lanes), s + gap * 0.45);
  }
  if (ps > 12) {
    if (at >= nextPowerAt) { nextPowerAt = at + rand(170, 290); const t = pickPower(); addItem(p, makePower(t), 'power', t, ri(3), ps); }
    else if (at >= scrollAt) { scrollAt = 99999; addItem(p, makePower('scroll'), 'scroll', 'scroll', ri(3), ps); }
    else if (at >= starAt) { starAt = 99999; addItem(p, makePower('star'), 'star', 'star', ri(3), ps); }
  }
}

/* =========================================================
   HERO, CHARIOT
   ========================================================= */
const playerRoot = new THREE.Group(); scene.add(playerRoot);
let hero = null;
function buildHero() {
  if (hero) { playerRoot.remove(hero); disposeHuman(hero); }
  hero = makeHuman({ ...look(), girded: true }); hero.rotation.y = Math.PI / 2; playerRoot.add(hero);
  heroSword = new THREE.Group(); heroSword.visible = false;
  const bl = new THREE.Mesh(GEO.blade, MAT.blade); bl.rotation.z = Math.PI / 2; bl.position.set(0.6, 0, 0); heroSword.add(bl);
  const gd = new THREE.Mesh(GEO.guard, MAT.armourGold); gd.rotation.z = Math.PI / 2; gd.position.set(0.08, 0, 0); heroSword.add(gd);
  const gw = glowSprite(0x9fd0ff, 1.6, 0.7); gw.position.set(0.6, 0, 0); heroSword.add(gw);
  heroRod = new THREE.Group(); heroRod.visible = false; { const r = new THREE.Mesh(PG.rod, MAT.staff); r.position.y = -0.35; const k = new THREE.Mesh(PG.knob, MAT.armourGold); k.position.y = -1.17; const gl = glowSprite(0x7fd4ff, 1.8, 0.9); gl.position.y = -1.17; heroRod.add(r, k, gl); } hero.userData.bones.handR.add(heroRod);
  heroSword.position.set(0.02, 0.84, 0.2); hero.userData.bones.handR.add(heroSword);
  heroSword.position.sub(new THREE.Vector3(0, 0.9, 0.205)).add(new THREE.Vector3(0.02, -0.05, 0));
}
let heroSword = null, heroRod = null;
let pet = null, petX = 1.4;
function makePet(id) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.body = body; g.userData.legs = [];
  const leg = (mt, x, z, len = 0.34) => { const l = new THREE.Group(), m = new THREE.Mesh(GEO.petLeg, mt); m.scale.y = len / 0.34; m.position.y = -len / 2; l.add(m); l.position.set(x, len, z); g.add(l); g.userData.legs.push(l); };
  if (id === 'lamb') {
    const wool = std(0xf6f2e8, 0.95), dark = std(0x3a3030, 0.8);
    for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(GEO.woolBall, wool); w.position.set(rand(-0.12, 0.12), 0.48 + rand(-0.05, 0.08), -0.22 + i * 0.07); w.scale.setScalar(rand(0.95, 1.25)); w.castShadow = true; body.add(w); }
    const hd = new THREE.Mesh(GEO.petHead, dark); hd.position.set(0, 0.6, -0.38); hd.scale.set(0.85, 0.95, 1.15); body.add(hd);
    const tuft = new THREE.Mesh(GEO.woolBall, wool); tuft.scale.setScalar(0.5); tuft.position.set(0, 0.7, -0.36); body.add(tuft);
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(GEO.petEar, dark); e.position.set(sd * 0.12, 0.62, -0.33); e.scale.set(1.6, 0.6, 0.8); body.add(e); }
    for (const [x, z] of [[-0.09, -0.16], [0.09, -0.16], [-0.09, 0.16], [0.09, 0.16]]) leg(dark, x, z);
  } else if (id === 'donkey') {
    const grey = std(0x8a8580, 0.9), dk = std(0x4a4440, 0.9), pale = std(0xd8d2c8, 0.9);
    const t = new THREE.Mesh(roundedBox(0.38, 0.42, 0.9, 0.14, 2), grey); t.position.y = 0.78; t.castShadow = true; body.add(t);
    const nk = new THREE.Mesh(roundedBox(0.18, 0.46, 0.22, 0.07, 2), grey); nk.position.set(0, 1.04, -0.42); nk.rotation.x = 0.5; body.add(nk);
    const hd = new THREE.Mesh(roundedBox(0.2, 0.22, 0.44, 0.08, 2), grey); hd.position.set(0, 1.22, -0.62); hd.rotation.x = 0.35; body.add(hd);
    const mz = new THREE.Mesh(roundedBox(0.19, 0.16, 0.14, 0.06, 2), pale); mz.position.set(0, 1.12, -0.82); body.add(mz);
    for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 6), dk); e.position.set(sd * 0.07, 1.45, -0.52); e.rotation.z = sd * -0.25; body.add(e); }
    const mane = new THREE.Mesh(roundedBox(0.05, 0.36, 0.2, 0.02, 1), dk); mane.position.set(0, 1.18, -0.38); mane.rotation.x = 0.5; body.add(mane);
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.4, 5), dk); tl.position.set(0, 0.7, 0.47); tl.rotation.x = -0.4; body.add(tl);
    for (const [x, z] of [[-0.11, -0.32], [0.11, -0.32], [-0.11, 0.32], [0.11, 0.32]]) leg(dk, x, z, 0.6);
  } else {
    const d = new THREE.Group(); body.add(d);
    const bd = new THREE.Mesh(GEO.doveBody, MAT.dove); bd.scale.set(0.8, 0.8, 1.4); d.add(bd);
    const hd = new THREE.Mesh(GEO.doveHead, MAT.dove); hd.position.set(0, 0.12, -0.28); d.add(hd);
    const bk = new THREE.Mesh(GEO.beak, MAT.armourGold); bk.rotation.x = -Math.PI / 2; bk.position.set(0, 0.1, -0.4); d.add(bk);
    g.userData.wings = [-1, 1].map(sd => { const w = new THREE.Mesh(GEO.doveWing, MAT.dove); w.position.set(sd * 0.36, 0.06, 0); d.add(w); return w; });
    const gl = glowSprite(0xffffff, 1.4, 0.5); d.add(gl);
  }
  return g;
}
function buildPet() {
  if (pet) { scene.remove(pet); pet = null; }
  if (S.pet && S.pets.includes(S.pet)) { pet = makePet(S.pet); scene.add(pet); }
}
function updatePet(dt) {
  if (!pet) return;
  const play = state === 'play' || state === 'countdown';
  const want = state === 'menu' || creatorOpen ? 1.3 : (px <= 0.5 ? px + 1.7 : px - 1.7);
  petX = lerp(petX, clamp(want, -2.6, 2.6), Math.min(1, dt * 4));
  worldPos(pieces[cur], s - (state === 'menu' ? -0.4 : 1.2), petX, tmpV2);
  const fly = S.pet === 'dove';
  pet.position.set(tmpV2.x, (eagleT > 0 ? py : py * 0.7) + (fly ? 2.1 + Math.sin(T * 3) * 0.15 : 0), tmpV2.z);
  pet.rotation.y = state === 'menu' ? (creatorOpen ? creatorSpin : 0) : visH;
  const run = state === 'play' ? 1 : 0.12, ph = T * (state === 'play' ? 15 : 3);
  pet.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.75 * run; });
  pet.userData.body.position.y = Math.abs(Math.sin(ph)) * 0.06 * run;
  if (pet.userData.wings) pet.userData.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.3 + Math.sin(T * 14) * 0.6); });
}
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);
const aura = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
aura.position.y = 0.95; aura.visible = false; playerRoot.add(aura);
const auraGlow = glowSprite(0xff9a3a, 3.4, 0.6); auraGlow.position.y = 0; aura.add(auraGlow);
const magRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffd25a, toneMapped: false }));
magRing.position.y = 0.9; magRing.visible = false; playerRoot.add(magRing);
const wings = new THREE.Group(); wings.position.set(0, 1.35, 0.2); wings.visible = false; playerRoot.add(wings);
const wingL = new THREE.Group(), wingR = new THREE.Group();
for (const [w, sd] of [[wingL, -1], [wingR, 1]]) { const m = new THREE.Mesh(GEO.wing, MAT.wing); m.position.x = sd * 0.75; if (sd > 0) m.rotation.y = Math.PI; w.add(m); wings.add(w); }

const chaser = new THREE.Group(); scene.add(chaser);
const horseLegs = [], wheels = [];
(function buildChaser() {
  for (const hx of [-0.45, 0.45]) {
    const h = new THREE.Group();
    const hb = new THREE.Mesh(roundedBox(0.5, 0.6, 1.35, 0.18, 2), MAT.horse); hb.position.y = 1.1; hb.castShadow = true; h.add(hb);
    const nk = new THREE.Mesh(roundedBox(0.26, 0.7, 0.32, 0.1, 2), MAT.horse); nk.position.set(0, 1.5, -0.62); nk.rotation.x = 0.5; h.add(nk);
    const hd = new THREE.Mesh(roundedBox(0.24, 0.28, 0.58, 0.09, 2), MAT.horse); hd.position.set(0, 1.8, -0.9); h.add(hd);
    const mane = new THREE.Mesh(roundedBox(0.08, 0.5, 0.25, 0.03, 1), MAT.wood); mane.position.set(0, 1.62, -0.5); mane.rotation.x = 0.5; h.add(mane);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8), MAT.red); plume.position.set(0, 2.1, -0.76); h.add(plume);
    [[-0.17, -0.5], [0.17, -0.5], [-0.17, 0.5], [0.17, 0.5]].forEach(([lx, lz], i) => {
      const lg = new THREE.Group(), leg = new THREE.Mesh(roundedBox(0.12, 0.85, 0.13, 0.05, 1), MAT.horse); leg.position.y = -0.42; lg.add(leg);
      lg.position.set(lx, 0.88, lz); lg.userData.ph = i % 2 ? 0 : Math.PI; h.add(lg); horseLegs.push(lg);
    });
    h.position.set(hx, 0, -1.7); chaser.add(h);
  }
  const cart = new THREE.Mesh(GEO.cart, MAT.gold); cart.position.set(0, 0.85, 0.3); cart.castShadow = true; chaser.add(cart);
  const rail = new THREE.Mesh(roundedBox(1.45, 0.4, 0.12, 0.05, 1), MAT.blue); rail.position.set(0, 1.3, -0.12); chaser.add(rail);
  for (const wx of [-0.82, 0.82]) {
    const w = new THREE.Mesh(GEO.wheel, MAT.wood); w.rotation.y = Math.PI / 2; w.position.set(wx, 0.5, 0.35); chaser.add(w); wheels.push(w);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(GEO.spoke, MAT.wood); s.rotation.z = i * 1.05; w.add(s); }
  }
  const soldier = makeHuman({ body: 'm', skin: '#a86b3c', outfit: 'robe', robeCol: '#f0ece0', hairStyle: 'headcloth', clothCol: '#2f5fb3', staff: true, beard: false, pattern: 'plain', glasses: false, bag: false, watch: false, earrings: false });
  soldier.rotation.y = Math.PI / 2; soldier.position.set(0, 0.55, 0.45); soldier.scale.setScalar(0.95); chaser.add(soldier);
  soldier.userData.cheer = true; chaser.userData.soldier = soldier;
})();

/* =========================================================
   AUDIO (synth SFX + Kingdom Streetz music engine)
   ========================================================= */
let actx = null, master = null, music = null, waterSrc = null, waterGain = null, noiseBuf = null, rumbleGain = null, ambLP = null;
const AMB = { sea: [380, 0.05], wild: [900, 0.03], jordan: [460, 0.04], jericho: [260, 0.018], bethlehem: [300, 0.012] };
function ambOn() { if (!waterGain) return; const [f, g] = AMB[curTheme] || AMB.sea; ambLP.frequency.setTargetAtTime(f, actx.currentTime, 0.5); waterGain.gain.setTargetAtTime(g, actx.currentTime, 0.4); }
const vib = ms => { if (S.set.vibe && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not supported */ } };
function initAudio() {
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      master = actx.createGain(); master.gain.value = S.set.vol; master.connect(actx.destination);
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      music = new Music(actx, master, noiseBuf); music.setChristmas(XMAS); music.setVolume(S.set.music);
      waterSrc = actx.createBufferSource(); waterSrc.buffer = noiseBuf; waterSrc.loop = true;
      const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; ambLP = lp;
      waterGain = actx.createGain(); waterGain.gain.value = 0; waterSrc.connect(lp); lp.connect(waterGain); waterGain.connect(master); waterSrc.start();
      const rs = actx.createBufferSource(); rs.buffer = noiseBuf; rs.loop = true; const rl = actx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 140;
      rumbleGain = actx.createGain(); rumbleGain.gain.value = 0; rs.connect(rl); rl.connect(rumbleGain); rumbleGain.connect(master); rs.start();
    } catch (e) { actx = null; }
  }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}
function tone(f, d, type = 'sine', v = 0.12, f2, delay = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0005, t0 + d);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + d + 0.02);
}
function noise(d, freq, v, type = 'bandpass') {
  if (!actx) return;
  const s = actx.createBufferSource(); s.buffer = noiseBuf; const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = actx.createGain(), t = actx.currentTime; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
let combo = 0;
const SFX = {
  manna: () => tone(1046 + (combo % 6) * 70, 0.12, 'sine', 0.06),
  jump: () => tone(320, 0.22, 'triangle', 0.09, 640),
  slide: () => noise(0.3, 900, 0.12),
  swish: () => noise(0.12, 2200, 0.06),
  turn: () => { noise(0.2, 1600, 0.08); tone(520, 0.1, 'triangle', 0.05, 780); },
  hit: () => { tone(140, 0.45, 'square', 0.12, 45); noise(0.5, 200, 0.4, 'lowpass'); },
  splash: () => noise(0.5, 700, 0.3),
  stumble: () => tone(220, 0.3, 'square', 0.07, 90),
  power: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.08, null, i * 0.07)),
  smash: () => { noise(0.4, 400, 0.3, 'lowpass'); tone(300, 0.3, 'sawtooth', 0.06, 60); },
  verse: () => [392, 523, 659].forEach((f, i) => tone(f, 0.35, 'sine', 0.06, null, i * 0.12)),
  ach: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, 'sine', 0.08, null, i * 0.09)),
  scroll: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'sine', 0.07, null, i * 0.1)),
  click: () => tone(880, 0.05, 'sine', 0.04),
  step: () => noise(0.05, 1100 + Math.random() * 500, 0.035),
  slash: () => { noise(0.18, 5200, 0.12, 'highpass'); tone(1400, 0.12, 'sine', 0.05, 2200); },
  tempt: () => { tone(300, 0.35, 'sawtooth', 0.07, 120); tone(311, 0.35, 'sawtooth', 0.05, 125); },
  hoof: () => noise(0.05, 520 + Math.random() * 120, 0.09),
  horn: () => { tone(294 + 24 * (R ? R.tok : 0), 0.5, 'sawtooth', 0.05, 440 + 30 * (R ? R.tok : 0)); },
  shofar: () => { tone(233, 1.1, 'sawtooth', 0.07, 350); tone(466, 1.1, 'square', 0.025, 700); noise(1.0, 700, 0.05); },
  praise: () => { [392, 494, 587, 784, 988].forEach((f, i) => tone(f, 0.5, 'triangle', 0.08, null, i * 0.08)); noise(0.8, 3000, 0.05, 'highpass'); },
};
function quietRumble() { if (rumbleGain) rumbleGain.gain.setTargetAtTime(0, actx.currentTime, 0.2); }
function sfx(n) { if (actx && S.set.vol > 0) SFX[n](); }
/* hymns played by real sampled instruments (music/*.mp3); the synth band steps in if a file can't load */
const hymn = { buf: null, id: null, src: null, g: null, tok: 0, duck: 1 };
const hymnVol = () => S.set.music * 1.5 * hymn.duck;
function hymnStop() { hymn.tok++; if (hymn.src) { const g = hymn.g, o = hymn.src; g.gain.setTargetAtTime(0, actx.currentTime, 0.25); setTimeout(() => { try { o.stop(); } catch (e) { /* ended */ } }, 1400); hymn.src = null; } }
async function hymnPlay(th) {
  if (!actx) return; hymnStop(); const t = hymn.tok;
  try {
    if (hymn.id !== th) { const r = await fetch(`./music/${th}.mp3`); if (!r.ok) throw 0; const b = await actx.decodeAudioData(await r.arrayBuffer()); if (t !== hymn.tok) return; hymn.buf = b; hymn.id = th; }
    if (t !== hymn.tok) return;
    music.setMode('off'); const o = actx.createBufferSource(), g = actx.createGain(); o.buffer = hymn.buf; o.loop = true;
    g.gain.value = 0; g.gain.setTargetAtTime(hymnVol(), actx.currentTime, 0.3); o.connect(g); g.connect(master); o.start(); hymn.src = o; hymn.g = g;
  } catch (e) { if (t === hymn.tok) { music.setMode('fm'); synthSong(th); } }
}
function stopMusic() { hymnStop(); if (music) music.setMode('off'); }
function duckMusic(on) { hymn.duck = on ? 0.3 : 1; if (hymn.src) hymn.g.gain.setTargetAtTime(hymnVol(), actx.currentTime, 0.2); if (music) music.setVolume(S.set.music * hymn.duck); }
function playSong(th) { if (music && S.set.style === 'fm' && state !== 'menu') hymnPlay(th); }
function synthSong(th) {
  if (!music || music.mode !== 'fm') return;
  const i = music.songs.findIndex(x => x.name === SONG_FOR[th]); if (i < 0) return;
  music.song = i; music.ni = 0; music.noteLeft = 0; music.step = 0;
}
function setMusic(mode) {
  if (!music) return;
  if (mode === 'run' && S.set.style === 'fm') { music.setMode('off'); return; } // playSong() starts the hymn
  hymnStop(); music.setMode(S.set.style === 'off' ? 'off' : mode === 'run' ? S.set.style : 'ambient');
}

/* =========================================================
   GAME STATE
   ========================================================= */
const G = 34, JUMP_V = 11.5;
const DIFFS = {
  kids: { n: '🧸 Little ones', base: 9, max: 17, ramp: 0.08, lives: 3, turn: 10, dens: 0.6, score: 0.5, auto: true },
  easy: { n: 'Easy', base: 11, max: 24, ramp: 0.14, lives: 2, turn: 6, dens: 0.75, score: 0.75 },
  normal: { n: 'Normal', base: 14, max: 33, ramp: 0.22, lives: 1, turn: 0, dens: 1, score: 1 },
  hard: { n: 'Hard', base: 16, max: 38, ramp: 0.3, lives: 1, turn: -2, dens: 1.2, score: 1.5 },
};
const D = () => DIFFS[S.set.diff] || DIFFS.normal;
let BASE_SPEED = 14, MAX_SPEED = 33;
const HEADSTART_COST = 100;
let state = 'menu', speed = BASE_SPEED, gameT = 0;
let s = 0, px = 0, py = 0, vy = 0, lane = 1, prevLane = 1, sliding = false, slideT = 0, turnQueued = null;
let stumbleT = 0, slowT = 0, shieldT = 0, magnetT = 0, eagleT = 0, shake = 0, overT = 0;
let chaseD = 20, chaseTarget = 20, camH = 0, visH = 0, introT = 0, nextVerse = 500, verseI = 1, crashed = false, hintCool = 0;
let deathA = 0, tut = null, timeScale = 1, tsTarget = 1;
const TUT = [
  { at: 55, need: 'jump', a: '⬆', w: 'Swipe UP to leap over sin!' },
  { at: 90, need: 'slide', a: '⬇', w: 'Swipe DOWN to duck under it!' },
  { at: 125, need: 'right', a: '➡', w: 'Swipe RIGHT to go round it!' },
  { at: 0, need: 'turn', a: '', w: '' },
];
let showerT = 0, showerSpawn = 0, nextShower = 900, stepT = 0, hoofT = 0, lastStumbleAt = 0, stormT = 0, stormK = 0, nextStorm = 1e9;
const fx = new FX(scene);
const pw = (base) => base * (has('patience') ? 1.5 : 1);
let swordT = 0, beltT = 0, breastT = 0, shoesT = 0, graceT = 0, fullT = 0, stumbleN = 0, jumpBuf = 0, cdT = 0, headT = 0;

function newRun() {
  BASE_SPEED = D().base; MAX_SPEED = D().max;
  tut = !story && !S.tutDone && (S.stats.runs === 0 || S.tutAgain) ? { step: 0 } : null; timeScale = tsTarget = 1;
  startWorld = Math.max(0, WORLDS.indexOf(S.worlds.includes(S.world) ? S.world : 'sea'));
  genSpeed = BASE_SPEED; nextPowerAt = rand(120, 190); rodFirst = !story || ['sea', 'jordan'].includes(story.world); lastPower = ''; clearX(); nextGiftAt = 60; nextTokAt = 0; tokN = 0; wonT = 0; wonShown = false;
  plain.visible = false;
  scrollAt = S.scrolls.length < SCROLLS.length ? rand(500, 1600) : 99999;
  starAt = XMAS ? rand(300, 1200) : 99999;
  R = { dist: 0, manna: 0, turns: 0, powers: 0, jumps: 0, slides: 0, stumbles: 0, blocked: 0, eagle: 0, score: 0, revived: false, newAch: [], scroll: null, spirit: 0, praise: 0, clean: 0, snakes: 0, mDone: [], spiritTold: false,
    tok: 0, falls: 0, saves: 0, donkey: 0, verses: [], unlocked: [], magi: [],
    armor: [], armorN: 0, helmet: false, full: false, cut: 0, sins: 0, tempted: 0, exposed: 0, temptTold: false, gift: null, streak: 0, bestStreak: 0, bonus: 0, headstart: false };
  resetTrack();
  swordT = beltT = breastT = shoesT = graceT = fullT = 0; stumbleN = 0; jumpBuf = 0; cdT = 0;
  curTheme = pieces[0].theme; worldEnter = 0; setMotes(curTheme); stormT = 0; nextStorm = curTheme === 'wild' ? rand(350, 700) : 1e9;
  showerT = 0; nextShower = rand(650, 1000); lastStumbleAt = 0;
  speed = BASE_SPEED; gameT = 0; s = 0; px = 0; py = 0; vy = 0; lane = prevLane = 1; sliding = false; slideT = 0; turnQueued = null;
  stumbleT = slowT = magnetT = eagleT = 0; shieldT = has('love') ? 6 : 0; shake = 0; overT = 0; crashed = false;
  chaseD = chaseTarget = 20; camH = visH = 0; nextVerse = 1000; verseI = 1; combo = 0; hintCool = 0;
  const b = hero.userData.body; b.rotation.set(0, 0, 0); b.position.set(0, 0, 0);
}
const score = () => Math.floor((R.dist + R.manna * 10 * (has('joy') ? 2 : 1) + R.bonus) * (has('goodness') ? 1.25 : 1) * mult() * D().score);
const streakMult = () => Math.min(3, 1 + Math.floor(R.streak / 10) * 0.5);
function overcome() { // every sin you leap, duck, dodge or cut builds your faith streak
  R.sins++; R.streak++; R.bestStreak = Math.max(R.bestStreak, R.streak); R.bonus += 25 * streakMult();
  if (R.streak % 10 === 0 && R.streak <= 40) { sfx('ach'); toast(`🔥 Faith streak ${R.streak}! Points ×${streakMult()}`, 'ach', 2200); }
  checkMissions();
}
function breakStreak() { if (R.streak >= 10) toast(`Streak lost at ${R.streak}. Get back up!`, '', 1800); R.streak = 0; }

function startRun() {
  initAudio(); closeModal(); closeCreator();
  if (state !== 'menu') newRun();
  state = 'play'; introT = 1;
  $('toasts').innerHTML = '';
  $('menu').classList.add('hide'); $('hud').classList.remove('hide'); $('praiseBtn').classList.remove('hide'); document.body.classList.remove('inmenu');
  $('pad').classList.toggle('hide', !S.set.pad); document.body.classList.toggle('padon', !!S.set.pad);
  setMusic('run'); ambOn(); playSong(curTheme);
  $('goal').classList.toggle('hide', !story); $('vignette').style.opacity = 0;
  if (story) toast(`${story.goal.e} ${story.goal.t}`, 'ach', 2200, true);
  else showBanner(curTheme === 'sea' ? MILESTONES[0] : WORLD_INFO[curTheme].v, 3, curTheme === 'sea' ? '' : `${WORLD_INFO[curTheme].e} ${WORLD_INFO[curTheme].n}`);
  if (shieldT > 0) toast('❤️ Love: you start with the Shield of Faith');
  if (tut) setTimeout(() => toast('👋 Your first run! Watch for the arrows and do what they say.', 'ach', 3500, true), 800);
  if (S.headstart && !tut && !story) {
    if (S.bank >= HEADSTART_COST) { S.bank -= HEADSTART_COST; save(); R.headstart = true; headT = 7; eagleT = pw(7); R.eagle++; toast(`🦅 Head start! −${HEADSTART_COST} manna`, 'ach', 2000, true); }
    else toast(`Not enough manna for a head start (needs 🍞 ${HEADSTART_COST})`, '', 2200, true);
  }
}
function pauseRun() { if (state !== 'play' && state !== 'countdown') return; state = 'paused'; quietRumble(); if (waterGain) waterGain.gain.setTargetAtTime(0, actx.currentTime, 0.1); pauseMenu(); }
function resumeRun() { if (state !== 'paused') return; closeModal(); initAudio(); state = 'countdown'; cdT = performance.now() + 3000; ambOn(); }
function toMenu() {
  state = 'menu'; story = null; closeModal(); newRun();
  $('hud').classList.add('hide'); $('praiseBtn').classList.add('hide'); $('pad').classList.add('hide'); $('powers').innerHTML = ''; $('vignette').style.opacity = 0; $('hint').classList.add('hide'); quietRumble();
  $('menu').classList.remove('hide'); document.body.classList.add('inmenu'); setMusic('menu'); if (waterGain) waterGain.gain.setTargetAtTime(0.02, actx.currentTime, 0.3);
  renderMenu();
}

/* ---------- moves ---------- */
const turnWindow = () => (has('self') ? 15 : 10) + D().turn;
function swipe(dir) {
  if (state !== 'play' || introT > 0.6) return;
  const p = pieces[cur], d = dir < 0 ? 'L' : 'R';
  if (p.turn === d && s >= p.L - turnWindow() && s <= p.L + TW && !turnQueued) { turnQueued = d; sfx('turn'); if (s >= p.L + HW) doTurn(); return; }
  const nl = clamp(lane + dir, 0, 2); if (nl !== lane) { prevLane = lane; lane = nl; sfx('swish'); }
}
function jump() { if (state !== 'play' || eagleT > 0) return; if (py <= 0.001) { vy = JUMP_V; py = 0.001; sliding = false; slideT = 0; sfx('jump'); } else jumpBuf = 0.18; }
function slide() {
  if (state !== 'play' || eagleT > 0) return;
  if (py > 0.001) vy = Math.min(vy, -18);
  if (!sliding) sfx('slide');
  sliding = true; slideT = 0.75;
}
function praise() {
  if (state !== 'play' || !R || R.spirit < 1 || eagleT > 0) return;
  R.spirit = 0; R.praise++; S.stats.praise++; eagleT = pw(5); R.eagle++; sliding = false; stumbleT = 0; chaseTarget = 20;
  sfx('praise'); vib(40); fx.confetti(playerRoot.position.x, playerRoot.position.z);
  if (curTheme === 'jericho') { // the shout that brought the walls down (Joshua 6:20)
    sfx('shofar'); shake = 0.6; vib([80, 40, 120]);
    for (const it of pieces[cur].items) if (it.kind === 'obs' && !it.dead && it.s > s && it.s < s + 80) {
      it.dead = true; it.obj.visible = false; worldPos(pieces[cur], it.s, it.x, tmpV2); fx.sparkle(tmpV2.x, 1.2, tmpV2.z, '#ffd27a', 12); fx.dust(tmpV2.x, tmpV2.z); overcome();
    }
    showBanner(['The people shouted with a great shout, that the wall fell down flat.', 'Joshua 6:20'], 3.5, '🎺 Shout! The walls fall!');
  } else if (curTheme === 'wild') {
    showerT = 3.5; showBanner(['Behold, I will rain bread from heaven for you.', 'Exodus 16:4'], 3, '🙌 Praise! Bread from heaven!');
  } else showBanner(['I will sing unto the LORD, for he hath triumphed gloriously.', 'Exodus 15:1'], 3, '🙌 Praise!');
  const left = GIFTS.map((_, i) => i).filter(i => !S.gifts.includes(i));
  if (left.length) { const id = pick(left); S.gifts.push(id); R.gift = id; save(); setTimeout(() => toast(`🎁 Gift of the Spirit: ${GIFTS[id].t}`, 'ach', 3500), 900); }
  checkMissions(); checkAch();
}
function doTurn() {
  const p = pieces[cur], left = p.turn === 'L', off = s - (p.L + HW);
  s = -HW + (left ? -px : px); px = left ? off : -off;
  lane = prevLane = 1; turnQueued = null; cur++;
  R.turns++; S.stats.turns++;
  const nt = pieces[cur].theme;
  if (nt !== curTheme) {
    const was = curTheme;
    curTheme = nt; worldEnter = R.dist; setMotes(nt); ambOn(); playSong(nt); sfx(nt === 'jericho' ? 'shofar' : 'scroll');
    if (was === 'sea') { // Exodus 14:28
      sfx('splash'); shake = 0.5; vib([60, 40, 60]); chaseD = 45; chaseTarget = 20;
      const back = playerRoot.position, [bx, bz] = dirOf(camH);
      for (let k = 0; k < 4; k++) fx.sparkle(back.x - bx * (6 + k * 4), 1 + k, back.z - bz * (6 + k * 4), '#9fe6ff', 20);
      showBanner(['And the waters returned, and covered the chariots, and the horsemen; there remained not so much as one of them.', 'Exodus 14:28'], 3.8, '🌊 The sea returns!');
      setTimeout(() => { if (state === 'play') showBanner(WORLD_INFO[nt].v, 4, `${WORLD_INFO[nt].e} ${WORLD_INFO[nt].n}`); }, 3900);
    } else showBanner(WORLD_INFO[nt].v, 4.5, `${WORLD_INFO[nt].e} ${WORLD_INFO[nt].n}`);
    if (!S.worlds.includes(nt)) { S.worlds.push(nt); R.unlocked.push(nt); save(); checkAch(); }
    if (nt === 'wild') { nextShower = Math.min(nextShower, R.dist + 120); nextStorm = R.dist + rand(350, 700); } else { nextStorm = 1e9; stormT = 0; }
  }
  while (cur > 1) { disposePiece(pieces.shift()); cur--; }
  genSpeed = speed; ensurePieces();
}
function worldPos(p, ss, x, out) { const [dx, dz] = dirOf(p.h), [rx, rz] = rightOf(p.h); out.set(p.ox + dx * ss + rx * x, 0, p.oz + dz * ss + rz * x); return out; }

/* ---------- hits ---------- */
let cutToastT = 0;
function onHit(it) {
  it.hit = true;
  const w = worldPos(pieces[cur], it.s, it.x, new THREE.Vector3());
  if (X.fire > 0) { smashItem(it, '#ff9a30'); sfx('smash'); shake = 0.18; vib(20); checkMissions(); checkAch(); return; }
  if (swordT > 0 || fullT > 0) { // the Sword of the Spirit cuts sin down
    it.obj.visible = false; it.dead = true; R.cut++; overcome(); S.stats.cut++; sfx('slash'); shake = 0.15; vib(20);
    fx.sparkle(w.x, 1.2, w.z, '#bfe0ff', 22);
    if (T - cutToastT > 1.2) { cutToastT = T; toast(`⚔️ It is written! ${it.obj.userData.word || 'Sin'} cut down`); }
    checkMissions(); checkAch(); return;
  }
  if (shieldT > 0) {
    shieldT = 0; it.obj.visible = false; it.dead = true; R.blocked++; sfx('smash'); shake = 0.25;
    fx.sparkle(w.x, 1, w.z, '#8cc8ff', 24);
    toast('🛡️ The Shield of Faith blocked it!'); checkAch(); return;
  }
  const side = Math.abs(px - it.x) > 0.35;
  if (it.type === 'rock' || it.type === 'pool' || it.type === 'snake' || it.type === 'wheel' || side) {
    if (!stumble(it.type === 'pool' ? 'splash' : 'stumble')) return;
    if (side) { const l = lane; lane = prevLane; prevLane = l; }
    if (it.type === 'rock') { it.obj.rotation.x = -0.6; it.obj.position.y = -0.2; }
    if (it.type === 'wheel') { it.dead = true; it.obj.visible = false; }
  } else die();
}
function stumble(snd, msg = '', quiet = false) { // returns false if this ended the run
  if (breastT > 0 || fullT > 0) { slowT = 0.25; shake = 0.15; sfx('smash'); toast('🦺 Righteousness guarded your heart'); return true; }
  breakStreak();
  if (stumbleT > 0) { if (++stumbleN >= D().lives) { die(); return state === 'play'; } }
  else stumbleN = 0;
  stumbleT = has('peace') ? 3 : 6; slowT = 0.7; chaseTarget = 3.4; shake = 0.35; R.stumbles++; lastStumbleAt = R.dist; vib(80);
  sfx(snd); if (msg) toast(msg); return true;
}
function touchTempt(it) {
  it.dead = true; it.obj.visible = false;
  const w = worldPos(pieces[cur], it.s, it.x, new THREE.Vector3());
  if (beltT > 0 || fullT > 0) { R.manna += 5; R.exposed++; sfx('manna'); fx.sparkle(w.x, 1, w.z, '#ffe39a', 14); toast('🥋 The Belt of Truth exposed it: +5 manna'); return; }
  if (shieldT > 0) { shieldT = 0; R.blocked++; sfx('smash'); fx.sparkle(w.x, 1, w.z, '#8cc8ff', 18); toast('🛡️ Your Shield of Faith quenched it!'); checkAch(); return; }
  R.tempted++; breakStreak(); const lost = Math.min(D().auto ? 5 : 15, R.manna); R.manna -= lost; R.spirit = Math.max(0, R.spirit - 0.5);
  fx.sparkle(w.x, 1, w.z, '#b05cff', 16); vib(60);
  if (!R.temptTold) { R.temptTold = true; showBanner(['Resist the devil, and he will flee from you.', 'James 4:7'], 3.5, '⚠️ Temptation!'); }
  stumble('tempt', '', true); toast(`⚠️ Temptation! −${lost} manna`, '', 1800, true);
}
function die() {
  if (state !== 'play') return;
  if (R.helmet) { R.helmet = false; sfx('praise'); vib(60); revive('helmet'); return; }
  R.falls++;
  state = 'dying'; overT = 0; deathA = 0; chaseTarget = 0.6; shake = 0.6; sfx('hit'); vib([120, 60, 200]);
  $('vignette').style.opacity = 0.9; $('hint').classList.add('hide');
  if (waterGain) waterGain.gain.setTargetAtTime(0, actx.currentTime, 0.2);
  stopMusic();
}
function revive(kind = 'faith') {
  closeModal(); if (kind === 'faith') R.revived = true; if (kind !== 'helmet') S.stats.revives++;
  const p = pieces[cur];
  for (const it of p.items) if (it.kind === 'obs' && it.s > s - 2 && it.s < s + 30) { it.dead = true; it.obj.visible = false; }
  if (crashed) { turnQueued = p.turn; doTurn(); crashed = false; }
  state = 'play'; shieldT = 3; stumbleT = 0; chaseTarget = 20; introT = 0;
  const b = hero.userData.body; b.rotation.set(0, 0, 0); b.position.set(0, 0, 0);
  $('vignette').style.opacity = 0; setMusic('run'); ambOn(); playSong(curTheme);
  if (kind === 'helmet') showBanner(['For by grace are ye saved through faith; and that not of yourselves: it is the gift of God.', 'Ephesians 2:8'], 3.5, '⛑️ The Helmet of Salvation saved you!');
  else showBanner(OVER_VERSES[0], 3, 'Rise again!');
  checkAch();
}
function finishRun() {
  R.score = score();
  R.donkey = S.pet === 'donkey' ? Math.floor(R.manna * 0.25) : 0;
  S.stats.runs++; S.stats.manna += R.manna; S.stats.dist += R.dist; S.bank += R.manna + R.donkey;
  let newBest = false;
  if (R.score > S.best) { S.best = R.score; newBest = true; }
  S.bestDist = Math.max(S.bestDist, Math.floor(R.dist));
  S.top.push({ sc: R.score, d: Math.floor(R.dist), m: R.manna, t: todayStr() }); S.top.sort((a, b) => b.sc - a.sc); S.top = S.top.slice(0, 5);
  const ch = challenge(); let chDone = false;
  if (S.daily.done !== todayStr() && R[ch.k] >= ch.g) { S.daily.done = todayStr(); S.bank += DAILY_REWARD; chDone = true; }
  let lvlUp = false;
  if (S.mdone.length >= 3) { S.mlevel++; S.mdone = []; lvlUp = true; }
  checkAch(); save();
  gameOver(newBest, chDone, lvlUp); postScore();
}

/* =========================================================
   UPDATE
   ========================================================= */
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let T = 0, last = performance.now(), fpsAcc = 0, fpsN = 0, fpsT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state !== 'paused') update(dt);
  if (music) music.update();
  if (Q.bloom && composer) composer.render(); else renderer.render(scene, camera);
  // adaptive quality on "auto"
  fpsAcc += dt; fpsN++; fpsT += dt;
  if (fpsT > 4) { const fps = fpsN / fpsAcc; fpsAcc = fpsN = fpsT = 0; if (S.set.quality === 'auto' && state === 'play' && fps < 38 && autoTier !== 'low') { autoTier = autoTier === 'high' ? 'medium' : 'low'; applyQuality(); } }
}
function update(dt) {
  T += dt;
  let eff = 0;
  if (state === 'countdown') {
    const left = (cdT - performance.now()) / 1000, n = Math.ceil(left);
    if ($('hintA').textContent !== String(n) && left > 0) { sfx('click'); $('hintA').textContent = String(n); }
    $('hintW').textContent = 'Get ready…'; $('hint').classList.remove('hide'); hintT = 0.2;
    if (left <= 0) { state = 'play'; $('hint').classList.add('hide'); sfx('turn'); }
  }
  timeScale = lerp(timeScale, tsTarget, Math.min(1, dt * 8));
  if (state === 'play') eff = updatePlay(dt * timeScale);
  else if (state === 'won') updateWon(dt);
  else if (state === 'dying') { overT += dt; if (overT > 1.6) { state = 'over'; offerRevive(); } }

  const p = pieces[cur];
  if (state !== 'menu') {
    camH = angLerp(camH, p.h, Math.min(1, dt * 6)); visH = angLerp(visH, p.h, Math.min(1, dt * 12));
  }
  // hero placement
  worldPos(p, s, px, tmpV);
  playerRoot.position.set(tmpV.x, py, tmpV.z);
  playerRoot.rotation.y = state === 'menu' ? (creatorOpen ? creatorSpin : 0) : visH - (px - LANES[lane]) * 0.12;
  blob.position.set(tmpV.x, 0.03, tmpV.z); blob.scale.setScalar(Math.max(0.35, 1 - py * 0.2));
  updatePet(dt);
  // hero animation
  const u = hero.userData;
  u.inAir = py > 0.05 && eagleT <= 0; u.vy = vy;
  u.wave = state === 'menu' && Math.sin(T * 0.5) > 0.85; u.cheer = state === 'won';
  if (state === 'dying' || state === 'over') {
    animateHuman(hero, 0, dt);
    u.body.rotation.z = lerp(u.body.rotation.z, -1.45, Math.min(1, dt * 6)); u.body.position.y = lerp(u.body.position.y, 0.12, Math.min(1, dt * 6));
  } else {
    animateHuman(hero, state === 'menu' || state === 'won' ? 0 : Math.min(9, 5.8 + eff * 0.12), dt);
    const sl = sliding && py <= 0.01 && state === 'play';
    u.body.rotation.z = lerp(u.body.rotation.z, sl ? 1.2 : 0, Math.min(1, dt * 18));
    u.body.position.y = lerp(u.body.position.y, sl ? 0.18 : 0, Math.min(1, dt * 18));
    if (sl) { const B = u.bones; B.thighL.rotation.z = 0.35; B.thighR.rotation.z = 0.15; B.shinL.rotation.z = -0.25; B.shinR.rotation.z = -0.6; B.upperArmL.rotation.z = -0.5; B.upperArmR.rotation.z = -0.5; B.foreArmL.rotation.z = 0.4; B.foreArmR.rotation.z = 0.4; }
    if (eagleT > 0) { const B = u.bones; B.upperArmL.rotation.set(1.3, 0, 0.2); B.upperArmR.rotation.set(-1.3, 0, 0.2); B.thighL.rotation.z = 0.1; B.thighR.rotation.z = -0.1; B.shinL.rotation.z = -0.3; B.shinR.rotation.z = -0.3; }
  }
  aura.visible = shieldT > 0 || fullT > 0 || breastT > 0;
  if (aura.visible) {
    aura.material.color.set(fullT > 0 ? 0xffc840 : shieldT > 0 ? 0x6ab0ff : 0xdfe8ff); auraGlow.material.color.copy(aura.material.color);
    const tl = Math.max(shieldT, fullT, breastT); aura.scale.setScalar(1 + Math.sin(T * 8) * 0.04); aura.material.opacity = tl < 2 ? 0.1 + 0.1 * Math.sin(T * 20) : 0.2;
  }
  if (heroSword) heroSword.visible = (swordT > 0 || fullT > 0) && X.rod <= 0;
  drawX(dt);
  magRing.visible = magnetT > 0 || eagleT > 0;
  if (magRing.visible) { magRing.rotation.x = Math.PI / 2 + Math.sin(T * 3) * 0.3; magRing.rotation.z += dt * 3; }
  wings.visible = eagleT > 0;
  if (wings.visible) { const f = Math.sin(T * 9) * 0.5; wingL.rotation.z = -0.2 - f; wingR.rotation.z = 0.2 + f; }
  fireLight.intensity = X.fire > 0 ? 8 : X.lamp > 0 ? 9 : shieldT > 0 ? 6 : 0; fireLight.position.set(tmpV.x, py + 1.5, tmpV.z);

  // chaser
  chaseD = lerp(chaseD, chaseTarget, Math.min(1, dt * (state === 'dying' ? 2.6 : 1.4)));
  const [cdx, cdz] = dirOf(camH);
  chaser.position.set(tmpV.x - cdx * chaseD, 0, tmpV.z - cdz * chaseD); chaser.rotation.y = camH;
  chaser.visible = chaseD < 14;
  if (chaser.visible) {
    const sp2 = 14;
    wheels.forEach(w => w.rotation.x -= dt * sp2 * 0.8);
    horseLegs.forEach(l => l.rotation.x = Math.sin(T * sp2 + l.userData.ph) * 0.8);
    animateHuman(chaser.userData.soldier, 0, dt);
  }
  // living walls
  for (const pc of pieces) {
    for (const f of pc.fish) { f.position.z += f.userData.sp * dt; if (f.position.z > f.userData.z1) f.position.z = f.userData.z0; else if (f.position.z < f.userData.z0) f.position.z = f.userData.z1; f.position.y = f.userData.y0 + Math.sin(T * 1.5 + f.userData.ph) * 0.3; }
    for (const w of pc.weeds) w.rotation.z = Math.sin(T * 1.3 + w.position.z) * 0.12;
    for (const a of pc.angels) a.position.y = a.userData.y0 + Math.sin(T * 0.8 + a.userData.ph) * 0.6;
    for (const f of pc.flames) f.scale.set(1.1 + Math.sin(T * 13 + f.userData.ph) * 0.15, 1.3 + Math.sin(T * 17 + f.userData.ph) * 0.2, 1);
    if (pc.moses) pc.moses.userData.cheer = true;
    if (pc.moses) animateHuman(pc.moses, 0, dt);
    for (const it of pc.items) {
      if (it.dead) continue;
      if (it.part) { it.x = lerp(it.x, it.part * 3.75, Math.min(1, dt * 7)); it.obj.position.x = it.x; it.obj.scale.setScalar(lerp(it.obj.scale.x, 0.72, Math.min(1, dt * 7))); if (it.obj.userData.label) it.obj.userData.label.visible = false; continue; }
      if (it.kind === 'manna') { it.obj.rotation.y += dt * 3; if (it.fall) { it.obj.position.y = Math.max(it.baseY, it.obj.position.y - dt * 7); } }
      else if (it.type === 'snake') {
        const ph = T * 1.5 + it.ph; it.x = Math.sin(ph) * 2.1; it.obj.position.x = it.x;
        it.obj.userData.body.rotation.y = Math.cos(ph) > 0 ? -Math.PI / 2 : Math.PI / 2;
        it.obj.userData.segs.forEach((sg, i) => { sg.position.x = Math.sin(T * 9 + i * 0.8) * 0.1; });
      } else if (it.kind === 'power' && it.obj.userData.dove) it.obj.userData.dove.children.forEach((c, i) => { if (i > 2) c.rotation.z = (i === 3 ? 1 : -1) * (0.35 + Math.sin(T * 10) * 0.5); });
      else if (it.kind === 'tempt') it.obj.rotation.y += dt * 0.8;
      if (it.kind === 'power' || it.kind === 'scroll' || it.kind === 'star' || it.kind === 'gift' || it.kind === 'token') { it.obj.rotation.y += dt * 2; it.obj.position.y = Math.sin(T * 3) * 0.15; }
    }
  }
  WATER.uTime.value += dt; causticTex.offset.x += dt * 0.03; causticTex.offset.y += dt * 0.02;
  { const a = moteGeo.attributes.position.array, adv = (state === 'play' ? eff : state === 'menu' ? 0.6 : 0) * dt;
    const gust = dt * 10 * stormK;
    for (let i = 0; i < MOTES; i++) { a[i * 3] += gust * (0.6 + (i % 5) * 0.15); if (a[i * 3] > 3.4) a[i * 3] -= 6.8; a[i * 3 + 1] += dt * 0.25; a[i * 3 + 2] += adv; if (a[i * 3 + 1] > 11) a[i * 3 + 1] = 0.3; if (a[i * 3 + 2] > -1.5) a[i * 3 + 2] -= 40.5; }
    motes.material.size = 0.07 + stormK * 0.05; if (stormK > 0.02) motes.material.color.set(0xe8b070); else if (stormK > 0) setMotes(curTheme);
    moteGeo.attributes.position.needsUpdate = true; motes.position.set(tmpV.x, 0, tmpV.z); motes.rotation.y = state === 'menu' ? 0 : camH; }
  fx.update(dt);

  // sky over time: night → morning watch → sunrise
  const th = state === 'menu' ? pieces[0].theme : curTheme;
  stormK = lerp(stormK, stormT > 0 && X.lamp <= 0 && th === 'wild' && state !== 'menu' ? 1 : 0, Math.min(1, dt * 1.2));
  scene.fog.near = lerp(40, 22, stormK); scene.fog.far = lerp(150, 100, stormK);
  $('storm').style.opacity = (stormK * 0.38).toFixed(3);
  const want = th !== 'sea' || state === 'won' ? 1 : state === 'menu' ? 0 : clamp((R.dist - worldEnter) / WORLD_LEN, 0, 1);
  tod = lerp(tod, want, Math.min(1, dt * (state === 'won' ? 1.2 : 0.5)));
  skyDrawT -= dt;
  if (skyDrawT <= 0) {
    skyDrawT = 0.25; const tgt = th === 'sea' ? palette(tod) : th === 'wild' ? WILD_PAL : th === 'jordan' ? JORDAN_PAL : th === 'bethlehem' ? BETH_PAL : JERICHO_PAL;
    for (const k of ['top', 'mid', 'hor', 'fog', 'sun']) curPal[k] = curPal[k].map((v, i) => Math.round(v + (tgt[k][i] - v) * 0.3));
    curPal.light += (tgt.light - curPal.light) * 0.3; drawSky(curPal);
    if (th === 'bethlehem') { SKY.uNight.value = 1; moon.material.opacity = 0.35; }
    if (stormK > 0.01) { scene.fog.color.lerp(new THREE.Color(0.78, 0.52, 0.28), stormK * 0.55); WATER.uFogColor.value.copy(scene.fog.color); }
  }
  cloudMat.opacity = lerp(cloudMat.opacity, th === 'wild' ? 0.55 : 0, Math.min(1, dt * 0.8));
  cloudPillar.visible = cloudMat.opacity > 0.01;
  if (cloudPillar.visible) { const [ex, ez] = dirOf(camH); cloudPillar.position.set(camera.position.x + ex * 190, camera.position.y - 30, camera.position.z + ez * 190); cloudPillar.children.forEach((c, i) => { c.position.x = Math.sin(T * 0.2 + i) * 4; }); }

  // camera
  shake = Math.max(0, shake - dt);
  const motion = S.set.motion === 'reduced' ? 0 : 1;
  const k = S.set.shake && motion ? shake * 0.6 : 0;
  const [dx, dz] = dirOf(camH), [rx, rz] = rightOf(camH);
  const lat = (state === 'menu' ? 0 : px * 0.45);
  const behind = { x: tmpV.x - dx * camDist - rx * (px - lat) * 0 + (rx * 0), y: camUp + py * (eagleT > 0 ? 0.55 : 0.25), z: tmpV.z - dz * camDist };
  behind.x -= rx * (px - lat); behind.z -= rz * (px - lat);
  if (state === 'menu' || creatorOpen) {
    const orb = creatorOpen ? 0 : Math.sin(T * 0.25) * 0.6, dist = creatorOpen ? 3.1 : 4.6;
    camPos.set(tmpV.x + Math.sin(orb) * dist, creatorOpen ? 1.45 : 1.9, tmpV.z - Math.cos(orb) * dist);
    camLook.set(tmpV.x, creatorOpen ? 1.15 : 1.25, tmpV.z);
    if (creatorOpen && innerWidth / innerHeight < 1) { camPos.set(tmpV.x, 1.25, tmpV.z - 3.9); camLook.set(tmpV.x, -0.35, tmpV.z); }
  } else if (state === 'won') { // swing round to the front to see the runner celebrate
    const e = motion ? clamp(wonT / 1.5, 0, 1) : 1, k2 = e * e * (3 - 2 * e), a = camH + Math.PI * (1 - k2) + Math.sin(wonT * 0.4) * 0.22 * k2, [fx2, fz2] = dirOf(a);
    const far = story && story.world === 'bethlehem' ? 7.4 : 5.4, off = story && story.world === 'bethlehem' ? -1.9 * k2 : 0; // make room for the stable
    camPos.set(tmpV.x + fx2 * far + rx * off, lerp(camUp, 2.1, k2), tmpV.z + fz2 * far + rz * off); camLook.set(tmpV.x + rx * off, innerWidth < innerHeight ? 0.6 : 1.3, tmpV.z + rz * off);
  } else if ((state === 'dying' || state === 'over') && motion) { // slow orbit round the fallen runner
    deathA += dt * 0.35; const a = camH + Math.PI + Math.min(deathA, 0.6) + (state === 'over' ? (deathA - 0.6) * 0.3 : 0);
    camPos.set(tmpV.x - Math.sin(a) * 6.5, 3.4, tmpV.z - Math.cos(a) * 6.5); camLook.set(tmpV.x, 0.8, tmpV.z);
  } else {
    const front = tmpV2.set(tmpV.x + Math.sin(0) * 4.6, 1.9, tmpV.z - 4.6), bk = Math.min(1, 1 - introT);
    const e = bk * bk * (3 - 2 * bk);
    camPos.set(lerp(front.x, behind.x, e), lerp(front.y, behind.y, e), lerp(front.z, behind.z, e));
    camLook.set(tmpV.x + dx * 10 * e, lerp(1.25, 1.2 + py * 0.3, e), tmpV.z + dz * 10 * e + (1 - e) * 0);
  }
  camera.position.set(camPos.x + (Math.random() - 0.5) * k, camPos.y + (Math.random() - 0.5) * k, camPos.z + (Math.random() - 0.5) * k);
  camera.lookAt(camLook);
  if (state === 'play' && motion) camera.rotateZ((LANES[lane] - px) * -0.045);
  $('speed').style.opacity = state === 'play' ? (clamp((speed - BASE_SPEED - 9) / 10, 0, 0.45) + (headT > 0 ? 0.55 : 0)) * motion : 0;
  const wantFov = baseFov + (state === 'play' ? ((speed - BASE_SPEED) * 0.35 + (eagleT > 0 ? 6 : 0)) * (0.3 + 0.7 * motion) : 0);
  if (Math.abs(camera.fov - wantFov) > 0.05) { camera.fov = lerp(camera.fov, wantFov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  stars.position.copy(camera.position);
  moon.position.set(camera.position.x - 120, camera.position.y + 110, camera.position.z - 200);
  if (xmasStar) { // the star goes before you (Matthew 2:9)
    const [sx, sz] = dirOf(camH), beth = (state === 'menu' ? pieces[0].theme : curTheme) === 'bethlehem';
    xmasStar.visible = XMAS || beth;
    xmasStar.position.set(camera.position.x + sx * 220, camera.position.y + (beth ? 70 : 95), camera.position.z + sz * 220);
    xmasStar.scale.setScalar(beth ? 70 : 34); xmasStar.material.opacity = 0.8 + Math.sin(T * 2) * 0.2;
  }
  { const front = state === 'menu' || state === 'won'; fill.intensity = lerp(fill.intensity, front ? 1.5 : 0, Math.min(1, dt * 4)); fill.position.set(camera.position.x, camera.position.y + 1.5, camera.position.z); fill.target.position.set(tmpV.x, 1.2, tmpV.z); }
  sun.position.set(tmpV.x + 8, 18, tmpV.z + 6); sun.target.position.set(tmpV.x, 0, tmpV.z);

  // UI timers
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('show'); }
  if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').classList.add('hide'); }
  if (state === 'play') hud();
}

function updatePlay(dt) {
  gameT += dt;
  if (introT > 0) introT = Math.max(0, introT - dt * 0.9);
  speed = Math.min(MAX_SPEED, BASE_SPEED + gameT * D().ramp * (has('gentle') ? 0.73 : 1));
  if (slowT > 0) slowT -= dt;
  if (headT > 0) headT -= dt;
  let eff = speed * (slowT > 0 ? 0.6 : 1) * (headT > 0 ? 2.2 : eagleT > 0 ? 1.25 : 1) * (X.fire > 0.9 ? 1.7 : 1) * (X.sun > 0 ? 0.62 : 1) * (introT > 0 ? 1 - introT * 0.6 : 1);
  s += eff * dt; R.dist += eff * dt;
  if (stumbleT > 0) { stumbleT -= dt; if (stumbleT <= 0) chaseTarget = 20; }
  if (shieldT > 0) shieldT = Math.max(0, shieldT - dt);
  if (magnetT > 0) magnetT = Math.max(0, magnetT - dt);
  swordT = Math.max(0, swordT - dt); beltT = Math.max(0, beltT - dt); breastT = Math.max(0, breastT - dt); shoesT = Math.max(0, shoesT - dt); graceT = Math.max(0, graceT - dt); fullT = Math.max(0, fullT - dt);
  if (eagleT > 0) { eagleT = Math.max(0, eagleT - dt); if (eagleT === 0) vy = 0; }
  updateX(dt);
  if (hintCool > 0) hintCool -= dt;
  R.clean = Math.max(R.clean, R.dist - lastStumbleAt);
  if (tut) tutorialStep();
  if (R.dist >= nextStorm) {
    nextStorm = R.dist + rand(700, 1100); stormT = 7;
    showBanner(['For thou hast been a strength to the poor, a strength to the needy in his distress, a refuge from the storm.', 'Isaiah 25:4'], 3.5, '🌪️ Sandstorm! Keep going!');
    if (waterGain) { ambLP.frequency.setTargetAtTime(1500, actx.currentTime, 0.6); waterGain.gain.setTargetAtTime(0.1, actx.currentTime, 0.6); }
  }
  if (stormT > 0) { stormT -= dt; if (stormT <= 0) ambOn(); }
  // manna from heaven (Exodus 16:4)
  if (R.dist >= nextShower) { nextShower = R.dist + (curTheme === 'wild' ? rand(450, 700) : rand(1000, 1500)); showerT = 3.5; showBanner(['Behold, I will rain bread from heaven for you.', 'Exodus 16:4'], 3.2, '🍞 Manna from heaven!'); sfx('verse'); }
  if (showerT > 0) {
    showerT -= dt; showerSpawn -= dt;
    const pc = pieces[cur];
    if (showerSpawn <= 0) { showerSpawn = 0.09; const ss = s + rand(22, 38); if (ss < pc.L - 3) { const m = makeManna(); m.position.y = rand(8, 12); addItem(pc, m, 'manna', 'manna', ri(3), ss, { baseY: 0.75, fall: true }); } }
  }
  // footsteps and hoofbeats
  if (py <= 0.01 && eagleT <= 0 && !sliding) { stepT -= dt * eff / 14; if (stepT <= 0) { stepT = 0.27; sfx('step'); if (Q.shadows) fx.dust(playerRoot.position.x, playerRoot.position.z); } }
  if (chaseD < 13) { hoofT -= dt; if (hoofT <= 0) { hoofT = 0.16; sfx('hoof'); } }
  if (rumbleGain) rumbleGain.gain.setTargetAtTime(chaseD < 14 ? clamp((14 - chaseD) / 10, 0, 1) * 0.35 : 0, actx.currentTime, 0.2);
  if (R.dist >= nextVerse) { if (nextVerse % WORLD_LEN) { showBanner(MILESTONES[verseI % MILESTONES.length], 3, `${fmt(nextVerse)} m`, false); verseI++; } nextVerse += 1000; }

  // vertical
  if (eagleT > 0) { py = lerp(py, 3.3, Math.min(1, dt * 4)); vy = 0; sliding = false; }
  else if (py > 0 || vy > 0) { vy -= G * dt; py += vy * dt; if (py <= 0) { py = 0; vy = 0; if (jumpBuf > 0) { jumpBuf = 0; jump(); } } }
  if (jumpBuf > 0) jumpBuf -= dt;
  if (sliding) { slideT -= dt; if (slideT <= 0) sliding = false; }
  px += (LANES[lane] - px) * Math.min(1, dt * 14);

  // corners
  const p = pieces[cur];
  if ((turnQueued || eagleT > 0 || X.fire > 0 || D().auto) && s >= p.L + HW) { if (!turnQueued) { turnQueued = p.turn; sfx('turn'); } doTurn(); } // Little ones: corners turn by themselves
  else if (s > p.L + TW - 1.0) { crashed = true; s = p.L + TW - 1.0; die(); return eff; }
  if (S.set.hints && hintCool <= 0) {
    const pc = pieces[cur];
    if (pc.L - s < 20 && pc.L - s > 4 && !turnQueued && (S.hints.turn || 0) < 4) { hint(pc.turn === 'L' ? '⬅' : '➡', `Swipe ${pc.turn === 'L' ? 'LEFT' : 'RIGHT'} to turn!`, 'turn'); }
  }

  // items on this stretch
  const pCenter = py + (sliding ? 0.4 : 0.9), reach = (has('kindness') ? 26 : 14);
  for (const it of pieces[cur].items) {
    if (it.dead) continue;
    if (it.part) { if (!it.cleared && it.s < s) { it.cleared = true; if (it.kind === 'obs' && Math.abs(it.s - partRow) > 1.5) { partRow = it.s; overcome(); } } continue; }
    if (it.type === 'wheel' && !it.hit) { const d0 = it.s - s; if (d0 < 60 && d0 > -6) { it.s -= 7 * dt; it.obj.position.z = -it.s; it.obj.userData.spin.rotation.x -= dt * 12; } }
    const ds = it.s - s;
    if (ds < -4 || ds > 30) continue;
    if (ds < 1.2 && it.obj.userData.label && it.obj.userData.label.visible) { it.obj.userData.label.visible = false; if (it.obj.userData.haze) it.obj.userData.haze.visible = false; if (it.obj.userData.tlabel) it.obj.userData.tlabel.visible = false; }
    if (it.kind === 'manna') {
      if ((magnetT > 0 || eagleT > 0) && ds < reach && ds > -1) {
        const kk = Math.min(1, dt * 9); it.obj.position.x += (px - it.obj.position.x) * kk; it.obj.position.y += (pCenter - it.obj.position.y) * kk; it.obj.position.z += (-s - it.obj.position.z) * kk;
      }
      const ox = it.obj.position.x, os = -it.obj.position.z;
      const byPet = S.pet === 'lamb' && pet && Math.abs(ox - petX) < 0.9 && Math.abs(os - (s - 1.2)) < 1.0 && it.obj.position.y < 1.7;
      if (byPet || (Math.abs(ox - px) < 0.9 && Math.abs(os - s) < 0.9 && Math.abs(it.obj.position.y - pCenter) < 1.15)) {
        it.dead = true; it.obj.visible = false; R.manna += graceT > 0 ? 2 : 1; combo++; sfx('manna');
        if (R.spirit < 1) { R.spirit = Math.min(1, R.spirit + (S.pet === 'dove' ? 1.3 : 1) / 45); if (R.spirit >= 1 && !R.spiritTold) { R.spiritTold = true; sfx('power'); if (S.stats.runs < 3) toast('🙌 Spirit meter full! Tap 🙌 to praise', 'ach', 2400, true); } }
        if (Q.bloom || Math.random() < 0.3) { worldPos(pieces[cur], os, ox, tmpV2); fx.sparkle(tmpV2.x, it.obj.position.y, tmpV2.z, '#ffe39a', 4); }
      }
    } else if (it.kind === 'tempt') {
      if (S.set.hints && hintCool <= 0 && ds > 10 && ds < 22 && (S.hints.tempt || 0) < 3 && Math.abs(it.x - LANES[lane]) < 0.5 && beltT <= 0) hint('🚫', "Don't touch temptation!", 'tempt');
      if (Math.abs(it.x - px) < 0.8 && Math.abs(ds) < 0.8 && py < 1.3 && eagleT <= 0 && X.fire <= 0) touchTempt(it);
      if (state !== 'play') return eff;
    } else if (it.kind === 'obs') {
      if (shoesT > 0 && !it.hit && Math.abs(px - it.x) < 0.85 && ds > 0.6 && ds < 3.4) { if (it.type === 'arch') { if (!sliding) slide(); } else if (it.type !== 'block' && py <= 0.001) jump(); }
      if (S.set.hints && hintCool <= 0 && ds > 12 && ds < 22 && (S.hints[it.type] || 0) < 3 && Math.abs(it.x - LANES[lane]) < 0.5) {
        if (it.type === 'rock' || it.type === 'pool') hint('⬆', 'Swipe UP to jump', it.type);
        else if (it.type === 'snake') hint('⬆', 'Jump over the serpent!', 'snake');
        else if (it.type === 'wheel') hint('⬆', 'Leap over FEAR!', 'wheel');
        else if (it.type === 'arch') hint('⬇', 'Swipe DOWN to slide', 'arch');
        else hint('⬅ ➡', 'Swipe to change path', 'block');
      }
      if (it.type === 'block' && !it.hit && !it.cleared && ds < -0.8 && Math.abs(px - it.x) < 2.5) { it.cleared = true; overcome(); }
      if (!it.hit && Math.abs(ds) < it.depth / 2 + 0.35 && Math.abs(px - it.x) < (it.type === 'pool' ? 1.0 : 0.85)) {
        let hit;
        if (eagleT > 0 || py > 2.5) hit = false;
        else if (it.type === 'rock') hit = py < 0.85;
        else if (it.type === 'pool') hit = py < 0.25;
        else if (it.type === 'snake') hit = py < 0.5;
        else if (it.type === 'wheel') hit = py < 1.0;
        else if (it.type === 'arch') hit = !sliding && py < 1.7;
        else hit = true;
        if (hit) { onHit(it); if (state !== 'play') return eff; }
        else if (!it.cleared && ds < 0.2) { it.cleared = true; if (it.type === 'arch') { R.slides++; S.stats.slides++; } else if (it.type !== 'block') { R.jumps++; S.stats.jumps++; if (it.type === 'snake') R.snakes++; } overcome(); }
      }
    } else if (Math.abs(it.x - px) < 0.9 && Math.abs(ds) < 0.9) {
      it.dead = true; it.obj.visible = false; worldPos(pieces[cur], it.s, it.x, tmpV2);
      if (it.kind === 'power') {
        R.powers++; S.stats.powers++; sfx('power'); vib(25); fx.sparkle(tmpV2.x, 1.2, tmpV2.z, '#ffd46b', 16);
        gainPower(it.type);
      } else if (it.kind === 'scroll') {
        const left = SCROLLS.map((_, i) => i).filter(i => !S.scrolls.includes(i)), id = pick(left);
        if (id !== undefined) { S.scrolls.push(id); R.scroll = id; save(); sfx('scroll'); fx.sparkle(tmpV2.x, 1.2, tmpV2.z, '#fff0b0', 26); showBanner([SCROLLS[id].v, SCROLLS[id].r], 5, `📜 Scroll found: ${SCROLLS[id].t}`); }
      } else if (it.kind === 'token') {
        const fresh = it.type === 'stone' || it.type === 'trumpet' || !R.magi.includes(it.type);
        if (fresh) { R.tok++; if (MAGI[it.type]) R.magi.push(it.type); }
        R.manna += 3; sfx(it.type === 'trumpet' ? 'horn' : 'scroll'); vib(25); fx.sparkle(tmpV2.x, 1.2, tmpV2.z, '#ffe08a', 18);
      } else if (it.kind === 'gift') {
        if (!R.magi.includes(it.type)) R.magi.push(it.type); R.manna += 20; sfx('scroll'); fx.sparkle(tmpV2.x, 1.2, tmpV2.z, '#ffe08a', 22);
        if (R.magi.length < 3) toast(`${MAGI[it.type].e} ${MAGI[it.type].n} for the King! (${R.magi.length} of 3)`, 'ach', 1800, true);
        else { R.manna += 150; S.stats.magi = (S.stats.magi || 0) + 1; fx.confetti(tmpV2.x, tmpV2.z); vib([40, 40, 40]); showBanner(['They presented unto him gifts; gold, and frankincense, and myrrh.', 'Matthew 2:11'], 3.5, '🎁 Gifts for the King! +150 manna'); }
      } else if (it.kind === 'star') {
        R.manna += 50; sfx('scroll'); fx.confetti(tmpV2.x, tmpV2.z); showBanner(['When they saw the star, they rejoiced with exceeding great joy.', 'Matthew 2:10'], 3, '⭐ Christmas star +50 manna', false);
      }
      checkAch();
    }
  }
  if (Math.floor(R.dist) % 50 === 0) { checkAch(); R.score = score(); checkMissions(); }
  if (story && goalAt() >= story.goal.n && s > 6 && s < pieces[cur].L - 4) { winStory(); return 0; }
  $('vignette').style.opacity = stumbleT > 0 ? (0.35 + 0.25 * Math.sin(T * 10)) : 0;
  return eff;
}

/* ---------- newer power-ups ---------- */
let partReach = 0, partRow = -1, slingCd = 0, stoneT = null, jarAt = 0, lampX = 0;
const partFx = new THREE.Group(); partFx.visible = false; scene.add(partFx); // two banks of water that open the way
const partTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.14, 'rgba(235,250,255,.95)'); gr.addColorStop(0.3, 'rgba(90,190,245,.7)'); gr.addColorStop(1, 'rgba(20,90,170,.55)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(230,248,255,${0.15 + (i % 4) * 0.1})`; g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, 26 + i * 7.4 + Math.sin(x / 256 * Math.PI * 2 * (1 + i % 3) + i * 1.7) * 6); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const partMat = new THREE.MeshBasicMaterial({ map: partTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
for (const sd of [-1, 1]) { const g = new THREE.PlaneGeometry(1, 1, 40, 4); g.translate(0.5, 0.5, 0); g.rotateY(Math.PI / 2); { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setX(i, sd * (0.55 * y * y)); } } const m = new THREE.Mesh(g, partMat); m.position.x = sd * 2.95; partFx.add(m); }
const lampStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), im = g.createImageData(64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4, e = 1 - Math.abs(x - 31.5) / 32, f = Math.min(1, y / 70) * Math.min(1, (255 - y) / 20); im.data[i] = 255; im.data[i + 1] = 214; im.data[i + 2] = 120; im.data[i + 3] = 230 * e * f; } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
lampStrip.visible = false; scene.add(lampStrip);
const slingStone = new THREE.Group(); slingStone.add(new THREE.Mesh(PG.stone, MAT.memorial), glowSprite(0xffe0a0, 1.1, 0.8)); slingStone.visible = false; scene.add(slingStone);
const flames = []; for (let i = 0; i < 9; i++) { const f = glowSprite(i % 2 ? 0xff5a08 : 0xff9a20, 1.3, 0.42); f.visible = false; playerRoot.add(f); flames.push(f); }
function startX(t, d) {
  X[t] = d;
  if (t === 'rod') { partReach = 0; partRow = -1; S.stats.rod = (S.stats.rod || 0) + 1; sfx('splash'); sfx('shofar'); shake = 0.35; vib([50, 30, 90]); }
  else if (t === 'fire') { stumbleT = 0; chaseTarget = 20; sliding = false; sfx('praise'); shake = 0.3; vib(80); }
  else if (t === 'sling') slingCd = 0.15; else if (t === 'jar') jarAt = R.dist; else if (t === 'lamp') { lampX = px; ambOn(); } else if (t === 'sun') sfx('praise');
}
function smashItem(it, col) { it.dead = true; it.hit = true; it.obj.visible = false; R.cut++; S.stats.cut++; overcome(); worldPos(pieces[cur], it.s, it.x, tmpV2); fx.sparkle(tmpV2.x, 1.1, tmpV2.z, col, 20); }
function safeLane() { // the lamp looks at the next row and finds the easiest lane
  const its = pieces[cur].items.filter(i => (i.kind === 'obs' || i.kind === 'tempt') && !i.dead && !i.part && i.s > s + 1 && i.s < s + 34); if (!its.length) return lane;
  const s0 = Math.min(...its.map(i => i.s)), cost = [0, 0, 0];
  for (const i of its) if (i.s < s0 + 4) for (let l = 0; l < 3; l++) if (Math.abs(i.x - LANES[l]) < 1) cost[l] = Math.max(cost[l], i.type === 'block' ? 9 : i.kind === 'tempt' ? 8 : 2);
  let best = lane; for (let l = 0; l < 3; l++) if (cost[l] * 10 + Math.abs(l - lane) < cost[best] * 10 + Math.abs(best - lane)) best = l;
  return best;
}
function updateX(dt) { // runs only while playing
  for (const k of EXTRA) if (X[k] > 0) { X[k] = Math.max(0, X[k] - dt); if (X[k] === 0 && k === 'rod') sfx('splash'); if (X[k] === 0 && k === 'lamp' && stormT > 0) sfx('verse'); }
  if (X.rod > 0) { // the way opens from the runner outwards
    partReach = Math.min(62, partReach + dt * 75);
    for (let k = cur, off = -s; k < pieces.length && off < partReach; off += pieces[k].L + TW, k++) for (const it of pieces[k].items) {
      if (it.part || it.dead || it.hit || (it.kind !== 'obs' && it.kind !== 'tempt') || it.s + off > partReach || it.s + off < 0.5) continue;
      it.part = it.x < -0.5 ? -1 : it.x > 0.5 ? 1 : Math.random() < 0.5 ? -1 : 1;
    }
  }
  if (X.sling > 0 || stoneT) {
    slingCd -= dt;
    if (!stoneT && slingCd <= 0 && X.sling > 0) {
      const t = pieces[cur].items.filter(i => i.kind === 'obs' && !i.dead && !i.hit && !i.part && i.s > s + 3 && i.s < s + 30 && Math.abs(i.x - LANES[lane]) < 1).sort((a, b) => a.s - b.s)[0];
      if (t) { stoneT = { it: t, p: pieces[cur], k: 0, x: px, s: s + 0.6, y: py + 1.5 }; slingCd = 0.3; sfx('slash'); }
    }
    if (stoneT) {
      const q = stoneT; if (q.p !== pieces[cur] || q.it.dead) { stoneT = null; slingStone.visible = false; }
      else { q.k = Math.min(1, q.k + dt * 5); worldPos(q.p, lerp(q.s, q.it.s, q.k), lerp(q.x, q.it.x, q.k), slingStone.position); slingStone.position.y = lerp(q.y, 0.9, q.k) + Math.sin(q.k * Math.PI) * 0.8; slingStone.visible = true; if (q.k >= 1) { smashItem(q.it, '#ffd9a0'); sfx('smash'); stoneT = null; slingStone.visible = false; } }
    }
  }
  if (X.jar > 0 && R.dist >= jarAt) { jarAt = R.dist + 2.2; const pc = pieces[cur], at = s + 20; if (at < pc.L - 3 && !pc.items.some(i => !i.dead && i.kind !== 'manna' && !i.part && i.lane === lane && Math.abs(i.s - at) < 2.5)) { const m = makeManna(); m.position.y = 0.75; addItem(pc, m, 'manna', 'manna', lane, at, { baseY: 0.75 }); } }
}
function drawX(dt) { // every frame, so effects also fade out when a run ends
  const on = state === 'play' || state === 'countdown' || state === 'paused', p = pieces[cur];
  const want = on && X.rod > 0 ? Math.min(1, X.rod / 0.6) : 0, h = partFx.userData.h = lerp(partFx.userData.h || 0, want, Math.min(1, dt * 7));
  partFx.visible = h > 0.02 && !!p;
  if (partFx.visible) { worldPos(p, s, 0, partFx.position); partFx.rotation.y = p.h; const front = Math.max(0.1, Math.min(partReach, p.L - s)), back = 7; for (const m of partFx.children) { m.scale.set(1, 1.7 * h * (1 + Math.sin(T * 7 + m.position.x) * 0.05), front + back); m.position.z = back; } partTex.offset.x -= dt * 0.9; partMat.opacity = h; }
  if (heroRod) heroRod.visible = on && X.rod > 0;
  if (on && X.rod > 0) { const B = hero.userData.bones; B.upperArmR.rotation.set(0, 0, 2.75); B.foreArmR.rotation.set(0, 0, 0.12); }
  flames.forEach((f, i) => { f.visible = on && X.fire > 0; if (f.visible) { const k = (T * 2.2 + i / 9) % 1, a = i * 2.4; f.position.set(Math.cos(a) * 0.5 * (1 - k * 0.5), 0.2 + k * 1.7 + py, Math.sin(a) * 0.4 + 0.3 + k * 1.1); f.scale.setScalar(1.5 * (1 - k) + 0.3); } });
  lampStrip.visible = on && X.lamp > 0 && !!p && py < 3;
  if (lampStrip.visible) { lampX = lerp(lampX, LANES[safeLane()], Math.min(1, dt * 7)); worldPos(p, s, lampX, lampStrip.position); lampStrip.position.y = 0.05; lampStrip.rotation.y = p.h; lampStrip.scale.set(1, 1, Math.max(0.1, Math.min(24, p.L - s))); lampStrip.material.opacity = (0.75 + Math.sin(T * 5) * 0.2) * Math.min(1, X.lamp); }
  if (!on) slingStone.visible = false;
  $('sunny').style.opacity = on ? Math.min(1, X.sun).toFixed(2) : 0;
}
function gainPower(t) {
  const P = PW[t], d = pw(P.dur);
  if (t === 'shield') shieldT = d; else if (t === 'staff') magnetT = d; else if (t === 'sword') swordT = d; else if (t === 'belt') beltT = d;
  else if (t === 'breast') { breastT = d; stumbleT = 0; chaseTarget = 20; } else if (t === 'shoes') shoesT = d; else if (t === 'grace') graceT = d;
  else if (t === 'helmet') R.helmet = true;
  else if (t === 'dove') { R.spirit = 1; R.spiritTold = true; sfx('praise'); }
  else if (t in X) startX(t, d);
  { const k = 'pw_' + t, fresh = t in X && (S.hints[k] || 0) < 2; if (fresh) S.hints[k] = (S.hints[k] || 0) + 1; toast(`${P.e} ${P.n}: ${P.d}`, fresh ? 'ach' : '', fresh ? 2200 : 3000, fresh); }
  if (ARMOR.includes(t) && !R.armor.includes(t)) {
    R.armor.push(t); R.armorN = R.armor.length;
    if (R.armor.length === ARMOR.length && !R.full) {
      R.full = true; S.stats.full++; fullT = 10; R.manna += 100; sfx('scroll'); vib([40, 40, 40]); fx.confetti(playerRoot.position.x, playerRoot.position.z);
      showBanner(['Put on the whole armour of God, that ye may be able to stand against the wiles of the devil.', 'Ephesians 6:11'], 4.5, '⚔️ The whole armour of God! +100 manna');
    } else noteVerse(P.v);
  } else noteVerse(P.v);
  checkMissions(); checkAch();
}
function tutorialStep() {
  const st = TUT[tut.step]; if (!st) return;
  const at = st.need === 'turn' ? pieces[0].L - 2 : st.at;
  if (cur > 0 && st.need !== 'turn') { tut.step = TUT.length; }
  else if (cur === 0 && s < at - 10) return;
  const done = st.need === 'jump' ? py > 0.2 : st.need === 'slide' ? sliding : st.need === 'right' ? lane === 2 : (!!turnQueued || cur > 0);
  if (!done && cur === 0) {
    tsTarget = 0.18;
    const dir = pieces[0].turn === 'L' ? 'LEFT' : 'RIGHT';
    $('hintA').textContent = st.need === 'turn' ? (pieces[0].turn === 'L' ? '⬅' : '➡') : st.a;
    $('hintW').textContent = st.need === 'turn' ? `Swipe ${dir} to turn the corner!` : st.w;
    $('hint').classList.remove('hide'); hintT = 0.3;
    return;
  }
  tsTarget = 1; tut.step++; $('hint').classList.add('hide'); sfx('ach'); toast(['✅ Great leap!', '✅ Well ducked!', '✅ Nicely done!', '✅ You turned the corner!'][Math.min(3, tut.step - 1)], '', 1400, true);
  if (tut.step >= TUT.length) { S.tutDone = true; S.tutAgain = false; save(); tut = null; setTimeout(() => showBanner(['Let us run with patience the race that is set before us.', 'Hebrews 12:1'], 3.5, "🎉 You're ready! Keep running!"), 600); }
}
/* =========================================================
   UI: HUD, banner, toasts, hints
   ========================================================= */
let bannerT = 0, hintT = 0;
/* ---------- read aloud: for young readers ---------- */
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices(); return vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { voice = pickVoice(); speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); }; }
const sayRef = r => r.replace(/(\d+):(\d+)(?:-(\d+))?/, (m, c, a, b) => `chapter ${c}, verse ${a}${b ? ' to ' + b : ''}`);
function deviceVoice(text) {
  if (!('speechSynthesis' in window)) { toast('Reading aloud is not available on this device'); return; }
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 0.9; u.pitch = 1.05; if (voice) u.voice = voice; speechSynthesis.speak(u); } catch (e) { /* not available */ }
}
let sayOut = null;
const narr = new Narrator({ ctx: () => { initAudio(); return actx; }, out: () => { if (!sayOut) { sayOut = actx.createGain(); sayOut.gain.value = 2.1; sayOut.connect(master); } return sayOut; }, duck: duckMusic, fallback: deviceVoice });
const sayVerses = vs => narr.say(vs.map(v => ({ key: v[0] + '|' + v[1] })), vs.map(v => `${v[0]} ${sayRef(v[1])}.`).join(' '));
const sayVerse = v => sayVerses([v]);
const running = () => state === 'play' || state === 'countdown' || state === 'dying';
let lastBannerT = -99;
function noteVerse(v) { if (R && v && !R.verses.some(x => x[1] === v[1])) R.verses.push(v); }
// While running, scripture appears as a slim strip at the top, only for key moments, and never more than one at a time.
// Every verse met on the run is kept and shown on the game-over screen, where there is time to read it.
function showBanner(v, dur = 3.5, head = '', key = true) {
  noteVerse(v);
  if (running()) { if (!key && T - lastBannerT < 12) return; dur = Math.min(dur, 3); }
  lastBannerT = T;
  $('bannerH').textContent = head; $('bannerH').classList.toggle('hide', !head);
  $('bannerT').textContent = '“' + v[0] + '”'; $('bannerR').textContent = v[1] + ' (KJV)';
  $('banner').classList.add('show'); bannerT = dur;
  if (S.set.speak) sayVerse(v);
}
function toast(msg, cls = '', dur = 2600, key = false) {
  if (running() && !key) return; // during a run only key messages pop up; the HUD shows the rest
  if (running()) { $('toasts').innerHTML = ''; dur = Math.min(dur, 2200); }
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = msg; $('toasts').appendChild(el);
  while ($('toasts').children.length > (running() ? 1 : 3)) $('toasts').firstChild.remove();
  setTimeout(() => el.remove(), dur);
}
function hint(arrow, words, key) {
  $('hintA').textContent = arrow; $('hintW').textContent = words; $('hint').classList.remove('hide');
  hintT = 1.6; hintCool = 2.2; S.hints[key] = (S.hints[key] || 0) + 1;
}
let hudT = 0;
function hud() {
  hudT -= 1; if (hudT > 0) return; hudT = 4;
  $('hScore').textContent = fmt(score()); $('hManna').textContent = R.manna; $('hDist').textContent = fmt(R.dist);
  const st = $('streak'); st.classList.toggle('hide', R.streak < 5); if (R.streak >= 5) st.textContent = `🔥 ${R.streak} ×${streakMult()}`;
  if (story) $('goal').textContent = `${story.goal.e} ${fmt(Math.min(story.goal.n, goalAt()))} / ${story.goal.n}${story.goal.k === 'dist' ? ' m' : ''}`;
  const pb = $('praiseBtn'); pb.style.setProperty('--p', (R.spirit * 100).toFixed(0) + '%'); pb.classList.toggle('full', R.spirit >= 1 && eagleT <= 0);
  let h = '';
  const bar = (t, icon, name, full) => { if (t > 0) h += `<div class="pw" title="${name}">${icon}<div class="bar" style="width:${Math.min(100, t / full * 100)}%"></div></div>`; };
  bar(fullT, '⚔️🛡️', 'Whole armour of God', 10);
  for (const [t, k] of [[shieldT, 'shield'], [swordT, 'sword'], [beltT, 'belt'], [breastT, 'breast'], [shoesT, 'shoes'], [graceT, 'grace'], [magnetT, 'staff']]) bar(t, PW[k].e, PW[k].n, pw(PW[k].dur));
  for (const k of EXTRA) bar(X[k], PW[k].e, PW[k].n, pw(PW[k].dur));
  bar(eagleT, '🦅', "Eagles' wings", pw(5));
  $('powers').innerHTML = h;
  $('armorRow').innerHTML = ARMOR.map(a => `<span class="${R.armor.includes(a) ? 'on' : ''}${a === 'helmet' && R.armor.includes(a) && !R.helmet ? ' used' : ''}" title="${PW[a].n}">${PW[a].e}</span>`).join('');
}
function checkAch() {
  for (const a of ACH) {
    if (S.ach.includes(a.id)) continue;
    let ok = false; try { ok = a.c(); } catch (e) { ok = false; }
    if (ok) { S.ach.push(a.id); if (R) R.newAch.push(a.id); toast(`🏆 ${a.e} ${a.n}`, 'ach', 3500); sfx('ach'); save(); }
  }
}

/* =========================================================
   MENUS & MODALS
   ========================================================= */
function modal(html, buttons = [], onClose) {
  $('card').innerHTML = html + (buttons.length ? `<div class="btns">${buttons.map((b, i) => `<button class="btn ${b.ghost ? 'ghost' : ''}" data-bi="${i}">${b.label}</button>`).join('')}</div>` : '');
  $('modal').classList.remove('hide'); $('card').scrollTop = 0;
  $('card').querySelectorAll('[data-bi]').forEach(el => el.onclick = () => { sfx('click'); const b = buttons[+el.dataset.bi]; if (!b.keep) closeModal(); b.fn && b.fn(); });
}
function closeModal() { $('modal').classList.add('hide'); narr.stop(); }
function renderModes() {
  $('modes').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<button class="chip ${S.set.diff === k ? 'on' : ''}" data-diff="${k}">${d.n}</button>`).join('')
    + `<button class="chip ${S.headstart ? 'on' : ''}" id="hsBtn" ${S.bank < HEADSTART_COST && !S.headstart ? 'disabled' : ''}>🦅 Head start · 🍞${HEADSTART_COST}</button>`;
  $('modes').querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { S.set.diff = b.dataset.diff; save(); sfx('click'); renderModes(); toast({ kids: 'Little ones: very gentle, corners turn by themselves, and you can stumble 4 times.', easy: 'Easy: slower, gentler, and you can stumble 3 times.', normal: 'Normal: the classic run.', hard: 'Hard: faster and busier. Scores ×1.5!' }[S.set.diff]); });
  $('worldSel').innerHTML = WORLDS.map(w => { const open = S.worlds.includes(w); return `<button class="chip ${S.world === w ? 'on' : ''}" data-world="${w}" ${open ? '' : 'disabled'}>${open ? WORLD_INFO[w].e : '🔒'} ${{ sea: 'Sea', wild: 'Desert', jordan: 'Jordan', jericho: 'Jericho', bethlehem: 'Bethlehem' }[w]}</button>`; }).join('');
  $('worldSel').querySelectorAll('[data-world]').forEach(b => b.onclick = () => { if (S.world === b.dataset.world) return; S.world = b.dataset.world; save(); sfx('click'); newRun(); renderModes(); toast(`${WORLD_INFO[S.world].e} Your runs start in ${WORLD_INFO[S.world].n}`); });
  $('hsBtn').onclick = () => { S.headstart = !S.headstart; save(); sfx('click'); renderModes(); if (S.headstart) toast(`🦅 Your next runs start soaring on eagles' wings (🍞${HEADSTART_COST} each)`); };
}
function renderMenu() {
  renderModes();
  $('playerBtn').textContent = '👤 ' + (S.name || 'Player ' + (PL.list.findIndex(x => x.id === PL.cur) + 1));
  $('mBank').textContent = fmt(S.bank); $('mBest').textContent = fmt(S.best); $('mMult').textContent = '×' + mult(); $('hMult').textContent = '×' + mult();
  const v = DAY_VERSES[dayIndex() % DAY_VERSES.length];
  $('vod').innerHTML = `“${esc(v[0])}”<b>Verse of the day · ${esc(v[1])} (KJV) · 🔊 tap to listen</b>`;
  $('vod').onclick = () => { initAudio(); sayVerse(v); };
  $('dailyDot').classList.toggle('hide', S.daily.done === todayStr());
}
const back = { label: 'Back', ghost: true };
function fruitsMenu() {
  const rows = FRUITS.map(f => { const own = has(f.id), can = S.bank >= f.cost;
    return `<div class="item ${own ? 'own' : ''}"><div class="e">${f.e}</div><div class="tx"><b>${f.name}</b><span>${f.d}</span></div>${own ? '<b style="color:var(--gold)">Grown</b>' : `<button class="chip ${can ? 'on' : ''}" data-f="${f.id}" ${can ? '' : 'disabled'}>🍞 ${f.cost}</button>`}</div>`; }).join('');
  modal(`<h2>Fruit of the Spirit</h2><p class="small">Spend manna to grow in character. Each fruit gives you a new ability. You have <b style="color:var(--gold)">🍞 ${fmt(S.bank)}</b>.</p><div class="list">${rows}</div>
  <blockquote>“But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith, meekness, temperance.”<cite>Galatians 5:22-23 (KJV)</cite></blockquote>`, [back], null);
  $('card').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const f = FRUITS.find(x => x.id === b.dataset.f); if (S.bank < f.cost || has(f.id)) return; S.bank -= f.cost; S.fruits.push(f.id); save(); sfx('ach'); checkAch(); renderMenu(); fruitsMenu(); });
}
function scrollsMenu() {
  const gifts = GIFTS.map((g, i) => S.gifts.includes(i)
    ? `<div class="item own"><div class="e">🎁</div><div class="tx"><b>${g.t}</b><span>${g.d}</span></div></div>`
    : `<div class="item lock"><div class="e">❔</div><div class="tx"><b>Gift of the Spirit</b><span>Fill the Spirit meter and praise to receive it.</span></div></div>`).join('');
  const rows = SCROLLS.map((sc, i) => S.scrolls.includes(i)
    ? `<div class="item own" data-say="${i}" style="cursor:pointer"><div class="e">📜</div><div class="tx"><b>${sc.t} 🔊</b><span style="font-family:Georgia,serif;font-style:italic">“${sc.v}”</span><br><small style="color:var(--gold);font-weight:800">${sc.r} (KJV)</small></div></div>`
    : `<div class="item lock"><div class="e">❔</div><div class="tx"><b>Hidden scroll</b><span>Look for a glowing scroll as you run.</span></div></div>`).join('');
  modal(`<h2>Journal</h2>
  <p class="small"><b>Gifts of the Spirit</b> · ${S.gifts.length} of ${GIFTS.length} received</p><div class="list">${gifts}</div>
  <blockquote>“Now there are diversities of gifts, but the same Spirit.”<cite>1 Corinthians 12:4 (KJV)</cite></blockquote>
  <p class="small" style="margin-top:14px"><b>Hidden scrolls</b> · ${S.scrolls.length} of ${SCROLLS.length} found. One may appear on any run.</p><div class="list">${rows}</div>
  <p class="small" style="margin-top:14px"><b>The armour of God</b> (Ephesians 6:13-17)</p><div class="list">${[...ARMOR, 'grace', 'dove', 'staff', ...EXTRA].map(k => `<div class="item"><div class="e">${PW[k].e}</div><div class="tx"><b>${PW[k].n}</b><span>${PW[k].d.replace(/!$/, '')}.</span></div></div>`).join('')}</div>`, [back]);
  $('card').querySelectorAll('[data-say]').forEach(el => el.onclick = () => { const sc = SCROLLS[+el.dataset.say]; sayVerse([sc.v, sc.r]); });
}
function achMenu() {
  const top = S.top.length ? `<div class="list" style="margin-bottom:12px">${S.top.map((t, i) => `<div class="item"><div class="e">${['🥇', '🥈', '🥉', '4', '5'][i]}</div><div class="tx"><b>${fmt(t.sc)} points</b><span>${fmt(t.d)} m · ${t.m} manna · ${t.t}</span></div></div>`).join('')}</div>` : '';
  const rows = ACH.map(a => `<div class="item ${S.ach.includes(a.id) ? 'own' : 'lock'}"><div class="e">${a.e}</div><div class="tx"><b>${a.n}</b><span>${a.d}</span></div></div>`).join('');
  const st = S.stats, cell = (v, l) => `<div><b>${fmt(v)}</b><small>${l}</small></div>`;
  const life = `<div class="stats">${cell(st.runs, 'Runs')}${cell(st.dist, 'Metres run')}${cell(st.manna, 'Manna gathered')}${cell(st.jumps, 'Leaps')}${cell(st.slides, 'Slides')}${cell(st.turns, 'Turns')}${cell(st.cut || 0, 'Sins cut down')}${cell(st.praise || 0, 'Praises')}${cell(st.full || 0, 'Whole armour')}</div>`;
  modal(`<h2>Trophies</h2><p class="small">${S.ach.length} of ${ACH.length} earned · best ${fmt(S.best)} points · ${fmt(S.bestDist)} m</p>${life}${top ? '<p class="small"><b>Your best runs</b></p>' + top : ''}<div class="list">${rows}</div>`, [back]);
}
function dailyMenu() {
  const ch = challenge(), done = S.daily.done === todayStr(), v = DAY_VERSES[dayIndex() % DAY_VERSES.length];
  modal(`<h2>Daily</h2>
  <div class="item ${done ? 'own' : ''}"><div class="e">🎯</div><div class="tx"><b>Today's challenge</b><span>${ch.d}</span><br><small style="color:var(--gold);font-weight:800">${done ? 'Completed! +' + DAILY_REWARD + ' manna' : 'Reward: 🍞 ' + DAILY_REWARD}</small></div></div>
  <div class="item" style="margin-top:8px"><div class="e">🎁</div><div class="tx"><b>Daily gift: day ${S.daily.streak}</b><span>Come back every day. Your gift grows with your streak, up to 🍞 175 on day 7.</span></div></div>
  <blockquote>“${esc(v[0])}”<cite>Verse of the day · ${esc(v[1])} (KJV)</cite></blockquote>`, [back]);
}
function missionsMenu() {
  const ms = missions();
  modal(`<h2>Missions</h2><p class="small">Level <b style="color:var(--gold)">${S.mlevel}</b> · score multiplier <b style="color:var(--gold)">×${mult()}</b><br>Finish all three to reach level ${S.mlevel + 1} and raise your multiplier.</p>
  <div class="list">${ms.map((m, i) => `<div class="item ${S.mdone.includes(i) ? 'own' : ''}"><div class="e">${S.mdone.includes(i) ? '✅' : '🎯'}</div><div class="tx"><b>${m.d}</b><span>${S.mdone.includes(i) ? 'Done' : 'Not done yet'}</span></div></div>`).join('')}</div>
  <blockquote>“I press toward the mark for the prize of the high calling of God in Christ Jesus.”<cite>Philippians 3:14 (KJV)</cite></blockquote>`, [back]);
}
function settingsMenu() {
  const chips = (key, opts) => opts.map(([v, l]) => `<button class="chip ${S.set[key] === v ? 'on' : ''}" data-s="${key}" data-v="${v}">${l}</button>`).join('');
  modal(`<h2>Settings</h2>
  <div class="set"><label for="sVol">Sound</label><input type="range" id="sVol" min="0" max="1" step="0.05" value="${S.set.vol}"></div>
  <div class="set"><label for="sMus">Music</label><input type="range" id="sMus" min="0" max="1" step="0.05" value="${S.set.music}"></div>
  <div class="set"><label>Music while running</label><div>${chips('style', [['fm', 'Hymns'], ['chill', 'Lo-fi worship'], ['off', 'Off']])}</div></div>
  <div class="set"><label>Graphics</label><div>${chips('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']])}</div></div>
  <div class="set"><label>Camera shake</label><div>${chips('shake', [[true, 'On'], [false, 'Off']])}</div></div>
  <div class="set"><label>Swipe hints</label><div>${chips('hints', [[true, 'On'], [false, 'Off']])}</div></div>
  <div class="set"><label>Vibration</label><div>${chips('vibe', [[true, 'On'], [false, 'Off']])}</div></div>
  <div class="set"><label>Controls</label><div>${chips('pad', [[false, 'Swipe'], [true, 'Buttons']])}</div></div>
  <div class="set"><label>Read verses aloud</label><div>${chips('speak', [[false, 'Off'], [true, 'On']])}</div></div>
  <div class="set"><label>Text size</label><div>${chips('text', [['normal', 'Normal'], ['large', 'Large']])}</div></div>
  <div class="set"><label>Motion</label><div>${chips('motion', [['full', 'Full'], ['reduced', 'Reduced']])}</div></div>
  ${state === 'menu' ? '<div class="btns"><button class="btn ghost" id="toSave">💾 Save & transfer</button></div>' : ''}`, [{ label: 'Done', fn: () => { if (state === 'paused') pauseMenu(); } }]);
  if ($('toSave')) $('toSave').onclick = () => { sfx('click'); saveMenu(); };
  $('sVol').oninput = e => { S.set.vol = +e.target.value; if (master) master.gain.value = S.set.vol; save(); };
  $('sMus').oninput = e => { S.set.music = +e.target.value; duckMusic(false); save(); };
  $('card').querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const k = b.dataset.s; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false;
    S.set[k] = v; if (k === 'hints' && v) S.hints = {}; save(); sfx('click');
    if (k === 'quality') applyQuality(); if (k === 'text') document.body.classList.toggle('bigtext', v === 'large'); if (k === 'style') { setMusic(state === 'menu' ? 'menu' : 'run'); playSong(curTheme); }
    settingsMenu();
  });
}
function helpMenu() {
  modal(`<h2>How to play</h2><ul class="help">
  <li><b>Swipe left or right</b> to change path. Keyboard: ← → or A D. Prefer buttons? Choose <b>Controls: Buttons</b> in Settings.</li>
  <li>🙌 Praise works differently in each world: soar at the Red Sea, call down manna in the Wilderness, and at Jericho a great shout brings down every sin ahead!</li>
  <li>🐑 Adopt a <b>companion</b> on the My runner screen: a lamb gathers manna from the next lane, a donkey carries extra manna home, and a dove fills your Spirit meter faster.</li>
  <li>🍞 Caught? You can spend manna to <b>Save me</b> and keep running. It costs more each time in the same run.</li>
  <li>📖 <b>Story</b> has six short chapters, each read aloud, with a goal, an ending and up to three stars. You can always get up and carry on.</li>
  <li>👑 <b>Leaders</b> is a private leaderboard for your family or church group. Start a group and share its code.</li>
  <li>🧸 <b>Little ones</b> mode is very gentle: slow, few obstacles, corners turn by themselves, and you can stumble four times.</li>
  <li>📖 Try the <b>Bible Quiz</b> on the menu: 5 questions a round, 🍞 5 manna for each right answer (3 paid rounds a day).</li>
  <li>🔊 Turn on <b>Read verses aloud</b> in Settings, tap the verse of the day, or tap 🔊 Listen after a run to hear the Scripture.</li>
  ${XMAS ? '<li>⭐ <b>Christmas in Bethlehem:</b> choose the Bethlehem world on the menu. Follow the star and bring gold, frankincense and myrrh to the King!</li>' : ''}
  <li>🌊 → 🏜️ → 🏞️ → 🧱 Every 1,500 m you turn a corner into a new world: the <b>Red Sea</b>, the <b>Wilderness</b> (follow the pillar of cloud, look out for extra manna, and keep going through the sandstorms), the <b>Jordan River</b> (where the ark of the covenant waits) and <b>Jericho</b>. Once you've reached a world you can start there.</li>
  <li><b>Swipe up</b> to jump over rocks and pools. Keyboard: ↑, W or Space.</li>
  <li><b>Swipe down</b> to slide under coral arches. Keyboard: ↓ or S.</li>
  <li>When the sea <b>turns a corner</b>, swipe that way to turn. A golden arrow on the wall shows the way.</li>
  <li>Every obstacle is a <b>sin</b>. Leap over LIES and GOSSIP, duck under PRIDE and ANGER, and go round STEALING and GREED.</li>
  <li>🚫 Shiny <b>temptations</b> (idols, the forbidden fruit, love of money) cost you manna and make you stumble. Stay away!</li>
  <li>⚔️ Collect the <b>armour of God</b>: Belt of Truth, Breastplate of Righteousness, Gospel Shoes, Shield of Faith, Helmet of Salvation and Sword of the Spirit. Put on all six in one run for the whole armour of God!</li>
  <li>✝️ <b>Grace</b> doubles your manna. 🕊️ The <b>Holy Spirit</b> fills your Spirit meter. Each time you praise you receive a <b>gift of the Spirit</b> for your Journal.</li>
  <li>🌊 <b>Moses' Rod</b> parts the path and pushes every sin to the sides. 🎯 <b>David's Sling</b> knocks sins down, ☀️ <b>Joshua's Long Day</b> slows everything, 🔥 the <b>Chariot of Fire</b> bursts through, 🏺 the <b>Jar</b> pours out manna and 🪔 the <b>Lamp</b> lights the safest path.</li>
  <li><b>Stumble twice</b> in a row and Pharaoh's chariots catch you (three times on Easy).</li>
  <li>🔥 Every sin you overcome builds your <b>faith streak</b>. Every 10 in a row raises your points, up to ×3. A stumble or a temptation breaks it.</li>
  <li>Choose <b>Easy</b>, <b>Normal</b> or <b>Hard</b> on the menu. Hard scores ×1.5. 🦅 <b>Head start</b> costs 100 manna and launches you on eagles' wings.</li>
  <li>🙌 Manna fills your <b>Spirit meter</b>. When it glows, tap 🙌 (or press E) to praise and soar on eagles' wings.</li>
  <li>🐍 The serpent slithers across the path and FEAR rolls towards you. Jump them!</li>
  <li>🎯 Finish all three <b>missions</b> to level up and raise your score multiplier.</li>
  <li>🍞 Manna you gather is saved. Spend it on the <b>Fruit of the Spirit</b> for new abilities.</li>
  <li>📜 Look for 12 hidden <b>scrolls</b> of Scripture, and check <b>Daily</b> for a challenge and a gift.</li>
  <li>The longer you run, the closer the morning watch. Can you reach sunrise?</li></ul>
  <p class="small" style="margin-top:12px">Scripture quotations: King James Version. Built with Three.js. Narration: “Cori”, a computer voice made from public-domain LibriVox recordings. Hymns: public-domain tunes played with the GeneralUser GS sound bank by S. Christian Collins.</p>`, [{ label: 'Got it' }, { label: '▶ Play the tutorial again', ghost: true, fn: () => { S.tutAgain = true; S.tutDone = false; save(); if (state === 'menu') { newRun(); startRun(); } } }]);
}
function saveMenu() {
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  modal(`<h2>Save & transfer</h2><p class="small">Your progress saves on this device by itself. To move it to another phone or computer, copy this code and paste it there.</p>
  <textarea id="code" readonly>${code}</textarea><div class="btns"><button class="btn ghost" id="cp">📋 Copy code</button></div>
  <p class="small" style="margin-top:12px">Paste a code from another device:</p><textarea id="paste" placeholder="Paste your save code here"></textarea>
  <div class="btns"><button class="btn ghost" id="ld">Load this code</button></div><p class="small" id="saveMsg"></p>`, [back]);
  $('cp').onclick = () => { const t = $('code'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => $('saveMsg').textContent = 'Copied!').catch(() => { try { document.execCommand('copy'); $('saveMsg').textContent = 'Copied!'; } catch (e) { $('saveMsg').textContent = 'Select the code above and copy it.'; } }); };
  $('ld').onclick = () => {
    try { const o = JSON.parse(decodeURIComponent(escape(atob($('paste').value.trim())))); if (!o || o.v !== 2) throw 0; localStorage.setItem(keyFor(PL.cur), JSON.stringify(o)); S = load(); buildHero(); buildPet(); newRun(); renderMenu(); $('saveMsg').textContent = 'Progress loaded!'; }
    catch (e) { $('saveMsg').textContent = "That code didn't work. Check you copied all of it."; }
  };
}
function pauseMenu() {
  modal(`<h2>Paused</h2><blockquote>“They shall run, and not be weary; and they shall walk, and not faint.”<cite>Isaiah 40:31 (KJV)</cite></blockquote>`,
    [{ label: '▶ Resume', fn: resumeRun }, { label: '↻ Restart', ghost: true, fn: () => { bankPartial(); newRun(); state = 'menu'; startRun(); } }, { label: '⚙️ Settings', ghost: true, keep: true, fn: settingsMenu }, { label: 'Quit to menu', ghost: true, fn: () => { bankPartial(); toMenu(); } }]);
}
function bankPartial() { if (R && R.manna) { S.bank += R.manna; S.stats.manna += R.manna; save(); } }
let reviveTimer = null;
function offerRevive() {
  if (story) return storyFail();
  const faithOK = has('faith') && !R.revived, cost = 50 * 2 ** (R.saves || 0), mannaOK = S.bank + R.manna >= cost;
  if (faithOK || mannaOK) {
    let n = 6;
    const btns = [];
    if (faithOK) btns.push({ label: '🙏 Rise again (free)', fn: () => { clearInterval(reviveTimer); revive('faith'); } });
    if (mannaOK) btns.push({ label: `🍞 Save me · ${cost}`, ghost: faithOK, fn: () => { clearInterval(reviveTimer); const take = Math.min(R.manna, cost); R.manna -= take; S.bank -= cost - take; R.saves = (R.saves || 0) + 1; save(); revive('manna'); } });
    btns.push({ label: 'No thanks', ghost: true, fn: () => { clearInterval(reviveTimer); finishRun(); } });
    modal(`<h2>Rise again?</h2><blockquote>“For a just man falleth seven times, and riseth up again.”<cite>Proverbs 24:16 (KJV)</cite></blockquote>
    <p class="small">${faithOK ? 'Faithfulness lets you rise again once per run. ' : ''}${mannaOK ? `${faithOK ? 'Or spend' : 'Spend'} ${cost} manna to keep running (you have ${fmt(S.bank + R.manna)}).` : ''} <b id="rvN">${n}</b></p>`, btns);
    clearInterval(reviveTimer);
    reviveTimer = setInterval(() => { n--; const el = $('rvN'); if (el) el.textContent = n; if (n <= 0) { clearInterval(reviveTimer); closeModal(); finishRun(); } }, 1000);
  } else finishRun();
}
function gameOver(newBest, chDone, lvlUp) {
  quietRumble(); $('praiseBtn').classList.add('hide'); $('pad').classList.add('hide');
  $('hud').classList.add('hide'); $('powers').innerHTML = ''; $('vignette').style.opacity = 0;
  const v = pick(OVER_VERSES), ch = challenge();
  const achs = R.newAch.map(id => ACH.find(a => a.id === id)).filter(Boolean);
  const prog = Math.min(1, R[ch.k] / ch.g);
  modal(`<h2>${crashed ? 'You ran into the sea wall!' : 'The chariots caught up!'}</h2>${S.name ? `<p class="small" style="margin-top:-4px">Well run, ${esc(S.name)}!</p>` : ''}
  <p class="small">${newBest ? '🏆 <b style="color:var(--gold)">New best score!</b>' : 'Best: ' + fmt(S.best)}</p>
  <div class="stats"><div><b>${fmt(R.score)}</b><small>Score</small></div><div><b>${fmt(R.dist)}</b><small>Metres</small></div><div><b>${R.manna}${R.donkey ? `<span style="font-size:14px;color:var(--gold)"> +${R.donkey}🫏</span>` : ''}</b><small>Manna saved</small></div></div>
  <p class="small hide" id="rankLine" style="color:var(--gold);font-weight:900;margin:0"></p>
  <p class="small" style="margin:0">${D().n} · best faith streak 🔥 ${R.bestStreak}</p>
  <div class="stats"><div><b>${R.sins}</b><small>Sins overcome</small></div><div><b>${R.armor.length}/6</b><small>Armour</small></div><div><b>${R.tempted}</b><small>Temptations touched</small></div></div>
  ${R.gift !== null ? `<div class="item own"><div class="e">🎁</div><div class="tx"><b>Gift of the Spirit: ${GIFTS[R.gift].t}</b><span>${GIFTS[R.gift].d}</span></div></div>` : ''}
  ${achs.length ? `<div class="list">${achs.map(a => `<div class="item own"><div class="e">${a.e}</div><div class="tx"><b>${a.n}</b><span>${a.d}</span></div></div>`).join('')}</div>` : ''}
  ${R.mDone.length ? `<div class="list" style="margin-top:8px">${R.mDone.map(d => `<div class="item own"><div class="e">✅</div><div class="tx"><b>Mission complete</b><span>${d}</span></div></div>`).join('')}</div>` : ''}
  ${lvlUp ? `<div class="item own" style="margin-top:8px"><div class="e">⭐</div><div class="tx"><b>Level ${S.mlevel}! Score multiplier ×${mult()}</b><span>Three new missions are waiting.</span></div></div>` : `<p class="small" style="margin:10px 0 0">Missions: ${S.mdone.length} of 3 done at level ${S.mlevel} (×${mult()})</p>`}
  ${R.scroll !== null ? `<div class="item own" style="margin-top:8px"><div class="e">📜</div><div class="tx"><b>Scroll found: ${SCROLLS[R.scroll].t}</b><span>Read it in your Scroll Journal.</span></div></div>` : ''}
  <div class="item ${S.daily.done === todayStr() ? 'own' : ''}" style="margin-top:8px"><div class="e">🎯</div><div class="tx"><b>${chDone ? 'Daily challenge complete! +' + DAILY_REWARD + ' manna' : 'Daily: ' + ch.d}</b><div class="prog"><div style="width:${(S.daily.done === todayStr() ? 1 : prog) * 100}%"></div></div></div></div>
  ${(() => { const nf = FRUITS.find(f => !has(f.id) && S.bank >= f.cost); return nf ? `<div class="item" style="margin-top:8px"><div class="e">🍇</div><div class="tx"><b>You can grow ${nf.name}!</b><span>You have 🍞 ${fmt(S.bank)}. Open Fruit on the menu.</span></div></div>` : ''; })()}
  ${R.unlocked.map(w => `<div class="item own" style="margin-top:8px"><div class="e">🔓</div><div class="tx"><b>${WORLD_INFO[w].e} ${WORLD_INFO[w].n} unlocked</b><span>You can now start your runs there.</span></div></div>`).join('')}
  ${R.verses.length ? `<p class="small" style="margin:14px 0 0"><b>📖 Scripture from your run</b> <button class="chip" id="listenBtn">🔊 Listen</button></p>${R.verses.slice(-4).map(x => `<blockquote>“${x[0]}”<cite>${x[1]} (KJV)</cite></blockquote>`).join('')}` : `<blockquote>“${v[0]}”<cite>${v[1]} (KJV)</cite></blockquote>`}`,
  [{ label: '↻ Run again', fn: () => { newRun(); state = 'menu'; startRun(); } }, { label: '📤 Share', ghost: true, keep: true, fn: shareRun }, { label: '👤 Change runner', ghost: true, fn: () => { toMenu(); openCreator(); } }, { label: 'Menu', ghost: true, fn: toMenu }]);
  if ($('listenBtn')) $('listenBtn').onclick = () => sayVerses(R.verses.slice(-4));
}

function shareRun() {
  const url = /github\.io$/.test(location.hostname) ? location.origin + location.pathname : 'https://mrakanni.github.io/red-sea-run/';
  const text = `I ran ${fmt(R.dist)} m and scored ${fmt(R.score)} in Red Sea Run, leaping over sin and putting on the armour of God! 🌊🏃 Can you beat me?`;
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(text + ' ' + url) : Promise.reject())
    .then(() => toast('📋 Copied! Paste it to share your score.')).catch(() => toast('Sharing is not available here'));
  try { if (navigator.share) navigator.share({ title: 'Red Sea Run', text, url }).catch(e => { if (e && e.name !== 'AbortError') copy(); }); else copy(); } catch (e) { copy(); }
}
function playersMenu() {
  const rows = PL.list.map((pl, i) => {
    let best = 0; try { best = (JSON.parse(localStorage.getItem(keyFor(pl.id)) || '{}').best) || 0; } catch (e) { best = 0; }
    const me = pl.id === PL.cur;
    return `<div class="item ${me ? 'own' : ''}"><div class="e">${['🧒', '👧', '👦', '👩', '👨', '🧓'][i % 6]}</div><div class="tx"><b>${esc(pl.name || 'Player ' + (i + 1))}</b><span>Best ${fmt(best)}${me ? ' · playing now' : ''}</span></div>${me ? '' : `<button class="chip on" data-pl="${pl.id}">Play</button><button class="chip" data-del="${pl.id}" aria-label="Remove">🗑</button>`}</div>`;
  }).join('');
  modal(`<h2>Players</h2><p class="small">Each player keeps their own runner, manna, fruit, trophies and progress. Great for brothers and sisters!</p><div class="list">${rows}</div>
  ${PL.list.length < 6 ? `<label class="fld" style="margin-top:12px">New player's name<input id="newPl" maxlength="14" placeholder="Name"></label><div class="btns"><button class="btn ghost" id="addPl">＋ Add player</button></div>` : ''}`, [back]);
  $('card').querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { switchPlayer(b.dataset.pl); closeModal(); toast(`👋 Hello, ${S.name || 'friend'}!`); });
  $('card').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Remove?'; return; }
    PL.list = PL.list.filter(x => x.id !== b.dataset.del); try { localStorage.removeItem(keyFor(b.dataset.del)); } catch (e) { /* ignore */ } savePlayers(); playersMenu();
  });
  if ($('addPl')) $('addPl').onclick = () => {
    const name = ($('newPl').value || '').trim().slice(0, 14); if (!name) { $('newPl').focus(); return; }
    const id = 'p' + Date.now().toString(36); PL.list.push({ id, name }); savePlayers(); switchPlayer(id); S.name = name; save(); closeModal(); renderMenu(); openCreator();
  };
}
function switchPlayer(id) {
  PL.cur = id; savePlayers(); S = load();
  if (master) master.gain.value = S.set.vol; if (music) music.setVolume(S.set.music);
  document.body.classList.toggle('bigtext', S.set.text === 'large');
  buildHero(); buildPet(); newRun(); renderMenu();
  const gift = dailyGift(); if (gift) setTimeout(() => toast(`🎁 Daily gift: +${gift} manna`, 'ach', 3000), 600);
}
/* ---------- story chapters ---------- */
const goalAt = () => story.goal.k === 'dist' ? Math.floor(R.dist) : story.goal.k === 'manna' ? R.manna : R.tok;
const chOpen = i => i === 0 || !!S.story[CHAPTERS[i - 1].id] || (XMAS && CHAPTERS[i].id === 'c6');
const starsOf = n => '⭐'.repeat(n) + '<span style="opacity:.25;filter:grayscale(1)">' + '⭐'.repeat(3 - n) + '</span>';
const plain = new THREE.Mesh(new THREE.CircleGeometry(300, 40), MAT.desert); plain.rotation.x = -Math.PI / 2; plain.visible = false; scene.add(plain);
function storyMenu() {
  const rows = CHAPTERS.map((c, i) => { const n = S.story[c.id] || 0, open = chOpen(i);
    return `<button class="item chap ${n ? 'own' : ''} ${open ? '' : 'lock'}" data-ch="${i}" ${open ? '' : 'disabled'}><div class="e">${open ? c.e : '🔒'}</div><div class="tx"><b>${i + 1}. ${c.n}</b><span>${open ? c.goal.t : 'Finish the chapter before this one'}</span><br><small>${n ? starsOf(n) : open ? c.ref : ''}</small></div></button>`; }).join('');
  modal(`<h2>Story</h2><p class="small">Six short chapters, from the Red Sea to Bethlehem. Each one is read aloud, with a goal and an ending.</p><div class="list">${rows}</div>`, [back]);
  $('card').querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { sfx('click'); chapterIntro(+b.dataset.ch); });
}
const sayStory = (c, part) => narr.say([{ key: 'S' + c.id + part }], part === 'i' ? c.intro : c.end);
function chapterIntro(i) {
  const c = CHAPTERS[i];
  modal(`<div class="chapE">${c.e}</div><h2>${c.n}</h2><p class="small">Chapter ${i + 1} · ${c.ref} <button class="chip" id="chSay">🔊</button></p>
  <p class="tale">${c.intro}</p><div class="item own"><div class="e">${c.goal.e}</div><div class="tx"><b>${c.goal.t}</b><span>${D().n} · ⭐ finish · ⭐ don't get caught · ⭐ touch no temptation</span></div></div>`,
  [{ label: '▶ Start', fn: () => startStory(c) }, { label: 'Chapters', ghost: true, keep: true, fn: () => { narr.stop(); if (state !== 'menu') toMenu(); storyMenu(); } }]);
  $('chSay').onclick = () => sayStory(c, 'i'); sayStory(c, 'i');
}
function startStory(c) { story = c; state = 'menu'; newRun(); startRun(); }
function storyFail() {
  modal(`<h2>Get back up!</h2><blockquote>“For a just man falleth seven times, and riseth up again.”<cite>Proverbs 24:16 (KJV)</cite></blockquote><p class="small">${story.goal.e} ${fmt(Math.min(story.goal.n, goalAt()))} of ${story.goal.n}${story.goal.k === 'dist' ? ' m' : ''} so far. You can carry on from here.</p>`,
    [{ label: '🙏 Keep going', fn: () => revive('story') }, { label: '↻ Start again', ghost: true, fn: () => { bankPartial(); startStory(story); } }, { label: 'Menu', ghost: true, fn: () => { bankPartial(); toMenu(); } }]);
}
function winStory() {
  const p = pieces[cur], w = story.world; state = 'won'; wonT = 0; wonShown = false;
  clearX(); shieldT = swordT = beltT = breastT = shoesT = graceT = fullT = magnetT = eagleT = stumbleT = headT = stormT = 0; sliding = false; vy = 0; chaseD = chaseTarget = 60; timeScale = tsTarget = 1;
  for (const id of ['hint', 'praiseBtn', 'pad', 'banner']) if (id === 'banner') $(id).classList.remove('show'); else $(id).classList.add('hide');
  hudT = 0; hud(); $('powers').innerHTML = ''; $('toasts').innerHTML = ''; $('vignette').style.opacity = 0; quietRumble();
  for (const pc of pieces) for (const it of pc.items) if (pc !== p || (it.s > s - 16 && it.s < s + 16)) { it.dead = true; it.obj.visible = false; }
  lane = 1; sfx('praise'); vib([40, 40, 80]); fx.confetti(playerRoot.position.x, playerRoot.position.z);
  if (w === 'sea') { sfx('splash'); shake = 0.4; }
  else if (w === 'jordan') { addArk(p, s - 3.5); for (let i = 0; i < 12; i++) { const r = i < 6 ? 0 : i < 10 ? 1 : 2, m = new THREE.Mesh(GEO.rock, MAT.memorial); m.scale.set(0.62, 0.5, 0.6); m.position.set(-2.1 + [i, i - 6, i - 10][r] * 0.42 - [1.05, 0.63, 0.21][r], 0.25 + r * 0.45, -(s - 2.5) + rand(-0.12, 0.12)); m.rotation.y = i; m.castShadow = true; p.group.add(m); } }
  else if (w === 'jericho') { sfx('shofar'); plain.visible = true; plain.position.set(playerRoot.position.x, -0.07, playerRoot.position.z); }
  else if (w === 'bethlehem') { if (p.moses) { p.humans.push(p.moses); p.moses = null; } addNativity(p, s, 0.9); lane = 2; }
  else if (story.tempt) for (const sd of [-1, 1]) { const t = new THREE.Mesh(roundedBox(0.75, 1.15, 0.14, 0.12, 3), MAT.memorial); t.position.set(1.9 + sd * 0.42, 0.75, -(s - 1.6)); t.rotation.set(-0.12, 0, -sd * 0.03); t.castShadow = true; p.group.add(t); }
}
function updateWon(dt) {
  wonT += dt; py = Math.max(0, py - dt * 7); px += (LANES[lane] - px) * Math.min(1, dt * 6);
  const p = pieces[cur];
  if (story.world === 'jericho' && wonT > 1.1 && wonT < 3.9) { // "the wall fell down flat"
    shake = 0.35; for (const pc of pieces) for (const c of pc.group.children) if (!c.userData.keep) c.position.y -= dt * 7.5;
    if (Math.random() < 0.5) fx.dust(playerRoot.position.x + rand(-5, 5), playerRoot.position.z + rand(-9, 3));
    if (Math.random() < 0.12) sfx('smash');
  }
  if (story.id === 'c2' && wonT < 4 && Math.random() < dt * 7) { const m = makeManna(); m.position.y = rand(6, 9); addItem(p, m, 'manna', 'manna', ri(3), s + rand(-7, 2), { baseY: 0.12, fall: true }); m.position.x = rand(-3, 3); }
  if (wonT > (story.world === 'jericho' ? 5 : 3.6) && !wonShown) { wonShown = true; storyEnd(); }
}
function storyEnd() {
  const c = story, i = CHAPTERS.indexOf(c), n = 1 + (R.falls === 0 ? 1 : 0) + (R.tempted === 0 ? 1 : 0), first = !S.story[c.id], prize = first ? 100 : 20;
  R.score = score(); S.story[c.id] = Math.max(S.story[c.id] || 0, n); S.bank += R.manna + prize; S.stats.runs++; S.stats.manna += R.manna; S.stats.dist += R.dist;
  if (WORLDS.includes(c.world) && !S.worlds.includes(c.world)) S.worlds.push(c.world);
  checkAch(); save(); $('hud').classList.add('hide'); const next = CHAPTERS[i + 1];
  modal(`<h2>${c.n}</h2><div class="chapS">${starsOf(n)}</div><p class="tale">${c.end} <button class="chip" id="chSay">🔊</button></p>
  <blockquote>“${c.v[0]}”<cite>${c.v[1]} (KJV)</cite></blockquote><p class="small">🍞 ${R.manna} manna saved, and ${prize} more for finishing${next ? '' : '. You have finished the whole story!'}</p>`,
  [...(next ? [{ label: `Next: ${next.e} ${next.n}`, keep: true, fn: () => { narr.stop(); chapterIntro(i + 1); } }] : []), { label: '↻ Again', ghost: !!next, fn: () => startStory(c) }, { label: 'Menu', ghost: true, fn: toMenu }]);
  const tell = () => narr.say([{ key: 'S' + c.id + 'e' }, { key: c.v.join('|') }], `${c.end} ${c.v[0]}`);
  $('chSay').onclick = tell; tell();
}

/* ---------- group leaderboard ---------- */
let boardTab = 'week';
const boardWhy = e => e && e.status === 403 ? 'The leaderboard is not switched on yet. The game owner needs to add its Firebase rule.' : e && e.status ? 'The leaderboard had a problem. Please try again later.' : 'No connection to the leaderboard. Check the internet and try again.';
function boardRow() { const b = S.board, w = Board.weekKey(); if (b.week !== w) { b.week = w; b.wbest = 0; } return { pid: b.pid, nick: b.nick, best: S.best, dist: S.bestDist, week: b.week, wbest: Math.min(b.wbest, S.best) }; }
async function postScore() {
  if (!S.board) return; const run = R, code = S.board.code, row = boardRow();
  if (run.score > row.wbest) { S.board.wbest = row.wbest = run.score; save(); }
  try {
    await Board.put(code, row); const all = await Board.list(code), me = all.filter(x => x.week === row.week && x.wbest > row.wbest).length + 1, el = $('rankLine');
    if (el && run === R && state === 'over') { el.textContent = `👑 You are number ${me} of ${all.length} in your group this week`; el.classList.remove('hide'); }
  } catch (e) { /* offline: the score goes up after the next run */ }
}
function leadersMenu(prefill = '') {
  if (S.board) return boardShow();
  let nick = Board.newNick();
  modal(`<h2>Leaderboard</h2><p class="small">Race your family, friends or church group. Everybody who has the group code sees the same board.</p>
  <div class="item own"><div class="e" id="nkE">${Board.nickIcon(nick)}</div><div class="tx"><span>Your name on the board</span><b id="nk">${nick}</b></div><button class="chip" id="nkNew">🎲 Change</button></div>
  <label class="fld" style="margin-top:12px">Have a group code?<input id="gc" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="ABCD-2345" value="${prefill ? Board.showCode(prefill) : ''}"></label>
  <div class="btns"><button class="btn" id="gJoin">Join group</button><button class="btn ghost" id="gNew">＋ Start a new group</button></div><p class="small" id="gMsg" style="margin-top:8px"></p>
  <p class="small">For grown-ups: only the made-up name above and the scores are shared. The board is private to people with the code.</p>`, [back]);
  $('nkNew').onclick = () => { nick = Board.newNick(); $('nk').textContent = nick; $('nkE').textContent = Board.nickIcon(nick); sfx('click'); };
  let busy = false;
  const go = async (code, fresh) => {
    if (busy) return; busy = true; $('gMsg').textContent = 'Connecting…';
    try {
      const all = await Board.list(code);
      if (!fresh && !all.length) { $('gMsg').textContent = 'No group has that code yet. Check it and try again.'; busy = false; return; }
      for (let k = 0; k < 40 && all.some(x => x.nick === nick); k++) nick = Board.newNick();
      S.board = { code, pid: Board.newId(), nick, week: Board.weekKey(), wbest: 0 };
      try { await Board.put(code, boardRow()); } catch (e) { S.board = null; throw e; }
      save(); if ($('gMsg')) boardShow();
    } catch (e) { busy = false; if ($('gMsg')) $('gMsg').textContent = boardWhy(e); }
  };
  $('gJoin').onclick = () => { const c = Board.cleanCode($('gc').value); if (c.length !== 8) { $('gMsg').textContent = 'A group code has 8 letters and numbers.'; return; } go(c, false); };
  $('gNew').onclick = () => go(Board.newCode(), true);
}
async function boardShow() {
  const b = S.board; boardRow();
  modal(`<h2>Leaderboard</h2><p class="small">Group code <b style="color:var(--gold);font-size:18px;letter-spacing:.06em">${Board.showCode(b.code)}</b></p>
  <div style="text-align:center"><button class="chip" data-tab="week">This week</button><button class="chip" data-tab="best">All time</button></div>
  <div class="list" id="bl" style="margin-top:10px"><p class="small">Loading…</p></div>
  <div class="btns"><button class="btn" id="gInv">📤 Invite</button><button class="btn ghost" id="gOut">Leave group</button></div>`, [back]);
  let all = null, sure = false;
  const draw = () => {
    if (!$('bl')) return;
    $('card').querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === boardTab)); if (!all) return;
    const wk = Board.weekKey(), val = x => boardTab === 'week' ? (x.week === wk ? x.wbest : 0) : x.best, rows = all.slice().sort((p, q) => val(q) - val(p));
    $('bl').innerHTML = rows.map((x, i) => `<div class="item ${x.id === b.pid ? 'own' : ''}"><div class="e">${['🥇', '🥈', '🥉'][i] || i + 1}</div><div class="tx"><b>${Board.nickIcon(x.nick)} ${esc(x.nick)}${x.id === b.pid ? ' (you)' : ''}</b><span>${boardTab === 'best' ? `Furthest run ${fmt(x.dist)} m` : val(x) ? 'Best this week' : 'No run yet this week'}</span></div><b>${fmt(val(x))}</b></div>`).join('');
  };
  $('card').querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { boardTab = x.dataset.tab; sfx('click'); draw(); }); draw();
  $('gInv').onclick = () => { const url = `https://mrakanni.github.io/red-sea-run/#join-${b.code}`, text = `Join my Red Sea Run group! Code: ${Board.showCode(b.code)}`; const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(text + ' ' + url) : Promise.reject()).then(() => toast('📋 Invitation copied')).catch(() => toast('Share the code: ' + Board.showCode(b.code))); if (navigator.share) navigator.share({ title: 'Red Sea Run', text, url }).catch(e => { if (e && e.name !== 'AbortError') copy(); }); else copy(); };
  $('gOut').onclick = async () => { if (!sure) { sure = true; $('gOut').textContent = 'Tap again to leave'; return; } try { await Board.remove(b.code, b.pid); } catch (e) { toast(boardWhy(e)); return; } S.board = null; save(); closeModal(); toast('You left the group'); };
  try { all = await Board.list(b.code); draw(); } catch (e) { if ($('bl')) $('bl').innerHTML = `<p class="small">${boardWhy(e)}</p>`; }
}
/* ---------- Bible quiz: learn the stories, earn manna ---------- */
const QUIZ = [
  ['Who led the Israelites out of Egypt?', 'Moses', ['Aaron', 'David', 'Noah'], 'Exodus 3:10'],
  ['What did God part so the Israelites could cross on dry ground?', 'The Red Sea', ['The River Nile', 'The Dead Sea', 'The Sea of Galilee'], 'Exodus 14:21'],
  ['What did Moses stretch out over the sea?', 'His hand, holding his rod', ['A sword', 'A flag', 'A trumpet'], 'Exodus 14:16'],
  ['What led Israel by night in the wilderness?', 'A pillar of fire', ['A bright moon', 'A lamp', 'A rainbow'], 'Exodus 13:21'],
  ['What led Israel by day in the wilderness?', 'A pillar of cloud', ['A flock of birds', 'A map', 'The sun'], 'Exodus 13:21'],
  ['What bread did God send from heaven in the wilderness?', 'Manna', ['Pancakes', 'Loaves from Egypt', 'Figs'], 'Exodus 16:15'],
  ['What did Moses strike to bring out water for the people?', 'A rock', ['A tree', 'The ground', 'A well'], 'Exodus 17:6'],
  ['At Elim there were twelve wells of water and how many palm trees?', 'Seventy', ['Seven', 'Twelve', 'Forty'], 'Exodus 15:27'],
  ['Who was Moses’ sister who sang and danced with a timbrel?', 'Miriam', ['Deborah', 'Ruth', 'Rahab'], 'Exodus 15:20'],
  ['What did the people make while Moses was up the mountain?', 'A golden calf', ['A boat', 'A tower', 'A tent'], 'Exodus 32:4'],
  ['On which mountain did God give the Ten Commandments?', 'Mount Sinai', ['Mount Carmel', 'Mount Zion', 'Mount Ararat'], 'Exodus 19:20'],
  ['How many commandments did God give Moses?', 'Ten', ['Seven', 'Twelve', 'Three'], 'Exodus 34:28'],
  ['How many years did Israel wander in the wilderness?', 'Forty', ['Seven', 'Twelve', 'One hundred'], 'Deuteronomy 8:2'],
  ['Who led Israel into the Promised Land after Moses?', 'Joshua', ['Caleb', 'Samuel', 'Gideon'], 'Joshua 1:2'],
  ['Which river did Israel cross into the Promised Land?', 'The Jordan', ['The Euphrates', 'The Nile', 'The Tigris'], 'Joshua 3:17'],
  ['Who carried the ark of the covenant into the river Jordan?', 'The priests', ['The soldiers', 'The children', 'The kings'], 'Joshua 3:15'],
  ['How many stones were taken out of the Jordan as a memorial?', 'Twelve', ['Seven', 'Three', 'Forty'], 'Joshua 4:3'],
  ['How many days did Israel march around Jericho?', 'Seven', ['Three', 'Forty', 'Twelve'], 'Joshua 6:15'],
  ['What happened when the people shouted at Jericho?', 'The wall fell down flat', ['It started to rain', 'The gates opened', 'An earthquake split the city'], 'Joshua 6:20'],
  ['What did Rahab tie in her window?', 'A scarlet cord', ['A white flag', 'A lamp', 'A golden ring'], 'Joshua 2:18'],
  ['In which town was Jesus born?', 'Bethlehem', ['Nazareth', 'Jerusalem', 'Jericho'], 'Luke 2:4-7'],
  ['Where did Mary lay baby Jesus?', 'In a manger', ['In a cradle', 'In a palace', 'In a boat'], 'Luke 2:7'],
  ['Who told the shepherds that Jesus was born?', 'An angel of the Lord', ['A king', 'The wise men', 'A priest'], 'Luke 2:9-11'],
  ['What did the wise men follow to find Jesus?', 'A star', ['A river', 'A shepherd', 'A cloud'], 'Matthew 2:9'],
  ['What gifts did the wise men bring?', 'Gold, frankincense and myrrh', ['Silver, bread and wine', 'Sheep, goats and doves', 'Robes, rings and shoes'], 'Matthew 2:11'],
  ['What was the name of Jesus’ mother?', 'Mary', ['Martha', 'Elizabeth', 'Hannah'], 'Luke 1:30-31'],
  ['Joseph and Mary travelled to Bethlehem from which town?', 'Nazareth', ['Jerusalem', 'Capernaum', 'Jericho'], 'Luke 2:4'],
  ['In the armour of God, what is the sword of the Spirit?', 'The word of God', ['A real sword', 'Our thoughts', 'Our strength'], 'Ephesians 6:17'],
  ['The shield of faith quenches what?', 'The fiery darts of the wicked', ['Thirst', 'Fear of the dark', 'Fire in the house'], 'Ephesians 6:16'],
  ['In the armour of God, the belt (girdle) is made of what?', 'Truth', ['Gold', 'Leather', 'Peace'], 'Ephesians 6:14'],
  ['In the armour of God, the helmet is the helmet of what?', 'Salvation', ['Strength', 'Wisdom', 'Courage'], 'Ephesians 6:17'],
  ['In the armour of God, the breastplate is the breastplate of what?', 'Righteousness', ['Iron', 'Love', 'Hope'], 'Ephesians 6:14'],
  ['Which of these is NOT a fruit of the Spirit?', 'Anger', ['Love', 'Joy', 'Peace'], 'Galatians 5:22-23'],
  ['“Resist the devil, and he will…”', 'flee from you', ['fight you', 'follow you', 'laugh at you'], 'James 4:7'],
  ['“They shall mount up with wings as…”', 'eagles', ['doves', 'angels', 'sparrows'], 'Isaiah 40:31'],
  ['God told Moses to tell the people to go… what?', 'Forward', ['Back to Egypt', 'To sleep', 'Around the sea'], 'Exodus 14:15'],
  ['Who defeated the giant Goliath?', 'David', ['Saul', 'Samson', 'Joshua'], '1 Samuel 17:50'],
  ['Who was kept safe in the lions’ den?', 'Daniel', ['Jonah', 'Elijah', 'Joseph'], 'Daniel 6:22'],
  ['Which queen bravely saved her people?', 'Esther', ['Sheba', 'Jezebel', 'Ruth'], 'Esther 4:14'],
  ['Who said to Naomi, “whither thou goest, I will go”?', 'Ruth', ['Orpah', 'Miriam', 'Mary'], 'Ruth 1:16'],
];
const QUIZ_LEN = 5, QUIZ_PAY = 5, QUIZ_ROUNDS = 3;
function quizMenu() {
  const t = todayStr(); if (!S.quiz || S.quiz.day !== t) S.quiz = { day: t, rounds: 0 };
  const paid = S.quiz.rounds < QUIZ_ROUNDS;
  const qs = QUIZ.slice().sort(() => Math.random() - 0.5).slice(0, QUIZ_LEN);
  let i = 0, right = 0;
  const ask = () => {
    const [q, a, w, r] = qs[i], opts = [a, ...w].sort(() => Math.random() - 0.5);
    modal(`<h2>Bible Quiz</h2><p class="small">Question ${i + 1} of ${QUIZ_LEN} · ${paid ? `🍞 ${QUIZ_PAY} manna for each right answer` : 'Practice round (manna is paid for 3 rounds a day)'}</p>
    <p style="font-weight:900;font-size:19px;line-height:1.35;margin:6px 0 10px">${esc(q)} <button class="chip" id="qSay" aria-label="Read the question aloud">🔊</button></p>
    ${opts.map((o, k) => `<button class="qopt" data-o="${k}">${esc(o)}</button>`).join('')}<p class="small" id="qInfo" style="min-height:22px;margin-top:8px"></p>`, [{ label: 'Stop', ghost: true }]);
    $('qSay').onclick = () => narr.say([{ key: 'Q' + q, pick: [q, ...opts] }], `${q} ${opts.join('. ')}.`);
    $('card').querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      if ($('card').dataset.answered === String(i)) return; $('card').dataset.answered = String(i);
      const ok = opts[+b.dataset.o] === a; if (ok) right++;
      $('card').querySelectorAll('[data-o]').forEach(x => { if (opts[+x.dataset.o] === a) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); x.disabled = true; });
      sfx(ok ? 'ach' : 'stumble');
      $('qInfo').innerHTML = `${ok ? '✅ Well done!' : `The answer is <b>${esc(a)}</b>.`} <span style="color:var(--gold)">${r} (KJV)</span>`;
      const nb = document.createElement('button'); nb.className = 'btn'; nb.textContent = i + 1 < QUIZ_LEN ? 'Next ›' : 'Finish'; nb.style.cssText = 'display:block;margin:12px auto 0';
      nb.onclick = () => { i++; if (i < QUIZ_LEN) ask(); else finish(); }; $('qInfo').after(nb);
    });
  };
  const finish = () => {
    let won = 0;
    if (paid) { won = right * QUIZ_PAY + (right === QUIZ_LEN ? 10 : 0); S.bank += won; S.quiz.rounds++; }
    if (right === QUIZ_LEN) S.stats.quizPerfect = (S.stats.quizPerfect || 0) + 1;
    save(); checkAch(); renderMenu(); if (right >= 4) fx.confetti(playerRoot.position.x, playerRoot.position.z);
    modal(`<h2>${right === QUIZ_LEN ? 'Full marks! 🎉' : right >= 3 ? 'Well done!' : 'Good try!'}</h2>
    <div class="stats"><div><b>${right}/${QUIZ_LEN}</b><small>Right answers</small></div><div><b>🍞 ${won}</b><small>Manna earned</small></div><div><b>${Math.max(0, QUIZ_ROUNDS - S.quiz.rounds)}</b><small>Paid rounds left today</small></div></div>
    <blockquote>“Thy word have I hid in mine heart, that I might not sin against thee.”<cite>Psalm 119:11 (KJV)</cite></blockquote>`,
    [{ label: '↻ Another round', fn: quizMenu }, back]);
  };
  ask();
}
/* ---------- character creator ---------- */
let creatorOpen = false;
const CHX = (vals, key, L, names = {}) => vals.map(v => `<button class="chip ${String(L[key]) === String(v) ? 'on' : ''}" data-k="${key}" data-v="${v}">${names[v] || (String(v)[0].toUpperCase() + String(v).slice(1))}</button>`).join('');
const SWX = (cols, key, L) => cols.map(c => `<button class="sw ${L[key] === c ? 'on' : ''}" style="background:${c}" data-k="${key}" data-v="${c}" aria-label="${c}"></button>`).join('');
/* ready-made runners: Bible heroes and a few of today's kids */
const PRESETS = [
  { id: 'israelite', n: 'Israelite', e: '🧕', L: {} },
  { id: 'miriam', n: 'Miriam', e: '🥁', L: { body: 'f', skin: '#a86b3c', outfit: 'dress', dressCol: '#6a4c93', top: '#6a4c93', pattern: 'plain', hairStyle: 'wrap', wrapCol: '#e9c46a', hair: '#141010', earrings: true } },
  { id: 'joshua', n: 'Joshua', e: '🗡️', L: { body: 'm', skin: '#8d5524', outfit: 'robe', robeCol: '#c1121f', top: '#c1121f', hairStyle: 'short', hair: '#2b1a10', beard: true, beardCol: '#2b1a10' } },
  { id: 'deborah', n: 'Deborah', e: '🌴', L: { body: 'f', skin: '#6f4320', outfit: 'robe', robeCol: '#2a9d8f', top: '#2a9d8f', hairStyle: 'headcloth', clothCol: '#f5f5f5', earrings: true } },
  { id: 'david', n: 'Young David', e: '🪨', L: { body: 'm', skin: '#c68642', outfit: 'robe', robeCol: '#f3a712', top: '#f3a712', hairStyle: 'curly', hair: '#7a4a24', kid: true } },
  { id: 'ruth', n: 'Ruth', e: '🌾', L: { body: 'f', skin: '#d9a066', outfit: 'dress', dressCol: '#e4572e', top: '#e4572e', pattern: 'floral', hairStyle: 'long', hair: '#4a2c18' } },
  { id: 'esther', n: 'Queen Esther', e: '👑', L: { body: 'f', skin: '#a86b3c', outfit: 'dress', dressCol: '#1d3557', top: '#1d3557', pattern: 'kente', hairStyle: 'bun', hair: '#141010', earrings: true, cross: false } },
  { id: 'daniel', n: 'Daniel', e: '🦁', L: { body: 'm', skin: '#5a3518', outfit: 'robe', robeCol: '#1d3557', top: '#1d3557', hairStyle: 'fade', hair: '#141010' } },
  { id: 'boy', n: 'Today: boy', e: '🧢', L: { body: 'm', skin: '#6f4320', outfit: 'hoodie', top: '#3a86ff', bottom: '#2b2d42', hairStyle: 'fade', hair: '#141010', glasses: true, shoes: '#f2f2f2', cross: true } },
  { id: 'girl', n: 'Today: girl', e: '🎒', L: { body: 'f', skin: '#8d5524', outfit: 'dress', dressCol: '#ff8fab', top: '#ff8fab', pattern: 'ankara', hairStyle: 'braids', hair: '#141010', shoes: '#f2f2f2', earrings: true, cross: true, kid: true } },
];
const EYE_COLS = ['#3b2416', '#4a2e1a', '#6b4423', '#7a5a2a', '#3e6c8f', '#4f7a3a', '#5b6770'];
let creatorSpin = 0;
function openCreator() { creatorOpen = true; creatorSpin = 0; $('menu').classList.add('hide'); renderCreator(); $('creator').classList.remove('hide'); }
function closeCreator() { if (!creatorOpen) return; creatorOpen = false; $('creator').classList.add('hide'); if (state === 'menu') $('menu').classList.remove('hide'); save(); }
function renderCreator() {
  const L = look(), C = $('creator');
  const topKey = L.outfit === 'robe' ? 'robeCol' : L.outfit === 'dress' ? 'dressCol' : 'top';
  C.innerHTML = `<h2>Choose your runner</h2>
  <p style="text-align:center;font-size:13px;opacity:.8;margin:-4px 0 8px">Pick a character, then change anything you like. Drag the runner to spin them round.</p>
  <div class="grp"><span>Companion</span><div><button class="chip ${!S.pet ? 'on' : ''}" data-pet="">None</button>${Object.entries(PETS).map(([k, pt]) => S.pets.includes(k)
    ? `<button class="chip ${S.pet === k ? 'on' : ''}" data-pet="${k}">${pt.e} ${pt.n}</button>`
    : `<button class="chip" data-buy="${k}" ${S.bank < pt.cost ? 'disabled' : ''}>${pt.e} ${pt.n} · 🍞${pt.cost}</button>`).join('')}</div>
    <small style="opacity:.8">${S.pet ? PETS[S.pet].e + ' ' + PETS[S.pet].d + '.' : 'Adopt a friend with manna: ' + Object.values(PETS).map(pt => `${pt.e} ${pt.d.toLowerCase()}`).join('; ') + '.'} You have 🍞 ${fmt(S.bank)}.</small></div>
  <div class="grp"><span>Characters</span><div>${PRESETS.map(pr => `<button class="chip ${S.preset === pr.id ? 'on' : ''}" data-pre="${pr.id}">${pr.e} ${pr.n}</button>`).join('')}</div></div>
  <label class="fld">Name<input id="pname" maxlength="14" placeholder="Your name" value="${esc(S.name || '')}"></label>
  <div class="grp"><span>Body</span><div>${CHX(['m', 'f'], 'body', L, { m: 'Male', f: 'Female' })} ${CHX(['false', 'true'], 'kid', { kid: String(!!L.kid) }, { false: 'Grown-up', true: 'Child' })}</div></div>
  <div class="grp"><span>Skin tone</span><div>${SWX(SKIN_TONES, 'skin', L)}</div></div>
  <div class="grp"><span>Eye colour</span><div>${SWX(EYE_COLS, 'eyes', L)}</div></div>
  <div class="grp"><span>Hair</span><div>${CHX(['headcloth', ...HAIR_STYLES], 'hairStyle', L, { headcloth: 'Head cloth', wrap: 'Gele wrap' })}</div></div>
  <div class="grp"><span>${L.hairStyle === 'headcloth' ? 'Head cloth colour' : 'Hair colour'}</span><div>${L.hairStyle === 'headcloth' ? SWX(CLOTH_COLS, 'clothCol', L) : SWX(HAIR_COLS, 'hair', L)}</div></div>
  <div class="grp"><span>Outfit</span><div>${CHX(OUTFITS, 'outfit', L, { tshirt: 'T-shirt', longsleeve: 'Long sleeve' })}</div></div>
  <div class="grp"><span>Pattern</span><div>${CHX(PATTERNS, 'pattern', L, { dots: 'Polka dots' })}</div></div>
  <div class="grp"><span>${L.outfit === 'robe' ? 'Robe' : L.outfit === 'dress' ? 'Dress' : 'Top'} colour</span><div>${SWX(['#e6d3a8', ...CLOTH_COLS], topKey, L)}</div></div>
  ${L.outfit !== 'robe' && L.outfit !== 'dress' ? `<div class="grp"><span>Trousers</span><div>${SWX(['#1d3557', '#2b2d42', '#111111', '#5c4b3a', '#6b705c', '#7f5539', '#adb5bd', '#f5f5f5', '#3a86ff'], 'bottom', L)}</div></div>` : ''}
  <div class="grp"><span>Sandals and shoes</span><div>${SWX(['#6b3a1e', '#1a1a1a', '#f2f2f2', '#c1121f', '#3a86ff', '#ffd60a'], 'shoes', L)}</div></div>
  <div class="grp"><span>Glasses and extras</span><div>${[['glasses', '👓 Glasses'], ['beard', '🧔 Beard'], ['cross', '✝️ Cross necklace'], ['watch', '⌚ Watch'], ['earrings', '💫 Earrings']].map(([k, n]) => `<button class="chip ${L[k] ? 'on' : ''}" data-tog="${k}">${n}</button>`).join('')}</div></div>
  ${L.beard ? `<div class="grp"><span>Beard colour</span><div>${SWX(HAIR_COLS, 'beardCol', L)}</div></div>` : ''}
  ${L.hairStyle === 'wrap' ? `<div class="grp"><span>Gele colour</span><div>${SWX(CLOTH_COLS, 'wrapCol', L)}</div></div>` : ''}
  <div class="btns"><button class="btn ghost" id="crRand">🎲 Random</button><button class="btn ghost" id="crReset">↺ Start again</button><button class="btn" id="crDone">Done</button></div>`;
  const set = (k, v) => { const L2 = look(); if (k === 'kid') v = v === 'true'; L2[k] = v; S.preset = null; if (k === 'robeCol' || k === 'dressCol') L2.top = v; if (k === 'outfit' && v !== 'robe' && L2.top === '#e6d3a8') L2.top = '#3a86ff'; S.look = L2; buildHero(); renderCreator(); sfx('click'); };
  C.querySelectorAll('[data-k]').forEach(b => b.onclick = () => set(b.dataset.k, b.dataset.v));
  C.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => set(b.dataset.tog, !look()[b.dataset.tog]));
  $('pname').oninput = e => { S.name = e.target.value.trim().slice(0, 14); };
  C.querySelectorAll('[data-pet]').forEach(b => b.onclick = () => { S.pet = b.dataset.pet || null; save(); buildPet(); renderCreator(); sfx('click'); });
  C.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const k = b.dataset.buy, pt = PETS[k]; if (S.bank < pt.cost) return; S.bank -= pt.cost; S.pets.push(k); S.pet = k; save(); buildPet(); renderCreator(); renderMenu(); sfx('ach'); toast(`${pt.e} Welcome, little ${pt.n.toLowerCase()}!`, 'ach'); checkAch(); });
  C.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { const pr = PRESETS.find(x => x.id === b.dataset.pre); S.look = Object.assign({}, DEFAULT_LOOK, pr.L); S.preset = pr.id; const hero = !['israelite', 'boy', 'girl'].includes(pr.id); if (!S.name || PRESETS.some(x => x.n === S.name)) S.name = hero ? pr.n : ''; buildHero(); renderCreator(); sfx('click'); });
  $('crRand').onclick = () => { const r = randomLook(); r.bag = false; r.kid = Math.random() < 0.3; S.look = r; S.preset = null; buildHero(); renderCreator(); sfx('click'); };
  $('crReset').onclick = () => { S.look = null; S.preset = 'israelite'; buildHero(); renderCreator(); sfx('click'); };
  $('crDone').onclick = closeCreator;
}

/* =========================================================
   INPUT
   ========================================================= */
addEventListener('keydown', e => {
  const k = e.key;
  if (!$('modal').classList.contains('hide') || creatorOpen) { if (k === 'Escape') { if (state === 'paused') resumeRun(); else if (state === 'menu') { closeModal(); closeCreator(); } } return; }
  if (state === 'menu' && (k === 'Enter' || k === ' ')) { startRun(); e.preventDefault(); return; }
  if (k === 'Escape' || k === 'p' || k === 'P') { pauseRun(); return; }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') swipe(-1);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') swipe(1);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') jump();
  else if (k === 'ArrowDown' || k === 's' || k === 'S') slide();
  else if (k === 'e' || k === 'E' || k === 'Enter') praise();
  else return;
  e.preventDefault();
});
function bindSwipe(el) {
  let x0 = 0, y0 = 0, done = false, on = false;
  const start = (x, y) => { x0 = x; y0 = y; done = false; on = true; };
  const move = (x, y) => {
    if (!on || done) return; const dx = x - x0, dy = y - y0;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; done = true;
    if (Math.abs(dx) > Math.abs(dy)) swipe(dx > 0 ? 1 : -1); else dy < 0 ? jump() : slide();
  };
  el.addEventListener('touchstart', e => { const t = e.changedTouches[0]; start(t.clientX, t.clientY); }, { passive: true });
  el.addEventListener('touchmove', e => { const t = e.changedTouches[0]; move(t.clientX, t.clientY); }, { passive: true });
  el.addEventListener('touchend', () => { on = false; }, { passive: true });
  el.addEventListener('mousedown', e => start(e.clientX, e.clientY));
  addEventListener('mousemove', e => { if (e.buttons) move(e.clientX, e.clientY); });
  addEventListener('mouseup', () => { on = false; });
}
bindSwipe(renderer.domElement);
{ // drag to spin the runner while choosing a character
  let sx = null; const down = x => { if (creatorOpen) sx = x; }, mv = x => { if (creatorOpen && sx !== null) { creatorSpin += (x - sx) * 0.012; sx = x; } }, up = () => { sx = null; };
  renderer.domElement.addEventListener('pointerdown', e => down(e.clientX)); addEventListener('pointermove', e => mv(e.clientX)); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
['hud', 'hint', 'vignette'].forEach(id => bindSwipe($(id)));
$('runBtn').onclick = startRun;
$('playerBtn').onclick = () => { initAudio(); sfx('click'); playersMenu(); };
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').classList.remove('hide'); });
$('installBtn').onclick = () => { if (!installEvt) return; installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; $('installBtn').classList.add('hide'); }); };
$('pauseBtn').onclick = pauseRun;
$('praiseBtn').onclick = e => { e.stopPropagation(); praise(); };
document.querySelectorAll('[data-pad]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ({ L: () => swipe(-1), R: () => swipe(1), U: jump, D: slide })[b.dataset.pad](); }));
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
  initAudio(); sfx('click');
  ({ creator: openCreator, fruits: fruitsMenu, scrolls: scrollsMenu, ach: achMenu, missions: missionsMenu, daily: dailyMenu, settings: settingsMenu, help: helpMenu, save: saveMenu, quiz: quizMenu, story: storyMenu, leaders: () => leadersMenu() })[b.dataset.m]();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseRun(); narr.stop(); if (actx) actx.suspend().catch(() => {}); } else if (actx) actx.resume().catch(() => {}); });
$('modal').addEventListener('click', e => { if (e.target === $('modal') && state === 'menu') closeModal(); });

/* =========================================================
   BOOT
   ========================================================= */
document.body.classList.add('inmenu');
buildHero();
buildPet();
newRun();
applyQuality();
curPal = palette(0); drawSky(curPal);
document.body.classList.toggle('bigtext', S.set.text === 'large');
renderMenu();
$('loading').classList.add('hide');
requestAnimationFrame(frame);
{ const j = /^#join-([A-Z2-9]{8})$/.exec(location.hash); if (j) { history.replaceState(null, '', location.pathname + location.search); if (!S.board) setTimeout(() => leadersMenu(j[1]), 700); else toast('You are already in a group'); } }
const gift = dailyGift();
if (gift) setTimeout(() => { toast(`🎁 Daily gift: +${gift} manna (day ${S.daily.streak} streak)`, 'ach', 4000); renderMenu(); checkAch(); }, 900);
if (XMAS && S.xmasNote !== new Date().getFullYear()) setTimeout(() => { S.xmasNote = new Date().getFullYear(); save(); toast('⭐ New for Christmas: run in Bethlehem! Choose ⭐ Bethlehem on the menu.', 'ach', 5000); }, 2400);
if (!S.stats.runs && !S.look && !S.preset) setTimeout(() => { if (!$('modal').classList.contains('hide')) return; modal(`<h2>Welcome!</h2><p class="small">First, choose who will run through the Red Sea. Pick a Bible hero or make your own runner: skin tone, hair, eyes, glasses, clothes and more.</p>`, [{ label: '👤 Choose my runner', fn: openCreator }, { label: '❓ How to play', ghost: true, keep: true, fn: helpMenu }]); }, 600);


if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
