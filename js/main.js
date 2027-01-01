/* Page text, form, buttons and start-up. */
/* ---------- page text and form ---------- */
function fadeText() { const h = innerHeight; fades.forEach((el, i) => { const sec = el.closest('article,section').getBoundingClientRect(); let o;
    if (i === 0) o = 1 - ss(.35, .95, -sec.top / h); else { const r = el.parentNode.getBoundingClientRect().top / h; o = 1 - ss(.15, .7, Math.abs(r)); if (i === fades.length - 1) o = Math.min(o, ss(-.6, .1, -sec.top / h)); }
    el.style.opacity = o; }); }
addEventListener('scroll', fadeText, { passive: true }); addEventListener('resize', fadeText);
function write(name) { guest = name; $('#said').textContent = name ? `Happy New Year, ${name}. Best wishes for 2027.` : 'Made for everyone, 1 January 2027.'; world3d?.spell(name); }
$('#form').addEventListener('submit', e => { e.preventDefault(); write($('#who').value.trim()); $('#who').blur(); world3d?.salute(3); for (let i = 0; i < 4; i++) setTimeout(() => world3d?.release(), i * 500); });
$('#fire').onclick = () => world3d?.salute(6);
$('#again').onclick = () => world3d?.replay();
$('#lamp').onclick = () => world3d?.release();

try { world3d = build(); } catch (e) { console.error(e); $('#gl').hidden = true; $('#fire').hidden = $('#lamp').hidden = true; } // without WebGL the words still read well
fadeText();
