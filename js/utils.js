/* Shared helpers, page elements and CPU noise. Load order: utils, shaders, world, audio, main. */
const $ = s => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const fades = [...document.querySelectorAll('.fade')];
const hero = $('#top'), wishes = $('#wishes'), greet = $('#greet');
let world3d = null, guest = '';

/* ---------- noise on the CPU, for shaping geometry ---------- */
const hsh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const n3 = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z), h = (a, b, c) => hsh(X + a, Y + b, Z + c);
  return mix(mix(mix(h(0,0,0), h(1,0,0), u), mix(h(0,1,0), h(1,1,0), u), v), mix(mix(h(0,0,1), h(1,0,1), u), mix(h(0,1,1), h(1,1,1), u), v), w);
};
