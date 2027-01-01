/* Background music and the beat that drives the lights. */
/* ---------- music ----------
   music/music.mp3 is an original Bollywood-style instrumental, written for this page.
   To use another song you have the rights to, replace music/music.mp3 with your file, keeping the name. */
const SONG = 'music/music.mp3', LOOP = [.5, 58.1]; // the track carries half a second of overlap at each end, so the loop has no gap
const audio = { on: false, ctx: null, beat: 0, avg: 0,
  async start() { const C = window.AudioContext || window.webkitAudioContext, c = this.ctx = new C(), out = this.out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    const an = this.an = c.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .3; this.bins = new Uint8Array(an.frequencyBinCount); an.connect(out);
    try { const q = c.createBufferSource(); q.buffer = await c.decodeAudioData(await (await song).slice(0)); q.loop = true; if (Math.abs(q.buffer.duration - 58.6) < .3) [q.loopStart, q.loopEnd] = LOOP; q.connect(an); q.start(0, q.loopStart); }
    catch { const el = this.el = new Audio(SONG); el.loop = true; el.volume = .8; await el.play(); } }, // opened straight from disk: plain playback
  async set(on) { try { this.on = on; label(on ? 'Music on' : 'Music off', on); if (!this.ctx) { label('Tuning up', on); const p = this.start(); this.ctx.resume(); await p; label(this.on ? 'Music on' : 'Music off', this.on); } this.ctx.resume(); if (this.el) this.el.muted = !this.on; this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.ctx.currentTime, .35); } catch (e) { console.error(e); $('#sound').hidden = true; } },
  listen(dt) { this.beat *= Math.exp(-dt * 5); if (!this.an || !this.on) return this.beat; this.an.getByteFrequencyData(this.bins); const b = this.bins, l = (b[1] + b[2] + b[3]) / 765; if (l > this.avg + .05) this.beat = Math.max(this.beat, clamp((l - this.avg) * 3.2)); this.avg = mix(this.avg, l, 1 - Math.exp(-dt * 4)); return this.beat; } };
function label(t, on) { $('#sound').textContent = t; $('#sound').setAttribute('aria-pressed', !!on); }
const song = fetch(SONG).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }); song.catch(() => {});
$('#sound').onclick = () => audio.set(!audio.on);
/* browsers only allow sound after a tap, click or key press, so the first one starts the music */
const wake = e => { if (e.target.closest?.('#sound') || e.key === 'Tab') return; removeEventListener('click', wake); removeEventListener('keydown', wake); if (!audio.ctx) audio.set(true); };
addEventListener('click', wake); addEventListener('keydown', wake);
document.addEventListener('visibilitychange', () => { if (!audio.ctx) return; document.hidden ? (audio.ctx.suspend(), audio.el?.pause()) : (audio.ctx.resume(), audio.el?.play()); });
