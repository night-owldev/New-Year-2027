/* The 3D world: ice monument, lake, cave, lanterns, fireworks, sparks, camera and post-processing (three.js). */
/* ---------- the 3D world ---------- */
function build() {
  const T = THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  const gl = new T.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance', stencil: false });
  gl.autoClear = false;
  const phone = Math.min(screen.width, screen.height) < 600;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, .05, 1400), rcam = cam.clone();
  const rt = (w, h, o) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o });
  const sky = rt(8, 8);
  const refl = rt(8, 8, { depthBuffer: true }), back = rt(8, 8, { depthBuffer: true }), main = rt(8, 8, { depthBuffer: true, samples: phone ? 2 : 4 });
  const pre = rt(8, 8, { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const blooms = [0, 1, 2, 3, 4, 5, 6].map(() => rt(8, 8)), rayT = rt(8, 8);
  let ta = rt(192, 108), tb = rt(192, 108);

  const nd3 = new Uint8Array(64 ** 3).map(() => Math.random() * 256), n3d = new T.Data3DTexture(nd3, 64, 64, 64); // tiling noise lives in a texture: far cheaper than computing it
  n3d.format = T.RedFormat; n3d.minFilter = n3d.magFilter = T.LinearFilter; n3d.wrapS = n3d.wrapT = n3d.wrapR = T.RepeatWrapping; n3d.needsUpdate = true;
  const U = { tN: { value: n3d }, uTime: { value: 0 }, uDawn: { value: 0 }, uCave: { value: 0 }, uRefl: { value: 0 }, uBeat: { value: 0 }, uRing: { value: 9 }, uRes: { value: new T.Vector2() }, tSky: { value: sky.texture },
    uFlashC: { value: V3(0, 0, 0) }, uFlashP: { value: V3(0, 15, -30) }, uWishC: { value: V3(0, 0, 0) }, uWishP: { value: V3(0, 0, 0) } };
  const mat = (vertexShader, fragmentShader, uniforms = {}, o = {}) => new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...uniforms }, ...o });
  const glow = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
  const add = (geo, m, layer = 0, parent = scene) => { const o = new T.Mesh(geo, m); o.layers.set(layer); o.frustumCulled = false; parent.add(o); return o; };

  /* fullscreen passes */
  const fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; fsScene.add(quad);
  const flat = { depthTest: false, depthWrite: false };
  const mSky = mat(QUAD, SKY, {}, flat), mTrail = mat(QUAD, TRAIL, { tPrev: { value: null }, uP: { value: new T.Vector2(.5, .5) }, uV: { value: new T.Vector2() }, uAsp: { value: 1 } }, flat);
  const mDown = mat(QUAD, DOWN, { tA: { value: null }, uPx: { value: new T.Vector2() }, uFirst: { value: 0 } }, flat);
  const mUp = mat(QUAD, UP, { tA: { value: null }, uPx: { value: new T.Vector2() } }, { ...flat, transparent: true, blending: T.AdditiveBlending });
  const mFinal = mat(QUAD, FINAL, { tMain: { value: main.texture }, tBloom: { value: blooms[0].texture }, tTrail: { value: null }, uFrost: { value: 1 }, uAsp: { value: 1 }, uFrostC: { value: V3(.2, .42, .46) }, tRay: { value: rayT.texture }, uRay: { value: 0 } }, flat);
  const mRay = mat(QUAD, RAY, { tA: { value: blooms[1].texture }, uS: { value: new T.Vector2() } }, flat);
  const fs = (m, target) => { quad.material = m; gl.setRenderTarget(target); gl.render(fsScene, fsCam); };

  /* outdoors: dome, peaks, lake */
  const outside = new T.Group(); scene.add(outside);
  const dome = add(new T.SphereGeometry(1000, 32, 20), mat(WV, DOME, {}, { side: T.BackSide, depthWrite: false }), 0, scene); dome.renderOrder = -9;
  { const g = new T.PlaneGeometry(760, 270, phone ? 150 : 260, phone ? 54 : 90); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let a = 1, f = .022, h = 0;
      for (let o = 0; o < 5; o++) { const r = 1 - Math.abs(n3(x * f + 31, z * f + o * 9, o) * 2 - 1); h += a * r * r; a *= .48; f *= 2.1; }
      const edge = ss(135, 85, z), valley = .07 + .93 * ss(4, 105, Math.abs(x - 6)), rise = .55 + .45 * ss(90, -120, z);
      p.setY(i, Math.pow(h * .62, 1.7) * 62 * edge * valley * rise - .6); }
    g.computeVertexNormals(); add(g, mat(WV, PEAK), 0, outside).position.z = -205; }
  const lake = add(new T.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), mat(WV, LAKE, { tRefl: { value: refl.texture } }), 2, outside);

  /* sky lanterns */
  const lanG = new T.LatheGeometry([[.27, -.5], [.4, -.25], [.48, .05], [.45, .3], [.3, .48], [0, .55]].map(a => new T.Vector2(...a)), 20), lanM = mat(LANV, LANF, {}, { side: T.DoubleSide });
  const nL = phone ? 40 : 110, flock = new T.InstancedMesh(lanG.clone(), lanM, nL); flock.geometry.setAttribute('aR', new T.InstancedBufferAttribute(Float32Array.from({ length: nL * 4 }, Math.random), 4)); flock.frustumCulled = false; outside.add(flock);
  const mine = Array.from({ length: 6 }, () => { const o = add(lanG, lanM, 0, outside); o.visible = false; o.t = 99; return o; }); let li = 0;
  const release = () => { const o = mine[li++ % mine.length]; o.t = 0; o.x = (Math.random() - .5) * (narrow ? 5 : 13); o.position.set(o.x, -1, 7 - Math.random() * 5); o.scale.setScalar(1.15 + Math.random() * .4); };

  /* ice */
  const iceU = { tScene: { value: pre.texture }, tBack: { value: back.texture } };
  const ice = mat(ICEV, ICE, iceU), backMat = mat(ICEV, BACK, {}, { side: T.BackSide });
  const crease = (g, deg = 42) => { // smooth normals, but keep real edges sharp
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, F = [], M = new Map(), cos = Math.cos(deg * Math.PI / 180), out = new Float32Array(n * 3);
    const a = V3(), b = V3(), c = V3();
    for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const f = b.clone().sub(a).cross(c.clone().sub(a)); f.u = f.clone().normalize(); F.push(f); }
    const key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e3)).join();
    const K = []; for (let i = 0; i < n; i++) { const k = K[i] = key(i); (M.get(k) || M.set(k, []).get(k)).push(F[i / 3 | 0]); }
    for (let i = 0; i < n; i++) { const me = F[i / 3 | 0].u, s = V3(); for (const f of M.get(K[i])) if (f.u.dot(me) > cos) s.add(f); s.normalize(); if (!s.lengthSq()) s.copy(me); s.toArray(out, i * 3); }
    g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g; };
  const extrude = (s, depth, bevel, seg = 3) => { const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 28 }); g.translate(0, 0, -depth / 2); return crease(g); };
  const A = Math.PI / 180, cx = 1.325;
  const two = new T.Shape(); two.moveTo(-.658, -.625); two.lineTo(3.275, -.625); two.lineTo(3.275, .625); two.lineTo(1.743, .625); two.lineTo(2.922, 2.307); two.absarc(cx, 3.425, 1.95, -35 * A, 192 * A, false); two.absarc(cx, 3.425, .7, 192 * A, -35 * A, true); two.closePath();
  const ring = (P, r, ccw) => { P.absarc(cx, 3.425, r, ccw ? 0 : Math.PI, ccw ? Math.PI : 0, !ccw); P.absarc(cx, 1.325, r, ccw ? Math.PI : 0, ccw ? 2 * Math.PI : -Math.PI, !ccw); P.closePath(); return P; };
  const zero = ring(new T.Shape(), 1.95, true); zero.holes.push(ring(new T.Path(), .7, false));
  const seven = new T.Shape([[-.625, 5.375], [-.625, 4.125], [1.78, 4.125], [-.02, -.625], [1.35, -.625], [3.275, 4.3], [3.275, 5.375]].map(a => new T.Vector2(...a)));
  const gTwo = extrude(two, 1.5, .13), digits = [gTwo, extrude(zero, 1.5, .13), gTwo, extrude(seven, 1.5, .13)].map(g => add(g, ice, 1, outside));

  /* midnight: the 6 of 2026 breaks, and the same pieces build the 7 */
  const six = new T.Shape(); six.absarc(cx, 3.425, 1.95, 22 * A, Math.PI, false); six.absarc(cx, 1.325, 1.95, Math.PI, 471 * A, false); six.lineTo(cx - .7, 3.425); six.absarc(cx, 3.425, .7, Math.PI, 22 * A, true); six.closePath();
  six.holes.push(new T.Path().absarc(cx, 1.325, .7, 0, Math.PI * 2, true));
  const old = add(extrude(six, 1.5, .13), ice, 1, outside), nB = 170, bits = new T.InstancedMesh(new T.IcosahedronGeometry(.5, 0), ice, nB); bits.layers.set(1); bits.frustumCulled = false; outside.add(bits);
  const bitSeeds = Array.from({ length: nB }, (_, i) => { const h = k => hsh(i, k, 8.1), t = h(1), w = (h(2) - .5) * .8, z = (h(3) - .5) * 1.1; let a, b;
    if (t < .6) { const g = h(4) * Math.PI * 2, q = 1.325 + w; a = V3(cx + Math.cos(g) * q, 1.325 + Math.sin(g) * q, z); } else if (t < .78) a = V3(w, 1.3 + h(4) * 2.1, z); else { const g = (30 + h(4) * 150) * A, q = 1.325 + w; a = V3(cx + Math.cos(g) * q, 3.425 + Math.sin(g) * q, z); }
    if (h(5) < .42) b = V3(-.4 + h(6) * 3.4, 4.75 + w * .9, z); else { const k = h(6); b = V3(mix(.66, 2.5, k) + w, mix(-.3, 4.3, k), z); }
    const v = V3((a.x - cx) * 2.4 + (h(7) - .5) * 5, (a.y - 1.6) * 1.5 + h(8) * 3.4, (h(9) - .3) * 8); return { a, b, v, e: V3(h(10) - .5, h(11) - .5, h(12) - .5).multiplyScalar(9), s: V3(.55 + .5 * h(13), .4 + .6 * h(14), .5 + .5 * h(15)) }; });

  /* cave */
  const cave = new T.Group(); scene.add(cave); cave.visible = false;
  { const g = new T.CylinderGeometry(7.5, 7.5, 150, 90, 190, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -55); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y), a = x / l, b = y / l;
      let r = 5.4 + 3.6 * n3(a * 1.5 + 9, b * 1.5 + 9, z * .09) + 1.7 * Math.abs(n3(a * 4 + 9, b * 4 + 9, z * .3) * 2 - 1) + .5 * n3(a * 11 + 20, b * 11 + 20, z * .9);
      p.setXY(i, a * r * 1.12, b * r); }
    g.computeVertexNormals(); add(g, mat(WV, CAVE, {}, { side: T.DoubleSide }), 0, cave); }
  const cubeG = new T.BoxGeometry(3, 3, 3, 16, 16, 16);
  { const p = cubeG.attributes.position, nn = cubeG.attributes.normal, v = V3(), c = V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.copy(v).clampScalar(-1.28, 1.28); v.sub(c).normalize(); nn.setXYZ(i, v.x, v.y, v.z); const d = .22 - .2 * n3(c.x * 1.3 + 9, c.y * 1.3 + 9, c.z * 1.3 + 9) * 1.1; c.addScaledVector(v, d); p.setXYZ(i, c.x, c.y, c.z); } }
  const heart = new T.Shape(); heart.moveTo(0, -1); heart.bezierCurveTo(-.35, -.62, -1.1, -.2, -1.1, .38); heart.bezierCurveTo(-1.1, .95, -.3, 1.15, 0, .52); heart.bezierCurveTo(.3, 1.15, 1.1, .95, 1.1, .38); heart.bezierCurveTo(1.1, -.2, .35, -.62, 0, -1);
  const moon = new T.Shape(); moon.absarc(0, 0, 1, 52 * A, 308 * A, false); moon.absarc(.52, 0, .793, 276 * A, 84 * A, true); moon.closePath();
  const star = new T.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .5 : 1.12, a = Math.PI / 2 + i * Math.PI / 5; return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  const leaf = new T.Shape(); leaf.moveTo(0, 0); leaf.bezierCurveTo(.15, .62, .75, .85, 1.25, .8); leaf.bezierCurveTo(1.2, .25, .7, -.12, 0, 0);
  const stem = new T.TubeGeometry(new T.CatmullRomCurve3([V3(.12, -1.1, 0), V3(-.05, -.6, 0), V3(.02, -.05, 0), V3(0, .3, 0)]), 24, .085, 10);
  const WISH = [[[1, .17, .14], [extrude(heart, .34, .2, 5)]], [[.95, .86, .58], [extrude(moon, .28, .13, 5)]], [[.3, .95, .3], [stem, extrude(leaf, .07, .05).rotateZ(.1).translate(0, .15, 0), extrude(leaf, .07, .05).scale(-.72, .72, -.72).rotateZ(.1).translate(0, -.12, 0)]], [[1, .58, .1], [extrude(star, .26, .17, 5)]]];
  const items = WISH.map(([c, parts], i) => { const g = new T.Group(); cave.add(g); const own = { uCol: { value: V3(...c) }, uPulse: { value: 0 } };
    const core = new T.Group(); g.add(core); const m = mat(WV, CORE, own, { side: T.DoubleSide }); parts.forEach(p => add(p, m, 0, core)); core.scale.setScalar(.92);
    const halo = add(new T.PlaneGeometry(7, 7), mat(HALOV, HALO, own, glow), 0, g); halo.position.z = -.8;
    const block = add(cubeG, ice, 1, g); return { g, core, block, halo, own, b: 0, spin: i * 1.3, kick: 0 }; });
  const N = 90, shards = new T.InstancedMesh(new T.IcosahedronGeometry(.5, 0), ice, N); shards.layers.set(1); shards.frustumCulled = false; cave.add(shards);
  const seeds = Array.from({ length: N }, (_, i) => { const r = k => hsh(i, k, 3.3) * 2 - 1, p = V3(r(1), r(2), r(3)).multiplyScalar(1.25); const m = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)); if (m < .7) p.multiplyScalar(.9 / m);
    return { p, v: p.clone().normalize().multiplyScalar(2 + 5 * hsh(i, 4, 1)).add(V3(r(5), r(6) + .4, r(7))), e: V3(r(8), r(9), r(10)).multiplyScalar(6), s: V3(.6 + .5 * hsh(i, 5, 2), .35 + .8 * hsh(i, 6, 2), .5 + .5 * hsh(i, 7, 2)) }; });

  /* snow, fireworks, sparks */
  const pts = (n, attrs, m) => { const g = new T.BufferGeometry(); for (const k in attrs) g.setAttribute(k, new T.BufferAttribute(attrs[k], attrs[k].length / n)); const o = new T.Points(g, m); o.frustumCulled = false; scene.add(o); return o; };
  const rnd = n => Float32Array.from({ length: n }, Math.random);
  const nS = phone ? 700 : 1500, snow = pts(nS, { position: rnd(nS * 3), aR: rnd(nS * 4) }, mat(SNOWV, DOT, {}, glow)); snow.layers.set(2);
  const nF = phone ? 130 : 320, petals = pts(nF, { position: rnd(nF * 3), aR: rnd(nF * 4) }, mat(PETV, PETF)); petals.layers.set(2);
  const rays = 190, tail = 13, fp = new Float32Array(rays * tail * 3), fk = new Float32Array(rays * tail * 3);
  for (let i = 0; i < rays; i++) { const y = 1 - 2 * (i + .5) / rays, a = i * 2.39996, r = Math.sqrt(1 - y * y), s = 7 * (.82 + .2 * Math.random()), q = Math.random(), z = Math.random();
    for (let k = 0; k < tail; k++) { const j = (i * tail + k) * 3; fp[j] = Math.cos(a) * r * s; fp[j + 1] = y * s; fp[j + 2] = Math.sin(a) * r * s; fk[j] = k / tail; fk[j + 1] = q; fk[j + 2] = z; } }
  const fireG = new T.BufferGeometry(); fireG.setAttribute('position', new T.BufferAttribute(fp, 3)); fireG.setAttribute('aK', new T.BufferAttribute(fk, 3));
  const PAL = [[[1.3, .42, .25], [1.1, .75, .3]], [[.25, 1.15, .8], [.3, .6, 1.2]], [[1.2, .8, .35], [1.2, .3, .3]], [[1.2, .4, .65], [.5, .5, 1.2]], [[.5, .9, 1.3], [.9, 1.1, 1.1]]];
  const fires = Array.from({ length: 7 }, () => { const m = mat(FIREV, DOT, { uT: { value: 9 }, uC: { value: V3() }, uA: { value: V3() }, uB: { value: V3() } }, glow), o = new T.Points(fireG, m); o.frustumCulled = false; o.visible = false; scene.add(o); return { o, u: m.uniforms, t: 9 }; });
  let fi = 0, pi = 0;
  const launch = (x, y, z, rise = .95) => { const f = fires[fi++ % fires.length], p = PAL[pi++ % PAL.length]; f.t = -rise; f.u.uC.value.set(x, y, z); f.u.uA.value.set(...p[0]); f.u.uB.value.set(...p[1]); };
  const nP = phone ? 16000 : 64000, from = rnd(nP * 3), to = rnd(nP * 3);
  const sparks = pts(nP, { position: to, aFrom: from, aR: rnd(nP * 4) }, mat(SPARKV, DOT, { uMorph: { value: 1 }, uGather: { value: 0 }, uSz: { value: .07 }, uPtr: { value: V3(99, 99, 0) } }, glow));
  const su = sparks.material.uniforms;

  /* layout */
  let W, H, asp, narrow, dist, scale = 1, hole = V3(), lookY, first = true;
  const TONGUES = ['Happy New Year', 'नया साल मुबारक', 'Feliz Año Nuevo', '新年快乐', 'Bonne Année', 'سنة جديدة سعيدة', 'С Новым Годом', 'あけましておめでとう', 'Heri ya Mwaka Mpya', 'Feliz Ano Novo'];
  let tongue = 0, nextTongue = 8;
  function spell(name) {
    const say = name ? TONGUES[0] : TONGUES[tongue], w = say.split(' '), cut = Math.floor(w.length / 2) || 1;
    const lines = [...(narrow && w.length > 1 ? [w.slice(0, cut).join(' '), w.slice(cut).join(' ')] : [say]), name || '2027'];
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), fw = 1100, lh = 1.0; c.width = 1200; c.height = 900;
    const font = s => `700 ${s}px Anybody, "Instrument Sans", system-ui, sans-serif`; x.font = font(100);
    const big = lines.map(l => x.measureText(l).width / 100), size = Math.min(900 / lines.length / 1.15, narrow ? 240 : 132, fw / Math.max(...big.slice(0, -1)));
    const last = Math.min(size * (narrow ? 1 : 1.25), fw / big[big.length - 1]);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; const hs = lines.map((l, i) => (i === lines.length - 1 ? last : size) * lh), tot = hs.reduce((a, b) => a + b); let y = 450 - tot / 2;
    lines.forEach((l, i) => { x.font = font(hs[i] / lh); x.fillText(l, 600, y + hs[i] / 2); y += hs[i]; });
    const d = x.getImageData(0, 0, 1200, 900).data, ok = []; for (let i = 0; i < 1080000; i++) if (d[i * 4 + 3] > 130) ok.push(i);
    if (!ok.length) return;
    const vis = 2 * Math.tan(cam.fov * A / 2) * dist * asp, k = Math.min(narrow ? 30 : 17.5, vis * .9) / 1100, cy = narrow ? 9.2 : 7.1;
    const m = su.uMorph.value; for (let i = 0; i < nP * 3; i++) from[i] = first ? to[i] : mix(from[i], to[i], ss(0, 1, m));
    for (let i = 0; i < nP; i++) { const o = ok[Math.random() * ok.length | 0]; to[i * 3] = (o % 1200 - 600 + Math.random()) * k; to[i * 3 + 1] = cy - ((o / 1200 | 0) - 450 + Math.random()) * k; to[i * 3 + 2] = (Math.random() - .5) * .5; }
    sparks.geometry.attributes.position.needsUpdate = sparks.geometry.attributes.aFrom.needsUpdate = true; su.uMorph.value = first || still ? 1 : 0; first = false;
  }
  function size() {
    W = innerWidth; H = innerHeight; if (!W || !H) return; const was = narrow; asp = W / H; narrow = asp < 1.15;
    const r = Math.min(phone ? Math.min(devicePixelRatio, 2) : Math.max(1.75, Math.min(devicePixelRatio, 2)), Math.sqrt((phone ? 1.4e6 : 5.2e6) / (W * H))) * scale; // ultra: drawn larger than the screen, then stepped down only if the device struggles
    sky.setSize((phone ? 640 : 1536) * scale | 0, (phone ? 280 : 576) * scale | 0);
    gl.setPixelRatio(r); gl.setSize(W, H, false); const w = Math.max(8, W * r | 0), h = Math.max(8, H * r | 0);
    main.setSize(w, h); pre.setSize(w >> 1, h >> 1); back.setSize(w, h); refl.setSize(w >> 1, h >> 1); rayT.setSize(w >> 2, h >> 2); blooms.forEach((b, i) => b.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)));
    cam.fov = narrow ? 50 : 35; cam.aspect = asp; cam.updateProjectionMatrix(); mFinal.uniforms.uAsp.value = mTrail.uniforms.uAsp.value = asp;
    const t2 = 2 * Math.tan(cam.fov * A / 2); dist = narrow ? Math.max(24, 10.4 / (t2 * asp)) : Math.max(24, 21.5 / (t2 * asp)); lookY = narrow ? 3.1 : 2.1;
    const X = narrow ? [-2.2, 2.2, -2.2, 2.2] : [-6.6, -2.2, 2.2, 6.6];
    digits.forEach((d, i) => { const y = .55 + (narrow && i < 2 ? 6.05 : 0); d.position.set(X[i] - cx, y, 0); if (i === 3) { old.position.set(X[3] - cx, y, 0); bits.position.copy(old.position); } if (i === 1) hole.set(X[1], y + 2.375, 0); });
    items.forEach((o, i) => { const s = i % 2 ? 1 : -1; o.home = narrow ? V3(0, 1.35, -9 - 18 * i) : V3(s * Math.min(2.3, asp * 1.35), 0, -9 - 18 * i); o.g.scale.setScalar(narrow ? clamp(asp * 1.75, .72, .95) : .92); });
    su.uSz.value = narrow ? .055 : .04;
    if (was !== narrow || size.w !== W) spell(guest); size.w = W;
  }

  /* pointer */
  const ptr = new T.Vector2(.5, .5), ease = new T.Vector2(.5, .5), lastP = new T.Vector2(.5, .5), ray = new T.Raycaster(), nd = new T.Vector2(); let touched = false, stir = 0;
  addEventListener('pointermove', e => { ptr.set(e.clientX / W, 1 - e.clientY / H); if (!touched) { touched = true; lastP.copy(ptr); } }, { passive: true });
  const at = (x, y, z) => { nd.set(x * 2 - 1, y * 2 - 1); ray.setFromCamera(nd, cam); const r = ray.ray; return r.origin.clone().addScaledVector(r.direction, (z - r.origin.z) / r.direction.z); };
  addEventListener('click', e => { if (e.target.closest('a,button,input,label')) return;
    if (!U.uCave.value) { const p = at(e.clientX / W, 1 - e.clientY / H, -32); launch(p.x, Math.max(p.y, 5), p.z, .45); } else if (items[cur]) items[cur].kick = 1; });
  const salute = n => { for (let i = 0; i < n; i++) setTimeout(() => launch((Math.random() - .5) * 30 * Math.min(asp, 1.5), 10 + Math.random() * 8, -28 - Math.random() * 10), i * 260); };

  /* frame */
  let climbs = 0, calm = 0, s = scrollY, prev = performance.now(), born = 0, cur = 0, slow = 0, ticks = 0, nextFire = 1.6;
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), eu = new T.Euler(), v1 = V3(), v2 = V3(), look = V3();
  const pass = (target, c, layers) => { U.uRes.value.set(target.width, target.height); c.layers.disableAll(); layers.forEach(l => c.layers.enable(l)); gl.setRenderTarget(target); gl.clear(); gl.render(scene, c); };
  const NEWYEAR = [$('#head').textContent, $('#sub').textContent]; let show = still ? 99 : -2.4, second = -1, kick = 0; // seconds since the countdown began; midnight is at COUNT
  const words = on => { $('#head').textContent = on ? 'Goodbye, 2026' : NEWYEAR[0]; $('#sub').textContent = on ? 'The last seconds of the old year. Make a wish before they run out.' : NEWYEAR[1]; $('#count').hidden = !on; $('#again').hidden = still; $('#again').textContent = on ? 'Skip to 2027' : 'Replay midnight'; };
  /* the page holds still while 2026 becomes 2027, then scrolls itself through the zero until the visitor takes over */
  const COUNT = 3, MADE = COUNT + 2.7, jump = top => scrollTo({ top, behavior: 'instant' }); let locked = false, glide = -1, taken = false, held = false, lastTry = 0;
  const lock = on => { locked = on; wishes.inert = greet.inert = on; };
  const finish = () => { show = 30; kick = 1; lock(false); taken = true; words(false); };
  const replay = () => { if (locked) return finish(); show = -.6; second = -1; glide = -1; taken = false; $('#count').textContent = COUNT; words(true); jump(0); lock(true); };
  const KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '], own = e => { // true when the visitor tries to scroll
    if (e.ctrlKey || e.touches?.length > 1 || (e.type === 'keydown' && (!KEYS.includes(e.key) || e.target.closest?.('button,a,input')))) return;
    const now = performance.now(), same = now - lastTry < 260 && e.type !== 'pointerdown'; lastTry = now; // one long spin that began during the lock is not a new scroll
    if (locked) held = true; else if (!same) held = false;
    if (locked || (held && show < MADE + 6)) { if (e.type !== 'pointerdown' && e.cancelable) e.preventDefault(); } else if (show >= MADE) { taken = true; glide = -1; } };
  for (const t of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(t, own, { passive: false });
  addEventListener('scroll', () => { if (locked && scrollY > 1) jump(0); }, { passive: true });
  for (const a of document.querySelectorAll('header a')) a.addEventListener('click', () => { if (locked) finish(); taken = true; glide = -1; });
  if (still || location.hash.length > 1) { show = 99; words(false); } else { history.scrollRestoration = 'manual'; jump(0); words(true); lock(true); }
  function midnight(dt, dawn) {
    kick *= Math.exp(-dt * 3.2);
    if (show < 30) { const was = show; show += dt;
      const n = Math.floor(show); if (show >= 0 && show < COUNT && n !== second) { second = n; const c = $('#count'); c.textContent = COUNT - n; c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick'); kick = .75; }
      if (was < COUNT && show >= COUNT && show < 30) { kick = 1.5; words(false); salute(7); nextFire = 3; }
      if (was < MADE && show >= MADE && show < 30) { kick = 1.3; salute(4); lock(false); }
      if (was < MADE + 3.2 && show >= MADE + 3.2 && show < 30 && !taken && scrollY < H * .1) glide = 0; }
    if (glide >= 0) { glide = Math.min(1, glide + dt / 7); jump((wishes.offsetTop + H * .12) * (glide < .5 ? 2 * glide * glide : 1 - 2 * (1 - glide) ** 2)); if (glide === 1) glide = -1; }
    const z = show - COUNT; U.uRing.value = show < 30 ? (z < 0 ? Math.max(show, 0) * 5 / COUNT : 5 + z) : 9; // all five rangoli rings are lit by midnight
    old.visible = !dawn && z < 0; digits[3].visible = !dawn && z >= 2.7; bits.visible = !dawn && z >= 0 && z < 2.7;
    const shake = z < 0 ? ss(-2.2, 0, z) : 0; old.rotation.z = Math.sin(show * 47) * .012 * shake; old.position.x = bits.position.x + Math.sin(show * 61) * .05 * shake;
    if (bits.visible) { const go = 1 - Math.exp(-z * 2.4), back = ss(.95, 2.6, z), arc = Math.sin(back * Math.PI);
      bitSeeds.forEach((d, i) => { v1.copy(d.a).addScaledVector(d.v, go); v1.y = Math.max(v1.y - 1.4 * z * z * (1 - back), -.3); v1.lerp(d.b, back); v1.x += Math.sin(back * 5 + i) * arc * .9; v1.z += Math.cos(back * 5 + i) * arc * 1.6;
        const q = go * (1 - back); eu.set(d.e.x * q, d.e.y * q, d.e.z * q); bits.setMatrixAt(i, m4.compose(v1, q4.setFromEuler(eu), d.s)); }); bits.instanceMatrix.needsUpdate = true; }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - prev) / 1000, dt = Math.min(raw, .05); prev = now; born += dt; if (!still) U.uTime.value += dt;
    ticks++; if (ticks > 60 && raw < .12) { slow = mix(slow, raw, .06); if (ticks % 40 === 0 && slow > .0225 && scale > .4) { scale *= .82; size(); slow = .016; calm = 0; }
      calm = slow < .0178 ? calm + raw : 0; if (calm > 5 && scale < 1 && climbs < 3) { climbs++; calm = 0; scale = Math.min(1, scale / .82); size(); } }
    s = still ? scrollY : mix(s, scrollY, 1 - Math.exp(-dt * 6)); ease.lerp(ptr, 1 - Math.exp(-dt * 3.5));
    const w0 = wishes.offsetTop, g0 = greet.offsetTop, inCave = s >= w0 && s < g0, dawn = s >= g0;
    U.uCave.value = +inCave; U.uDawn.value = +dawn; outside.visible = !inCave; cave.visible = inCave; digits.forEach(d => d.visible = !dawn); sparks.visible = dawn;
    const veil = x => 1 - ss(.05, .48, Math.abs(x)), f1 = veil((s - w0) / H), f2 = veil((s - g0) / H), intro = still ? 0 : 1 - ss(.15, 2.5, born);
    mFinal.uniforms.uFrost.value = Math.max(f1, f2, intro); mFinal.uniforms.uFrostC.value.set(...(f2 > .01 ? [.6, .33, .27] : [.075, .2, .235]));
    const mx = still ? 0 : ease.x - .5, my = still ? 0 : ease.y - .5;

    if (!inCave) {
      if (!dawn) { const t = clamp(s / w0), z = Math.pow(ss(0, 1, t), 1.25), a = ss(.1, .8, t), zi = still ? 0 : 3.5 * Math.pow(1 - clamp(born / 3.2), 3);
        cam.position.set(mix(mx * 3.4, hole.x, a), mix(lookY + .35 + my * 1.2, hole.y, a), mix(dist + zi, -.4, z)); look.set(mix(0, hole.x, a), mix(lookY, hole.y, a), mix(0, -30, z)); }
      else { const e = 1 - Math.pow(1 - clamp((s - g0) / H / 1.1), 2); su.uGather.value = ss(.05, .85, (s - g0) / H);
        cam.position.set(mx * 3, mix(7, lookY + .5, e) + my * .9, mix(dist + 16, dist, e)); look.set(0, mix(5, lookY + .9, e), 0); }
      cam.position.y = Math.max(cam.position.y, .5); cam.lookAt(look);
    } else {
      const u = clamp((s - w0) / (g0 - w0) * 4, 0, 3.9999); cur = u | 0; const f = u - cur, go = ss(.42, 1, f), sd = cur % 2 ? 1 : -1;
      cam.position.set(mx * 1.1 - sd * Math.sin(go * Math.PI) * 1.7, my * .7 + Math.sin(U.uTime.value * .4) * .08 - (narrow ? Math.sin(go * Math.PI) * .9 : 0), -18 * (cur + go));
      look.set(mx * .3, 0, cam.position.z - 12); cam.lookAt(look);
      items.forEach((o, i) => { o.b = i < cur ? 1 : i > cur ? 0 : ss(.36, .95, f); o.kick *= Math.exp(-dt * 2.2); o.spin += dt * (still ? 0 : .22 + o.kick * 6);
        o.g.visible = i >= cur && i < cur + 3; o.g.position.copy(o.home); o.g.position.y += Math.sin(U.uTime.value * .6 + i) * .12;
        o.block.visible = o.b < .012; o.block.rotation.set(.22 + Math.sin(o.spin * .7) * .16 - my * .5, Math.sin(o.spin * .6) * .3 + mx * .8, .08); const turn = Math.sin(o.spin * .55) * .55;
        o.core.rotation.y = turn + mx * .6; o.core.position.y = o.b * .7; o.core.scale.setScalar(.92 * (1 + o.b * .25)); o.own.uPulse.value = o.kick + Math.sin(Math.min(o.b * 2, 1) * Math.PI) * .7 + o.b * .3; });
      const o = items[cur], c = o.own.uCol.value, k = 2.2 + o.own.uPulse.value * .9; U.uWishC.value.copy(c).multiplyScalar(k); U.uWishP.value.copy(o.g.position);
      shards.visible = o.b >= .012 && o.b < .999;
      if (shards.visible) { shards.position.copy(o.g.position); shards.scale.copy(o.g.scale); shards.quaternion.copy(o.block.quaternion); const t = 1 - Math.pow(1 - o.b, 1.8);
        seeds.forEach((d, i) => { v1.copy(d.p).addScaledVector(d.v, t); eu.set(d.e.x * t, d.e.y * t, d.e.z * t); v2.copy(d.s).multiplyScalar(1 - ss(.55, 1, o.b)); shards.setMatrixAt(i, m4.compose(v1, q4.setFromEuler(eu), v2)); }); shards.instanceMatrix.needsUpdate = true; }
    }
    cam.updateMatrixWorld();

    /* music, lanterns, petals, languages */
    midnight(Math.min(raw, .5), dawn); const beat = U.uBeat.value = still ? 0 : Math.max(audio.listen(dt), kick); flock.visible = true; petals.visible = dawn && !still;
    mine.forEach(o => { o.t += dt; o.visible = o.t < 22; if (o.visible) { o.position.y = -.5 + o.t * (.75 + o.t * .035); o.position.x = o.x + Math.sin(o.t * .6 + o.x) * .7; o.rotation.z = Math.sin(o.t * .9 + o.x) * .09; } });
    if (dawn && !guest && !still) { nextTongue -= dt; if (nextTongue < 0) { nextTongue = 6.5; tongue = (tongue + 1) % TONGUES.length; spell(''); } }

    /* fireworks */
    if (!inCave && !still && show > COUNT) { nextFire -= dt * (beat > .6 && nextFire < .7 ? 20 : 1); if (nextFire < 0) { nextFire = dawn ? 3.6 + Math.random() * 3 : 1.3 + Math.random() * 1.7; const sp = Math.min(13 * asp, 20); launch(dawn ? (Math.random() < .5 ? -1 : 1) * sp * (.75 + Math.random() * .3) : (Math.random() * 2 - 1) * sp, (narrow ? 13 : 9) + Math.random() * 7, -27 - Math.random() * 12); } }
    U.uFlashC.value.set(.5, .2, .06).multiplyScalar(inCave ? 0 : (dawn ? .4 : .55) + beat * 1.1); U.uFlashP.value.set(0, 9, -14); let best = 0;
    fires.forEach(f => { f.t += dt; f.o.visible = !inCave && f.t < 3; f.u.uT.value = f.t; if (f.t > 0 && f.t < 3) { const e = Math.exp(-f.t * 1.9) * ss(0, .06, f.t) * (dawn ? .8 : 2.2); v1.copy(f.u.uA.value).multiplyScalar(e); U.uFlashC.value.add(v1); if (e > best) { best = e; U.uFlashP.value.copy(f.u.uC.value); } } });
    U.uFlashC.value.clampScalar(0, 2.1);
    su.uMorph.value = Math.min(1, su.uMorph.value + dt / 2.1); if (dawn) { const to3 = at(ease.x, ease.y, 0); su.uPtr.value.set(to3.x, to3.y, stir); }

    /* render */
    const vx = clamp((ptr.x - lastP.x) * 9, -.6, .6), vy = clamp((ptr.y - lastP.y) * 9, -.6, .6); mTrail.uniforms.uP.value.copy(ptr); mTrail.uniforms.uV.value.set(still ? 0 : vx, still ? 0 : vy); stir = mix(stir, touched ? clamp(Math.hypot(vx, vy) * 4) : 0, 1 - Math.exp(-dt * (Math.hypot(vx, vy) > .02 ? 9 : 1.6))); lastP.copy(ptr);
    mTrail.uniforms.tPrev.value = ta.texture; fs(mTrail, tb); [ta, tb] = [tb, ta]; mFinal.uniforms.tTrail.value = ta.texture;
    if (!inCave) { fs(mSky, sky);
      rcam.fov = cam.fov; rcam.aspect = cam.aspect; rcam.updateProjectionMatrix(); rcam.position.copy(cam.position); rcam.position.y *= -1; v1.copy(look); v1.y *= -1; rcam.lookAt(v1); rcam.updateMatrixWorld();
      U.uRefl.value = 1; pass(refl, rcam, [0, 1]); U.uRefl.value = 0; }
    if (!dawn) { pass(pre, cam, [0, 2]);
      gl.setClearColor(0, 0); scene.overrideMaterial = backMat; pass(back, cam, [1]); scene.overrideMaterial = null; }
    pass(main, cam, [0, 1, 2]);
    let src = main; blooms.forEach((b, i) => { mDown.uniforms.tA.value = src.texture; mDown.uniforms.uPx.value.set(.5 / b.width, .5 / b.height); mDown.uniforms.uFirst.value = +(i === 0); fs(mDown, b); src = b; });
    for (let i = blooms.length - 1; i > 0; i--) { const b = blooms[i]; mUp.uniforms.tA.value = b.texture; mUp.uniforms.uPx.value.set(1 / b.width, 1 / b.height); fs(mUp, blooms[i - 1]); }
    const sun = mFinal.uniforms.uRay; sun.value = dawn ? .34 : inCave ? .6 + beat * .4 : 0;
    if (sun.value) { v1.copy(cam.position); if (dawn) v1.add(v2.set(0, 52, -998)); else v1.z -= 90; v1.project(cam); mRay.uniforms.uS.value.set(v1.x * .5 + .5, v1.y * .5 + .5); fs(mRay, rayT); }
    fs(mFinal, null);
    if (ticks === 2) document.body.classList.add('live');
  }
  size(); addEventListener('resize', size);
  gl.compile(scene, cam);
  document.fonts.load('700 100px Anybody', 'Happy New Year 2027').then(() => { first = true; spell(guest); }).catch(() => {});
  requestAnimationFrame(t => { prev = t; frame(t); });
  return { spell, salute, release, replay };
}
