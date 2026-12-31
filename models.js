// Everything you can see that is "him": the blob, his cardboard armor, his sword, plus shared drawing helpers.
import { skin, gooOut, CAKED } from './textures.js';
import * as THREE from 'three';

export const INK = 0x2b2a29;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 3-step light ramp so everything looks drawn with markers
const ramp = new THREE.DataTexture(new Uint8Array([150, 205, 255, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const toon = o => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.max(8, w | 0); c.height = Math.max(8, h | 0);
  const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- cardboard (brown) and tape (light tan) ---------- */
export const CARD = '#b38b66', TAPE = '#e6bf9e', MARK = '#6a5847', DARK = '#2e2c2b';
// draw helpers work in 0..1 across the panel, y going up
function pen(g, W, H, S) {
  const go = p => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W, (1 - y) * H)); }, side = p => { const [a, b] = [p[0], p.at(-1)], dx = (b[0] - a[0]) * W, dy = (a[1] - b[1]) * H, l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l, dx / l, dy / l, l]; };
  return {
    cut(p) { g.save(); g.globalCompositeOperation = 'destination-out'; go(p); g.closePath(); g.fill(); g.restore(); },
    fill(c, p) { g.fillStyle = c; go(p); g.closePath(); g.fill(); if (c === DARK) return; g.save(); go(p); g.closePath(); g.clip(); skin(g, 'armor', 0, 0, W, H, { px: S * 1.7, dx: S * .4, dy: S * .7 }); g.strokeStyle = 'rgba(52,34,22,.4)'; g.lineWidth = .035 * S; g.stroke(); g.restore(); },
    // marker: darker where the pen starts and stops, dry and streaky in between
    line(c, w, ...p) { g.strokeStyle = c; g.lineWidth = w * S; g.lineCap = g.lineJoin = 'round'; go(p); g.stroke(); const [nx, ny] = side(p); g.lineCap = 'butt'; for (let i = 0; i < 6; i++) { const o = (i / 5 - .5) * w * S * .74, d = i % 3; g.save(); g.translate(nx * o, ny * o); g.setLineDash([S * (.07 + .05 * ((i * 7) % 4)), S * (.03 + .04 * ((i * 5) % 3))]); g.lineDashOffset = i * S * .061; g.strokeStyle = ['rgba(38,26,18,.38)', 'rgba(196,158,122,.34)', 'rgba(38,26,18,.2)'][d]; g.lineWidth = w * S * (d === 1 ? .07 : .15); go(p); g.stroke(); g.restore(); } g.fillStyle = 'rgba(34,23,16,.34)'; for (const q of [p[0], p.at(-1)]) { g.beginPath(); g.arc(q[0] * W, (1 - q[1]) * H, w * S * .46, 0, 7); g.fill(); } },
    // tape: a shadow under it, crinkles, a shiny upper edge
    strip(c, w, ...p) { g.lineCap = 'butt'; const [nx, ny, ux, uy, l] = side(p), h = w * S / 2; g.strokeStyle = 'rgba(48,30,18,.20)'; for (const e of [.045, .02]) { g.lineWidth = (w + e) * S; go(p); g.stroke(); } g.strokeStyle = c; g.lineWidth = w * S; go(p); g.stroke();
      if (p.length > 2) return; const x = p[0][0] * W, y = (1 - p[0][1]) * H, q = [[x + nx * h, y + ny * h], [x - nx * h, y - ny * h], [x - nx * h + ux * l, y - ny * h + uy * l], [x + nx * h + ux * l, y + ny * h + uy * l]]; g.save(); g.beginPath(); q.forEach(v => g.lineTo(...v)); g.closePath(); g.clip(); skin(g, 'tape', 0, 0, W, H, { px: S * 1.3, dx: S * .3, dy: S * .2 }); skin(g, 'tape', 0, 0, W, H, { px: S * 1.3, dx: S * .3, dy: S * .2 });
      for (const [o, k, s] of [[h * .93, 'rgba(255,246,226,.55)', .016], [-h * .93, 'rgba(92,60,40,.34)', .018], [h * .45, 'rgba(255,248,232,.26)', .03]]) { g.strokeStyle = k; g.lineWidth = s * S; g.beginPath(); g.moveTo(x + nx * o, y + ny * o); g.lineTo(x + nx * o + ux * l, y + ny * o + uy * l); g.stroke(); } g.restore(); } };
}
let cardN = 0;
export function cardTex(w, h, draw, base = CARD) {
  const S = 360; return canvasTex(w * S, h * S, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); const at = { px: S * 1.9, dx: -(cardN * 397 % (S * 1.9)), dy: -(cardN++ * 631 % (S * 1.9)) }; if (base !== DARK) { skin(g, 'armor', 0, 0, W, H, at); skin(g, 'armor', 0, 0, W, H, { ...at, a: .55 }); if (base === TAPE) skin(g, 'tape', 0, 0, W, H, { px: S * 1.4, a: .7 }); } draw?.(pen(g, W, H, S)); if (base !== DARK) grain(g, W, H); });
}
// corrugated ridges + a few paper flecks, kept faint so it still reads as flat color
function grain(g, W, H) {
  { const e = Math.min(W, H) * .09, edge = (x0, y0, x1, y1, x, y, w, h) => { const l = g.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, 'rgba(255,232,200,.30)'); l.addColorStop(.35, 'rgba(255,232,200,.10)'); l.addColorStop(1, 'rgba(255,232,200,0)'); g.fillStyle = l; g.fillRect(x, y, w, h); }; edge(0, 0, 0, e, 0, 0, W, e); edge(0, 0, e, 0, 0, 0, e, H); edge(0, H, 0, H - e, 0, H - e, W, e); edge(W, 0, W - e, 0, W - e, 0, e, H); } // worn, paler rims
  let q = W * 7 + H | 0; const r = () => (q = (q * 16807 + 11) % 2147483647) / 2147483647;
  for (let i = 0, n = W * H / 16000; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(75,50,30,.2)' : 'rgba(255,240,215,.28)'; g.fillRect(r() * W, r() * H, 3 + r() * 6, 2.5); }
}
// a raised piece of tape or cardboard: textured faces, darker cut edges with the wavy middle showing
const slabTex = {}, edgeMat = {};
// the cut side of the cardboard: smooth papers with rounded flutes glued between them, shaded so you look into the little tunnels. Thick pieces are glued from two layers
const EDGE = { [TAPE]: ['#d9ae88', '#7d583d', '#f0d0b2'], [CARD]: ['#a98260', '#5d412d', '#c8a27e'] }, cutEdge = (color, two = false) => edgeMat[color + two] ??= (() => { const [mid, dark, paper] = EDGE[color] || ['#755439', '#33221a', '#94704f'], t = canvasTex(512, two ? 256 : 128, (g, W, H) => { const L = two ? 2 : 1, h = H / L, P = 15; for (let k = 0; k < L; k++) { g.save(); g.translate(0, k * h);
      const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, dark); l.addColorStop(.5, mid); l.addColorStop(1, dark); g.fillStyle = dark; g.fillRect(0, 0, W, h); g.globalAlpha = .28; g.fillStyle = l; g.fillRect(0, 0, W, h); g.globalAlpha = 1;
      const amp = h / 2 - P - 5, y = x => h / 2 - Math.tanh(1.7 * Math.cos(x / W * Math.PI * 8)) / Math.tanh(1.7) * amp, wave = (oy, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (let x = -8; x <= W + 8; x += 2) g.lineTo(x, y(x) + oy); g.stroke(); };
      wave(6, 15, 'rgba(24,13,7,.42)'); wave(0, 13, mid); wave(-2.5, 5, paper); for (const [q, up] of [[0, 1], [h - P, 0]]) { g.fillStyle = mid; g.fillRect(0, q, W, P); g.fillStyle = paper; g.globalAlpha = .75; g.fillRect(0, up ? q + 1 : q + 2, W, 6); g.globalAlpha = 1; g.fillStyle = 'rgba(24,13,7,.30)'; if (up) g.fillRect(0, P, W, 6); else g.fillRect(0, q - 2, W, 2); } g.restore(); }
      skin(g, 'card', 0, 0, W, H, { px: 512 }); skin(g, 'plaster', 0, 0, W, H, { px: 380, a: .6 }); }); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return toon({ map: t }); })();
function slab(parent, w, h, t, x, y, z, rx = 0, ry = 0, rz = 0, color = TAPE) {
  const k = [color, w.toFixed(1), h.toFixed(1)].join(), face = slabTex[k] ??= toon({ map: cardTex(w, h, null, color) });
  const edge = cutEdge(color, t > .068), geo = new THREE.BoxGeometry(w, h, t), U = geo.attributes.uv; for (let i = 0; i < 16; i++) { const u = U.getX(i), v = U.getY(i); i < 8 ? U.setXY(i, v * h / .2, u) : U.setXY(i, u * w / .2, v); }
  const m = new THREE.Mesh(geo, [edge, edge, edge, edge, face, face]); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const boxFace = k => p => { if (k % 2) p.strip(TAPE, .2, [.5, 0], [.5, 1]); else { p.strip(TAPE, .16, [0, .5], [1, .5]); } p.line(MARK, .05, [.2, .72], [.2, .3]); p.line(MARK, .05, [.8, .66], [.8, .24]); };
// f: { p: corners, out: which way it faces, uv, draw, mat }
function panels(faces) {
  const pos = [], uv = [], g = new THREE.BufferGeometry(), mats = [], a = V(0, 0, 0), b = V(0, 0, 0);
  faces.forEach(f => {
    let P = f.p, U = f.uv || [[0, 0], [1, 0], [1, 1], [0, 1]]; a.subVectors(P[1], P[0]); b.subVectors(P[2], P[0]); if (a.cross(b).dot(f.out) < 0) { P = [...P].reverse(); U = [...U].reverse(); }
    const st = pos.length / 3; for (let i = 1; i < P.length - 1; i++) for (const k of [0, i, i + 1]) { pos.push(...P[k].toArray()); uv.push(...U[k]); }
    g.addGroup(st, pos.length / 3 - st, mats.length); mats.push(f.mat || toon({ map: cardTex(f.w || f.p[0].distanceTo(f.p[1]), f.h || f.p[1].distanceTo(f.p[2]), f.draw, f.base) }));
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats); m.castShadow = true; return m;
}
const boxMats = [];
export function cardBox(w, h, d) {
  if (!boxMats.length) for (let k = 0; k < 6; k++) boxMats.push(toon({ map: cardTex(1.3, 1.3, boxFace(k >> 1)) }));
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMats); m.castShadow = true; return m;
}
// a side outline [z, y] (front is +z) pulled across the width; edges[i] paints the panel from point i to i+1
function prism(pr, hw, side, edges) {
  const zs = pr.map(p => p[0]), ys = pr.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), y0 = Math.min(...ys), y1 = Math.max(...ys), cz = (z0 + z1) / 2, cy = (y0 + y1) / 2, f = [];
  for (const s of [1, -1]) f.push({ p: pr.map(([z, y]) => V(s * hw, y, z)), uv: pr.map(([z, y]) => [(z - z0) / (z1 - z0), (y - y0) / (y1 - y0)]), out: V(s, 0, 0), w: z1 - z0, h: y1 - y0, draw: side });
  pr.forEach((a, i) => { const b = pr[(i + 1) % pr.length]; f.push({ p: [V(-hw, a[1], a[0]), V(hw, a[1], a[0]), V(hw, b[1], b[0]), V(-hw, b[1], b[0])], out: V(0, (a[1] + b[1]) / 2 - cy, (a[0] + b[0]) / 2 - cz), ...(edges[i] || {}) }); });
  return panels(f);
}
// the visor: one single band, bent smoothly round both front corners, with one long eye slot that follows the bend
function visor(parent, y, h, slotH) {
  const F = .5, r = .3, cz = .49, A = 1.955, back = .1, half = F + r * A + back, end = F + r * 1.76, t = .08, q = slotH / 2, cols = new Set();
  // where a point u along the band lies, and which way it faces there
  const at = u => { const a = Math.abs(u), s = Math.sign(u) || 1; if (a <= F) return [u, cz + r, 0, 1]; const f = Math.PI / 2 - Math.min(A, (a - F) / r), n = [Math.cos(f), Math.sin(f)], o = Math.max(0, a - F - r * A); return [s * (F + r * n[0] + o * n[1]), cz + r * n[1] - o * n[0], s * n[0], n[1]]; };
  for (let k = 0; k <= 48; k++) cols.add(+(half * k / 48).toFixed(4)); for (let k = 0; k <= 8; k++) cols.add(+(end - q * (1 - Math.sin(k / 8 * Math.PI / 2))).toFixed(4)); const right = [...cols].sort((a, b) => a - b), U = [...right.slice(1).reverse().map(u => -u), ...right];
  const gap = u => { const e = (Math.abs(u) - (end - q)) / q; return e >= 1 ? 0 : e <= 0 ? q : q * Math.sqrt(1 - e * e); }, pos = [], nor = [], uv = [], parts = [[], [], []];
  const P = (u, v, deep) => { const [x, z, nx, nz] = at(u); return [x - nx * t * deep, y + v, z - nz * t * deep]; }, N = u => { const [, , x, z] = at(u); return [x, 0, z]; };
  const quad = (k, a, b, c, d, n, w) => [0, 1, 2, 0, 2, 3].forEach(i => parts[k].push([[a, b, c, d][i], n[i], w[i]]));
  const b = h / 2, V2 = v => v / h + .5, U2 = u => u / half / 2 + .5;
  for (let i = 0; i < U.length - 1; i++) { const u = U[i], w = U[i + 1], g0 = gap(u), g1 = gap(w), nu = N(u), nw = N(w), iu = nu.map(x => -x), iw = nw.map(x => -x);
    for (const [lo0, lo1, hi0, hi1] of [[g0, g1, b, b], [-b, -b, -g0, -g1]]) { const T = [[U2(u), V2(lo0)], [U2(w), V2(lo1)], [U2(w), V2(hi1)], [U2(u), V2(hi0)]]; quad(0, P(u, lo0, 0), P(w, lo1, 0), P(w, hi1, 0), P(u, hi0, 0), [nu, nw, nw, nu], T); quad(0, P(w, lo1, 1), P(u, lo0, 1), P(u, hi0, 1), P(w, hi1, 1), [iw, iu, iu, iw], [T[1], T[0], T[3], T[2]]); }
    for (const s of [1, -1]) { const n = [0, s, 0], e = [P(u, s * b, 0), P(w, s * b, 0), P(w, s * b, 1), P(u, s * b, 1)], T = [[u / .2, 0], [w / .2, 0], [w / .2, 1], [u / .2, 1]]; s > 0 ? quad(1, ...e, [n, n, n, n], T) : quad(1, e[1], e[0], e[3], e[2], [n, n, n, n], [T[1], T[0], T[3], T[2]]); if (g0 || g1) { const m2 = [0, -s, 0], c = [P(u, s * g0, 0), P(w, s * g1, 0), P(w, s * g1, 1), P(u, s * g0, 1)]; s > 0 ? quad(2, c[1], c[0], c[3], c[2], [m2, m2, m2, m2], T) : quad(2, ...c, [m2, m2, m2, m2], T); } } }
  for (const s of [1, -1]) { const u = s * half, [, , nx, nz] = at(u), n = [s * nz, 0, -s * nx], e = [P(u, -b, 0), P(u, -b, 1), P(u, b, 1), P(u, b, 0)], T = [[0, 0], [0, 1], [h / .2, 1], [h / .2, 0]]; s > 0 ? quad(1, ...e, [n, n, n, n], T) : quad(1, e[1], e[0], e[3], e[2], [n, n, n, n], [T[1], T[0], T[3], T[2]]); }
  const g = new THREE.BufferGeometry(); let st = 0; parts.forEach((p, k) => { for (const [a, n, w] of p) { pos.push(...a); nor.push(...n); uv.push(...w); } g.addGroup(st, p.length, k); st += p.length; });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, [toon({ map: cardTex(half * 2, h, null, TAPE), side: THREE.DoubleSide }), cutEdge(TAPE, true), toon({ color: 0xb98e6b, side: THREE.DoubleSide })]); m.castShadow = m.receiveShadow = true; parent.add(m);
  { const L = [], ends = end + .06; for (let i = 0; i < 48; i++) { const u = ends * (i / 24 - 1), w = ends * ((i + 1) / 24 - 1), e = [P(u, -q - .05, .97), P(w, -q - .05, .97), P(w, q + .05, .97), P(u, q + .05, .97)]; for (const k of [0, 1, 2, 0, 2, 3]) L.push(...e[k]); } const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); m.lining = new THREE.Mesh(d, new THREE.MeshBasicMaterial({ color: 0x1f1d1c, side: THREE.DoubleSide })); parent.add(m.lining); } // darkness right behind the slot, bent the same way
  return m;
}
const inside = { mat: toon({ color: 0x4d3f33 }) };

/* ---------- armor + sword ---------- */
export function makeHelmet() {           // origin = bottom centre. Peaked roof, eye slot that wraps round the corners
  const hw = .62, m = prism([[.6, 0], [.645, .33], [-.07, .84], [-.62, .47], [-.61, 0]], hw,
    p => { p.fill(TAPE, [[1, 0], [1, .4], [.66, .4], [.66, 0]]); p.cut([[1.01, .02], [1.01, .39], [.69, .39], [.69, .02]]); p.strip(TAPE, .07, [0, .03], [.72, .03]); },
    [{ mat: new THREE.MeshBasicMaterial({ visible: false }) },
      { draw: p => { p.strip(TAPE, .46, [.5, 0], [.5, 1]); } },
      { draw: p => { p.strip(TAPE, .2, [.55, 0], [.55, 1]); } },
      { draw: p => { p.strip(TAPE, .12, [0, .2], [1, .2]); } }, inside]);
  // eye slot: the band sticks out, the dark gap sits deep behind it
  const v = visor(m, .185, .42, .135); for (const q of m.material) { q.side = THREE.DoubleSide; q.alphaTest = .5; } m.see = on => { v.lining.visible = !on; };
  for (const s of [1, -1]) { slab(m, 1.0, .128, .1, s * .65, .055, -.12, 0, s * Math.PI / 2); }
  // roof: raised strips running over a ridge cap
  const fr = Math.atan2(.51, .715), bk = Math.atan2(.37, .55);
  slab(m, .46, .86, .06, 0, .6, .305, fr - Math.PI / 2); slab(m, .2, .62, .06, -.27, .665, -.355, -Math.PI / 2 - bk + Math.PI); slab(m, .11, .62, .06, .27, .665, -.355, Math.PI / 2 - bk);
  slab(m, 1.41, .128, .1, 0, .055, -.62); slab(m, 1.27, .19, .1, 0, .835, -.07, -Math.PI / 2, 0, 0, CARD); slab(m, 1.3, .11, .07, 0, .43, -.63);
  const DROP = .3;
  for (const s of [1, -1]) {             // shoulder pads: two thin plates that meet in a fold, the point facing forward. Light rim, darker middle
    const to = (px, py, x) => V(s * (hw + x), .64 - (py - 150) * .00138, .37 - (px - 110) * .00138), A = [110, 330, .13], K = [370, 150, .14], T = [690, 200, .105], R = [675, 610, .19], N = [490, 520, .28], L = [305, 610, .20], thick = .045, back = q => V(q.x - s * thick, q.y, q.z), f = [];
    for (const [P, mid, sign] of [[[A, K, N, L], [[190, 350], [320, 270], [400, 465], [315, 510]], 1], [[K, T, R, N], [[495, 245], [605, 260], [620, 495], [575, 465]], -1]]) {
      const xs = P.map(q => q[0]), ys = P.map(q => q[1]), x0 = Math.min(...xs), y1 = Math.max(...ys), w = Math.max(...xs) - x0, h = y1 - Math.min(...ys), U = q => [(q[0] - x0) / w, (y1 - q[1]) / h], o = P.map(q => to(...q)), size = { uv: P.map(U), w: w * .00138, h: h * .00138, base: TAPE };
      f.push({ p: o, out: V(s, 0, 0), ...size, draw: p => p.fill(CARD, mid.map(U)) }, { p: o.map(back), out: V(-s, 0, 0), ...size });
      const c = o.reduce((v, q) => v.add(q), V(0, 0, 0)).divideScalar(4); o.forEach((q, i) => { const k = o[(i + 1) % 4], a2 = P[i], b2 = P[(i + 1) % 4]; if ((a2 === K && b2 === N) || (a2 === N && b2 === K)) return; const l = q.distanceTo(k) / .2; f.push({ p: [q, k, back(k), back(q)], uv: [[0, 0], [l, 0], [l, 1], [0, 1]], out: V(0, (q.y + k.y) / 2 - c.y, (q.z + k.z) / 2 - c.z), mat: cutEdge(TAPE) }); });
    }
    // hung from its top edge so it can flap: turning the hinge lifts the pad outwards
    const pad = panels(f), hinge = new THREE.Group(); hinge.position.set(s * (hw + .02), .55 - DROP, -.2); pad.position.set(-s * (hw + .02), -.55, .2); /* lower down on the sides, or they look like ears */ slab(pad, .13, .045, .3, s * (hw + .045), .56, -.06); hinge.add(pad); m.add(hinge); (m.pads ??= []).push({ hinge, s, a: 0, w: 0 });
  }
  return m;
}
export function makeChest() {            // front leans in at the bottom, back panel hangs lower
  const hw = .575, m = prism([[.5, .17], [.58, .64], [-.58, .64], [-.56, 0]], hw,
    p => { p.strip(TAPE, .1, [.0, .27], [1.1, .36]); p.fill('#5a4838', [[.2, 1], [.62, 1], [.6, .42], [.52, .3], [.3, .3], [.22, .42]]); },
    [{ draw: p => { p.strip(TAPE, .13, [0, .14], [1, .14]); p.strip(TAPE, .4, [.5, 0], [.5, 1]); } }, inside,
      { draw: p => { p.strip(TAPE, .13, [0, .1], [1, .1]); } }, inside]);
  // raised rim round the bottom, a taped-on front plate, side straps and a back panel
  slab(m, 1.38, .15, .11, 0, .225, .535, .17); slab(m, 1.29, .13, .09, 0, .07, -.565);
  for (const s of [1, -1]) { const a = Math.atan2(.17, 1.06); slab(m, 1.12, .12, .08, s * .595, .15, -.02, 0, s * Math.PI / 2, -s * a); slab(m, .1, .34, .07, s * .575, .38, .34, 0, s * Math.PI / 2, 0, CARD); }
  slab(m, .4, .36, .1, 0, .47, .575, .17); slab(m, .7, .3, .06, 0, .37, -.585, 0, 0, 0, CARD);
  // inner collar that slides up inside the helmet, so there is never a gap between the two
  const collar = new THREE.Mesh(new THREE.BoxGeometry(1.1, .36, 1.06), toon({ map: cardTex(1.1, .36, null, '#93704f') })); collar.position.set(0, .7, 0); m.add(collar); m.see = on => { collar.scale.y = on ? .36 : 1; collar.position.y = on ? .585 : .7; };
  return m;
}
export const GRIP = -.42;                 // where the hand holds it, below the blade
export function makeSword() {             // origin = bottom of the blade, blade points +Y
  const P = [[-.235, 0], [.235, 0], [.385, 1.22], [0, 1.56], [-.385, 1.22]], T = .055, uv = P.map(([x, y]) => [(x + .385) / .77, y / 1.56]);
  const art = p => {
    p.fill(CARD, [[.1, .72], [.5, .92], [.9, .72], [.74, .17], [.26, .17]]);
   
   
    p.strip(TAPE, .1, [.5, 0], [.5, .82]);
  };
  const f = [1, -1].map(s => ({ p: P.map(q => V(q[0], q[1], s * T)), uv, out: V(0, 0, s), w: .77, h: 1.56, base: TAPE, draw: art }));
  P.forEach((q, i) => { const r = P[(i + 1) % 5]; f.push({ p: [V(q[0], q[1], T), V(r[0], r[1], T), V(r[0], r[1], -T), V(q[0], q[1], -T)], out: V((q[0] + r[0]) / 2, (q[1] + r[1]) / 2 - .75, 0), uv: [[0, 0], [q[0] === r[0] ? 1 : Math.hypot(q[0] - r[0], q[1] - r[1]) / .2, 0], [Math.hypot(q[0] - r[0], q[1] - r[1]) / .2, 1], [0, 1]], mat: cutEdge(TAPE, true) }); });
  const m = panels(f); slab(m, .08, 1.24, .18, 0, .64, 0); const dark = toon({ color: 0x363433 }), wrapT = canvasTex(128, 512, (g, W, H) => { g.fillStyle = '#2a2726'; g.fillRect(0, 0, W, H); for (let i = -2; i < 12; i++) { const y = i * 48; for (const [o, c, w] of [[4, '#171514', 44], [0, '#46413e', 36], [-10, '#645d58', 7], [11, '#353130', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-10, y + o + 52); g.lineTo(W + 10, y + o - 4); g.stroke(); } } skin(g, 'plaster', 0, 0, W, H, { px: 256 }); }), wrap = toon({ map: wrapT }), knob = toon({ map: canvasTex(128, 128, (g, W, H) => { g.fillStyle = '#403c3a'; g.fillRect(0, 0, W, H); skin(g, 'iron', 0, 0, W, H, { px: 200 }); }) });
  const collar = new THREE.Mesh(new THREE.BoxGeometry(.32, .24, .22), toon({ map: cardTex(.32, .24, null, TAPE) })); collar.position.y = -.12;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.037, .044, .42, 12), wrap), ball = new THREE.Mesh(new THREE.SphereGeometry(.075, 16, 12), knob); rod.position.y = -.44; ball.position.y = -.67;
  for (const c of [collar, rod, ball]) { c.castShadow = true; m.add(c); } return m;
}

/* ---------- the blob ---------- */
const H = 1.5;
// Body, two legs, and an arm hanging on each side. This distance function is turned into the mesh below.
const hyp = Math.hypot, cl = x => Math.min(1, Math.max(0, x));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const dBody = (x, y, z) => { const v = y > .72 ? .78 : .56; return (hyp(x / .6, (y - .72) / v, z / .57) - 1) * .57; };
const dLeg = (x, y, z) => { const t = cl((.62 - y) / .36); return hyp(Math.abs(x) - .27, (y - (.62 - .36 * t)) * 1.04, z * .84) - .25; };
const dArm = (x, y, z) => { x = Math.abs(x) - .44; y -= 1.02; z += .05; const t = cl((x * .27 - y * .80) / .713); return hyp(x - .27 * t, y + .80 * t, z) - (.165 + .012 * t); };
const dBlob0 = (x, y, z) => smin(smin(dBody(x, y, z), dLeg(x, y, z), .06), dArm(x, y, z), .07);
// on a rare boot: two big round cheeks at the back
const CK = [.3, .56, -.6, .4], dBlob = CAKED ? (x, y, z) => smin(dBlob0(x, y, z), hyp(Math.abs(x) - CK[0], y - CK[1], z - CK[2]) - CK[3], .07) : dBlob0;

export const gooT = { value: 0 }, inBlob = (x, y, z) => dBlob(x, y, z);
const gooMat = new THREE.ShaderMaterial({ uniforms: { t: gooT, fizz: { value: 1 }, dye: { value: 0 }, lo: { value: new THREE.Color() }, hi: { value: new THREE.Color() } }, // fizz: painted bubbles, for the small ones who have no real ones
 
  vertexShader: `attribute vec3 rest; varying vec3 vR,vN,vV,vO; void main(){ vR=rest; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; vO=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position; gl_Position=projectionMatrix*m; }`,
  fragmentShader: `uniform float t,fizz,dye; uniform vec3 lo,hi; varying vec3 vR,vN,vV,vO;
  float h1(vec3 p){ p=fract(p*.3183+vec3(.11,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
  // little air bubbles that hang inside the goo and slowly float up. x: how much bubble, y: its bright rim and glint
  vec2 bub(vec3 p,float s,float keep){ p=p*s; p.y-=t*.16; vec3 c=floor(p); float a=h1(c+3.1); if(a<keep) return vec2(0.); float r=.10+.20*h1(c+9.7); vec3 o=c+.5+(vec3(h1(c+1.3),h1(c+5.9),h1(c+7.7))-.5)*(1.-2.*r)*.95, d=p-o; vec3 w=normalize(vO); d-=w*dot(d,w); float q=length(d)/r;
    return vec2(1.-smoothstep(.86,1.,q), smoothstep(.62,.82,q)*(1.-smoothstep(.9,1.,q))+1.-smoothstep(.16,.26,length(d/r-(vec3(-.32,.42,.2)-w*dot(vec3(-.32,.42,.2),w))))); }
  void main(){
    vec3 N=normalize(vN), V=normalize(vV), O=normalize(vO), L=normalize(vec3(-.55,.7,.45));
    float nv=max(dot(N,V),0.), h=vR.y/${H.toFixed(1)}, wob=n3(vR*4.+vec3(0.,-t*.12,0.))*.6+n3(vR*9.)*.4-.5;
    float f=.62*dot(N,L)+.62*h+wob*.13, e=.03;
    vec3 c=mix(vec3(.31,.62,.02),vec3(.50,.86,.07),smoothstep(-.02-e,-.02+e,f));
    c=mix(c,vec3(.64,.94,.27),smoothstep(.44-e,.44+e,f)); c=mix(c,vec3(.77,.98,.48),smoothstep(.80-e,.80+e,f)); c=mix(c,vec3(.87,1.,.68),smoothstep(1.06-e,1.06+e,f));
    // looking into him: deeper colour in the middle, cloudy swirls further in
    float deep=smoothstep(.45,1.,nv); vec3 in1=vR-O*.22; float sw=n3(in1*3.2+vec3(0.,-t*.1,t*.05)); c*=mix(vec3(1.),vec3(.86,.93,.72),deep*smoothstep(.45,.62,sw)*.85);
    vec2 b1=bub(vR-O*.10,6.2,.62), b2=bub(vR-O*.26+4.,3.9,.66); b1*=fizz; b2*=fizz; c=mix(c,c*vec3(1.13,1.06,1.25)+vec3(.03,.03,.04),b2.x*.5*nv); c=mix(c,vec3(.90,1.,.70),b2.y*.42*nv); c=mix(c,c*vec3(1.16,1.07,1.3)+.03,b1.x*.6*nv); c=mix(c,vec3(.96,1.,.84),b1.y*.72*nv);
    // light that comes out through the thin edges, then the wet shine
    float rim=pow(1.-nv,2.2); c=mix(c,vec3(.86,1.,.42),smoothstep(.30,.62,rim)*.55*(.45+.55*smoothstep(-.4,.6,dot(N,L))));
    float s=dot(N,normalize(V+L)), s2=dot(N,normalize(V+normalize(vec3(.7,.25,.5)))); c=mix(c,vec3(1.,1.,.96),smoothstep(.972,.982,s+wob*.012)*.88+smoothstep(.915,.965,s)*.16+smoothstep(.988,.993,s2)*.4);
    if(dye>0.) c=mix(lo,hi,smoothstep(.42,1.,dot(c,vec3(.3,.6,.1))));
    ${gooOut}
  }` });
// the same goo in another colour, from its shade to its light
export function dyedGoo(lo, hi) { const m = gooMat.clone(); m.uniforms.t = gooT; m.uniforms.dye.value = 1; m.uniforms.lo.value.setRGB(...lo); m.uniforms.hi.value.setRGB(...hi); return m; }

// turn a distance function into a smooth mesh (surface nets)
export function nets(dBlob, S, O, N) {
  const [a, b, c] = N, F = new Float32Array(a * b * c), at = (i, j, k) => i + a * (j + b * k);
  for (let k = 0; k < c; k++) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) F[at(i, j, k)] = dBlob(O[0] + i * S, O[1] + j * S, O[2] + k * S);
  const p = [], ix = [], id = new Int32Array(a * b * c).fill(-1), E = [];
  for (let u = 0; u < 8; u++) for (const w of [1, 2, 4]) if (!(u & w)) E.push([u, u | w]);
  for (let k = 0; k < c - 1; k++) for (let j = 0; j < b - 1; j++) for (let i = 0; i < a - 1; i++) {
    let n = 0, s = [0, 0, 0]; const v = u => F[at(i + (u & 1), j + (u >> 1 & 1), k + (u >> 2))];
    for (const [u, w] of E) { const A = v(u), B = v(w); if (A < 0 === B < 0) continue; const t = A / (A - B); n++; for (let q = 0; q < 3; q++) { const m = u >> q & 1, r = w >> q & 1; s[q] += m + (r - m) * t; } }
    if (!n) continue; id[at(i, j, k)] = p.length / 3;
    let P = [i, j, k].map((q, m) => O[m] + (q + s[m] / n) * S);
    for (let r = 0; r < 3; r++) { const e = .004, d = dBlob(...P), g = [0, 1, 2].map(m => { const x = [...P]; x[m] += e; return (dBlob(...x) - d) / e; }), l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2; P = P.map((x, m) => x - g[m] * d / l * .8); }
    p.push(...P);
  }
  const st = [1, a, a * b];
  for (let k = 1; k < c - 1; k++) for (let j = 1; j < b - 1; j++) for (let i = 1; i < a - 1; i++) {
    const o = at(i, j, k);
    for (let q = 0; q < 3; q++) {
      const A = F[o], B = F[o + st[q]]; if (A < 0 === B < 0) continue; const u = st[(q + 1) % 3], w = st[(q + 2) % 3];
      const [x, y, z, t] = [id[o], id[o - u], id[o - u - w], id[o - w]]; A < 0 ? ix.push(x, y, z, x, z, t) : ix.push(x, z, y, x, t, z);
    }
  }
  return { p, ix };
}
const blobRest = (() => {
  const { p, ix } = nets(dBlob, .046, CAKED ? [-1.0, -.12, -1.1] : [-1.0, -.12, -.72], CAKED ? [44, 38, 40] : [44, 38, 32]);
  // how much each point belongs to a leg / an arm
  const n = p.length / 3, leg = new Float32Array(n), arm = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], dA = dArm(x, y, z), r = Math.min(dLeg(x, y, z), dBody(x, y, z));
    arm[i] = cl((r - dA) / .1 + .4) * cl((1.1 - y) / .35); leg[i] = (1 - arm[i]) * cl((.6 - y) / .4) * (CAKED ? 1 - cl((-z - .3) / .25) : 1);
  }
  return { p: new Float32Array(p), ix, leg, arm };
})();

export class Blob {
  constructor() {
    // jelly: a belly on a spring, a twist, and ripples that run up him when he lands
    this.belly = V(0, 0, 0); this.twist = 0; this.ripple = 0; this.wave = 0;
    this.group = new THREE.Group();
    const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(blobRest.p.slice(), 3)); g.setIndex(blobRest.ix); return g; };
    this.geo = geo(); this.geo.setAttribute('rest', new THREE.BufferAttribute(blobRest.p, 3));
    this.gooT = gooT; this.mesh = new THREE.Mesh(this.geo, gooMat); this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    const eg = new THREE.SphereGeometry(.1, 16, 12), em = new THREE.MeshBasicMaterial({ color: INK });
    this.eyes = [[-.25, .99], [.25, 1.07]].map(([x, y]) => {
      const e = new THREE.Mesh(eg, em); this.group.add(e); const gl = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0xffffff })); gl.scale.set(.27, .3, .3); gl.position.set(-.032, .042, .082); e.add(gl); const g2 = gl.clone(); g2.scale.multiplyScalar(.5); g2.position.set(.03, -.036, .086); e.add(g2);
      let z = .6; for (let i = 0; i < 20; i++) z -= dBlob(x, y, z); e.rest = [x, y, z]; return e;
    });
    this.squash = 1; this.lag = V(0, 0, 0);
    // index 0 = his left side (+x), 1 = his right side (-x)
    this.legs = [[0, 0], [0, 0]]; this.arms = [0, 0]; this.raise = [0, 0]; this.tuck = [0, 0]; this.blink = 0; this.deform();
  }
  point(x, y, z, leg, arm, out) {
    if (arm && this.raise[x > 0 ? 0 : 1]) { const e = x > 0 ? 1 : -1, a = e * this.raise[x > 0 ? 0 : 1] * arm * 1.35 * (1 - this.tuck[x > 0 ? 0 : 1]), c = Math.cos(a), n = Math.sin(a), dx = x - e * .4, dy = y - 1.06; x = e * .4 + dx * c - dy * n; y = 1.06 + dx * n + dy * c; } // arms swing up from the shoulder
    const x0 = x, y0 = y, z0 = z, s = this.squash, w = 1 / Math.sqrt(s), h = y / H, hh = h * h, k = x > 0 ? 0 : 1, sg = x > 0 ? 1 : -1; let Y = y * s, Z = z * w;
    if (leg) { const m = cl(x0 / .14 + .5), [l, r] = this.legs; Y += (r[0] + (l[0] - r[0]) * m) * leg; Z += (r[1] + (l[1] - r[1]) * m) * leg; } // the goo between the legs moves with both of them
    if (arm) { const t = this.tuck[k] * arm; x += (sg * .42 - x) * t; Y += (.85 - Y) * t; Z += this.arms[k] * arm * (1.2 - y); x += sg * Math.abs(this.arms[k]) * .3 * arm; }
    let X = x * w;
    const mid = Math.max(0, 1 - ((y0 - .62) / .55) ** 2) * (1 - arm); X += this.belly.x * mid; Y += this.belly.y * mid; Z += this.belly.z * mid;
    if (CAKED && z0 < -.35) { const q = cl((-z0 - .35) / .5), l = this.legs[k]; X += this.belly.x * q * 1.6; Y += this.belly.y * q * 2.2 + l[0] * q * .55; Z += this.belly.z * q * 1.2; }
    if (this.ripple > .002) { const r = this.ripple * Math.sin(y0 * 9 - this.wave) * mid; X += x0 * r; Z += z0 * r; }
    if (this.twist) { const a = this.twist * hh, c = Math.cos(a), n = Math.sin(a), t = X * c + Z * n; Z = Z * c - X * n; X = t; }
    out[0] = X + this.lag.x * hh; out[1] = Y; out[2] = Z + this.lag.z * hh; return out;
  }
  deform() {
    const { p: R, leg, arm } = blobRest, P = this.geo.attributes.position, o = [0, 0, 0];
    for (let i = 0; i < P.count; i++) { this.point(R[i * 3], R[i * 3 + 1], R[i * 3 + 2], leg[i], arm[i], o); P.setXYZ(i, o[0], o[1], o[2]); }
    this.geo.computeVertexNormals(); P.needsUpdate = true;
    for (const e of this.eyes) { this.point(...e.rest, 0, 0, o); e.position.set(o[0], o[1], o[2]); e.scale.set(1, Math.max(.12, 1 - this.blink), .5); e.rotation.y = Math.atan2(e.rest[0], e.rest[2]); }
  }
}
/* ---------- his portrait, for banners and flags: the real model seen from the front, drawn by hand with a pen and crayons ---------- */
const INKS = { green: ['#93df2b', '#6fbf12', '#62b00d', '#c3f56a', '#e6ffb4', '#a9ea45', '#2d5312', '#f2ffd2'], pink: ['#f283b4', '#d75291', '#c43f80', '#ffb9d8', '#ffe3f0', '#f79bc5', '#6e1d43', '#ffeaf4'], blue: ['#55c3d9', '#2b97b3', '#1f86a3', '#9be6f2', '#dcfaff', '#74d2e4', '#123f52', '#e6fbff'], gold: ['#f5c13f', '#d9962a', '#c5821d', '#ffe08a', '#fff4cc', '#f8cf62', '#5e3a10', '#fff6da'] }, faces = {};
export function slimePic(tone = 'green') { if (faces[tone]) return faces[tone]; const [K0, K1, K2, K3, K4, K5, KL, KS] = INKS[tone], N = 640, M = 160, S = 2.0 / M, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), Z = N / M; let sd = 31; const r = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * (sd - 1) / 2147483646; };
  // trace the outside of the model as seen from the front
  const F = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = (i + .5 - M / 2) * S, y = 1.72 - (j + .5) * S; let m = 9; for (let z = -.5; z < .75; z += .05) m = Math.min(m, dBlob0(x, y, z)); F[j * M + i] = m; } const inside = (i, j) => i >= 0 && j >= 0 && i < M && j < M && F[j * M + i] < 0;
  let j0 = 0; while (!inside(M / 2, j0)) j0++; const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], line = []; let px = M / 2, py = j0, dir = 0; for (let k = 0; k < 4000; k++) { line.push([px, py]); let t = 0; for (; t < 8; t++) { const d = (dir + 6 + t) % 8, [a, b] = dirs[d]; if (inside(px + a, py + b)) { px += a; py += b; dir = d; break; } } if (k > 4 && px === M / 2 && py === j0) break; }
  // an unsteady hand: every seventh point, smoothed and a bit off
  const pts = []; for (let k = 0; k < line.length; k += 7) { let a = 0, b = 0; for (let e = -4; e <= 4; e++) { const q = line[(k + e + line.length) % line.length]; a += q[0] / 9; b += q[1] / 9; } pts.push([(a + .5) * Z + r(-3.2, 3.2), (b + .5) * Z + r(-3.2, 3.2)]); }
  const curve = (l, off = 0, closed = true) => { const n = l.length, q = l.map(p => [p[0] + r(-off, off), p[1] + r(-off, off)]); g.beginPath(); const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (closed) { g.moveTo(...mid(q[n - 1], q[0])); for (let i = 0; i < n; i++) g.quadraticCurveTo(...q[i], ...mid(q[i], q[(i + 1) % n])); g.closePath(); } else { g.moveTo(...q[0]); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(...q[i], ...mid(q[i], q[i + 1])); g.lineTo(...q[n - 1]); } }, at = (x, y) => [(x / S + M / 2) * Z, (1.72 - y) / S * Z];
  g.lineCap = g.lineJoin = 'round';
  // flat green, painted a little past the lines in one corner and short of them in another
  g.save(); g.translate(5, 4); curve(pts); g.fillStyle = K0; g.fill(); g.restore(); g.save(); curve(pts); g.clip();
  // crayon: dark strokes low on the right, light ones up on the left, all in one direction
  const hatch = (n, x0, x1, y0, y1, col, w) => { for (let i = 0; i < n; i++) { const [X, Y] = at(r(x0, x1), r(y0, y1)), l = r(26, 74); g.strokeStyle = col; g.globalAlpha = r(.25, .7); g.lineWidth = r(w * .5, w * 1.3); g.beginPath(); g.moveTo(X - l * .5, Y + l * .5); g.quadraticCurveTo(X + r(-5, 5), Y + r(-5, 5), X + l * .5, Y - l * .5); g.stroke(); } g.globalAlpha = 1; };
  hatch(130, -.7, .8, .05, .62, K1, 8); hatch(90, .1, .8, .1, 1.1, K2, 7); hatch(100, -.55, .25, .75, 1.55, K3, 8); hatch(26, -.45, 0, 1.1, 1.5, K4, 7); hatch(60, -.8, .8, 0, 1.5, K5, 5);
  g.restore();
  // the pen: twice round, not quite on the same line, thicker in some places
  g.strokeStyle = KL; for (const [off, w, al] of [[1.6, 11, 1], [4.5, 5, .85]]) { g.globalAlpha = al; g.lineWidth = w; curve(pts, off); g.stroke(); } for (let i = 0; i < pts.length; i += 5) { g.lineWidth = r(10, 16); g.globalAlpha = .9; curve([pts[i], pts[(i + 1) % pts.length], pts[(i + 2) % pts.length]], 1, false); g.stroke(); } g.globalAlpha = 1;
  // the fold of each arm, little bubbles, a wet spot
  g.lineWidth = 8; for (const e of [-1, 1]) { curve([[e * .44, .92], [e * .47, .72], [e * .455, .52], [e * .43, .36]].map(p => at(...p)), 2, false); g.stroke(); }
  g.strokeStyle = KS; g.lineWidth = 5; for (const [x, y, q] of [[-.24, .60, .055], [.10, .73, .035], [.30, .66, .045], [-.03, .42, .04], [.18, .36, .05], [-.62, .42, .035], [.60, .52, .04]]) { const l = Array.from({ length: 9 }, (_, i) => { const a = i / 7 * 6.283; return at(x + Math.cos(a) * q * r(.9, 1.12), y + Math.sin(a) * q * r(.9, 1.12)); }); curve(l, 0, false); g.stroke(); }
  g.lineWidth = 15; g.strokeStyle = '#ffffff'; curve([[-.34, 1.18], [-.28, 1.30], [-.17, 1.39]].map(p => at(...p)), 1, false); g.stroke(); g.lineWidth = 13; curve([[-.38, 1.07], [-.379, 1.08], [-.378, 1.085]].map(p => at(...p)), 0, false); g.stroke();
  // eyes: ink scribbled round until they are black
  for (const [x, y] of [[-.25, .99], [.25, 1.07]]) { g.fillStyle = g.strokeStyle = '#1f1d1c'; const l = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283; return at(x + Math.cos(a) * .098 * r(.93, 1.08), y + Math.sin(a) * .115 * r(.93, 1.08)); }); curve(l); g.fill(); g.lineWidth = 4; for (let k = 0; k < 2; k++) { curve(l, 5); g.stroke(); } g.fillStyle = '#fff'; for (const [a, b, q] of [[-.034, .045, .034], [.034, -.04, .017]]) { curve(Array.from({ length: 7 }, (_, i) => at(x + a + Math.cos(i * .8976) * q * r(.85, 1.15), y + b + Math.sin(i * .8976) * q * r(.85, 1.15)))); g.fill(); } }
  return faces[tone] = c; }
/* ---------- the jar on his back, made like the glass cages: flat panes with white edges and a slanted shine, goo that fills it wall to wall, and a pair of eyes for everyone in it ---------- */
const LEAN = .62; export const JAR = { x: -.30 + Math.sin(LEAN) * .48, y: .66 - Math.cos(LEAN) * .48, z: -1.06, r: .39, h: .96 }; // it hangs at a slant, in line with the sword
export function makeJar() { const g = new THREE.Group(), { r, h } = JAR, CH = .30, ring = (k, y) => [[-1 + CH, -1], [1 - CH, -1], [1, -1 + CH], [1, 1 - CH], [1 - CH, 1], [-1 + CH, 1], [-1, 1 - CH], [-1, -1 + CH]].map(([x, z]) => new THREE.Vector3(x * r * k, y, z * r * k)), wide = y => y < h * .70 ? 1 : y < h * .84 ? 1 - .30 * (y - h * .70) / (h * .14) : .70;
  const P = [], U = [], Z = [], pane = (q, w, t, shine) => { for (const k of [0, 2, 1, 0, 3, 2]) { P.push(q[k].x, q[k].y, q[k].z); U.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][k]); Z.push(w, t, shine); } }, belt = (k0, y0, k1, y1, shine) => { const a = ring(k0, y0), b = ring(k1, y1); for (let i = 0; i < 8; i++) { const n = (i + 1) % 8; pane([a[i], a[n], b[n], b[i]], a[i].distanceTo(a[n]), a[i].distanceTo(b[i]), shine && i % 2 === 0 ? 1 : 0); } }; belt(1, 0, 1, h * .70, true); belt(1, h * .70, .70, h * .84); belt(.70, h * .84, .70, h * .97);
  const gg = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', P, 3], ['uv', U, 2], ['sz', Z, 3]]) gg.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  const glass = new THREE.Mesh(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 sz; varying vec2 u; varying vec3 s; void main(){ u=uv; s=sz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying vec3 s; void main(){ vec2 q=min(u,1.-u), m=q*s.xy; float d=(1.-u.x)+u.y*.55; bool sh=s.z>.5&&((d>.44&&d<.60)||(d>.68&&d<.73))&&q.x>.09&&q.y>.10; vec4 c=sh?vec4(1.,1.,1.,.72):vec4(.85,.97,1.,.12); if(min(m.x,m.y)<.013) c=vec4(1.,1.,1.,.72); gl_FragColor=c; }' })); glass.renderOrder = 4;
  const lid = new THREE.Group(), cork = new THREE.Mesh(new THREE.CylinderGeometry(r * .80, r * .76, h * .15, 8, 1).rotateY(Math.PI / 8), toon({ map: canvasTex(128, 64, (c, W, H) => { c.fillStyle = '#c99a62'; c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { c.fillStyle = i % 3 ? 'rgba(110,66,30,.35)' : 'rgba(255,232,190,.45)'; c.fillRect((i * 37) % W, (i * 53) % H, 2 + i % 5, 2 + i % 3); } }) })); cork.position.y = h * 1.03; cork.castShadow = true; lid.add(cork); g.add(lid);
  // two leather straps, following the panes, and the plate that holds it on his back
  const strap = new THREE.MeshToonMaterial({ color: 0x75553a, gradientMap: ramp, side: THREE.DoubleSide }); for (const y of [h * .09, h * .60]) { const a = ring(1.05, y - .032), b = ring(1.05, y + .032), v = []; for (let i = 0; i < 8; i++) { const n = (i + 1) % 8; for (const q of [a[i], a[n], b[n], a[i], b[n], b[i]]) v.push(q.x, q.y, q.z); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); m.computeVertexNormals(); g.add(new THREE.Mesh(m, strap)); const b2 = new THREE.Mesh(new THREE.BoxGeometry(.11, .10, .03), toon({ color: 0xe0b34e })); b2.position.set(-.10, y, -r * 1.05 - .012); g.add(b2); slab(g, .55, .08, .05, 0, y, r * 1.05 + .02, 0, 0, 0, STRAP); } slab(g, .18, .66, .05, 0, h * .36, r * 1.05 + .05, 0, 0, 0, STRAP);
  // the goo: flat sides like in the cages. The top edge sloshes, and it stands higher with every one that jumps in
  const ROW = 7, gp = [], gn = [], gr = [], idx = [], N8 = ring(1, 0).map((a, i, l) => { const b = l[(i + 1) % 8], d = b.clone().sub(a); return new THREE.Vector3(d.z, 0, -d.x).normalize(); }), tri = (...q) => { for (const [i, f, n] of q) { idx.push([i, f]); gp.push(0, 0, 0); gn.push(n.x, n.y, n.z); gr.push(0, 0, 9); } }; for (let i = 0; i < 8; i++) { const m = (i + 1) % 8, n = N8[i].clone(); for (let k = 0; k < ROW; k++) { const a = k / ROW, b = (k + 1) / ROW; tri([i, a, n], [m, b, n], [m, a, n]); tri([i, a, n], [i, b, n], [m, b, n]); } const up = new THREE.Vector3(0, 1, 0); tri([-1, 1, up], [m, 1, up], [i, 1, up]); }
  const geo = new THREE.BufferGeometry(); for (const [k, v] of [['position', gp], ['normal', gn], ['rest', gr]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); const goo = new THREE.Mesh(geo, gooMat), unit = ring(.91, 0); goo.frustumCulled = false; g.add(goo);
  // sides: 0 back (what you see while playing), 2 right, 4 front, 6 left. [side, across, up, size]
  const pairs = [[0, .02, .50, 1.15], [0, -.17, .80, .8], [2, 0, .55, 1.1], [0, .19, .24, .75], [6, .02, .50, 1.05], [0, .18, .82, .7], [0, -.19, .30, .85], [2, .10, .24, .75], [6, -.10, .82, .8], [2, -.10, .84, .85], [0, .02, .13, .6], [6, .12, .22, .7], [0, .01, .93, .55], [4, 0, .5, 1], [4, .12, .8, .8], [4, -.12, .25, .8]].map(([side, a, f, size], i) => { const q = new THREE.Group(); for (const e of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.047, 14, 10), new THREE.MeshBasicMaterial({ color: INK })); o.position.set(e * .078, e * .011, 0); o.scale.z = .35; q.add(o); } g.add(q); return { q, side, a, f, size, k: 0, s: i * 1.73 }; }); g.add(glass);
  // bubbles that race up through the goo whenever somebody dives in or out
  const bubG = new THREE.SphereGeometry(1, 10, 8), bubM = new THREE.MeshBasicMaterial({ color: 0xeaffc0, transparent: true, opacity: .8 }), bubs = Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(bubG, bubM); m.visible = false; g.add(m); return { m, y: 0, a: 0, r: 0, v: 0, on: false, side: [0, 0, 2, 6][i % 4] }; });
  let shake = 0, level = 0, speed = 0, lidT = 0, lidK = 0; return { g, open(t) { lidT = Math.max(lidT, t); }, bump(dir = 1) { shake = 1; speed += .55 * dir; let c = 4; for (const b of bubs) if (!b.on && c-- > 0) { b.on = true; b.y = .06 + Math.random() * .1; b.a = (Math.random() - .5) * r * 1.1; b.r = .012 + Math.random() * .022; b.v = .5 + Math.random() * .7; } }, tick(dt, n, t, bob) { shake *= Math.exp(-dt * 2.4); const want = n ? .28 + .64 * (1 - Math.exp(-(n - 1) / 4)) : 0, q2 = Math.min(dt, .05); speed += ((want - level) * 34 - speed * 4.6) * q2; level = Math.min(1.02, Math.max(0, level + speed * q2)); // thick goo: it climbs and sinks with a slow swing
    lidT = Math.max(0, lidT - dt); lidK += ((lidT > 0 ? 1 : 0) - lidK) * Math.min(1, dt * (lidT > 0 ? 16 : 9)); lid.position.set(lidK * r * .9, lidK * h * .16 + Math.abs(Math.sin(t * 20)) * .03 * lidK, 0); goo.visible = level > .02; const T = level * h * .82, amp = .012 + shake * .06 + Math.min(.05, Math.abs(bob) * .10), funnel = lidK * shake;
    if (goo.visible) { const p = geo.attributes.position, re = geo.attributes.rest; idx.forEach(([i, f], k) => { const u = i < 0 ? null : unit[i], x0 = u ? u.x : 0, z0 = u ? u.z : 0, y = .025 + (T - .025) * f + (f === 1 ? amp * (Math.sin(t * 4 + x0 * 9) + .6 * Math.sin(t * 5.3 + z0 * 11)) + bob * .05 : 0) + (i < 0 ? funnel * .16 : 0) - (f > 0 ? Math.max(-(h * .93 - T), Math.min(T - .05, x0 * Math.tan(LEAN))) * f : 0), w = wide(Math.min(y, h * .96)) * (1 - .05 * shake * Math.sin(f * 9 - t * 16)); p.setXYZ(k, x0 * w, y, z0 * w); re.setY(k, .1 + 1.15 * f); }); p.needsUpdate = re.needsUpdate = true; }
    for (const [i, e] of pairs.entries()) { e.k += ((i < n ? 1 : 0) - e.k) * Math.min(1, dt * 7); e.q.visible = e.k > .03 && level > .05; if (!e.q.visible) continue; const y1 = Math.max(.09, Math.min(T - .06, T * (.06 + e.f * .84)) + .014 * Math.sin(t * .9 + e.s * 2)), a = N8[e.side], c0 = e.a + .02 * Math.sin(t * .5 + e.s) + shake * .02 * Math.sin(t * 13 + e.s), y = Math.max(.08, Math.min(h * .80, y1 - (a.x * r * .9 + a.z * c0) * Math.tan(LEAN) * Math.min(1, y1 / T))), w = wide(y), d = r * .91 * w + .004, c = c0 * w; e.q.position.set(a.x * d + a.z * c, y, a.z * d - a.x * c); e.q.rotation.set(0, Math.atan2(a.x, a.z), .08 * Math.sin(t * .7 + e.s)); const blink = (t * .3 + e.s) % 1 > .965 ? .12 : 1, s2 = e.size * e.k; e.q.scale.set(s2, s2 * blink, 1); }
    for (const b of bubs) { if (!b.on) continue; b.y += b.v * dt; b.on = b.y < T - .02; b.m.visible = b.on; const a = N8[b.side], d = r * .92 * wide(b.y) + .004, c = b.a + .02 * Math.sin(t * 9 + b.v * 20); b.m.position.set(a.x * d + a.z * c, b.y, a.z * d - a.x * c); b.m.scale.set(b.r, b.r, b.r); } lid.rotation.z = -lidK * .85 + shake * .08 * Math.sin(t * 26); g.rotation.z = LEAN + shake * .05 * Math.sin(t * 30); } }; }
/* ---------- a crystal slime: his own shape, cut into shiny facets, with a crown of spikes ---------- */
let gemBody; const gemGeo = () => gemBody ??= (() => { const S = .15, { p, ix } = nets(dBlob0, S, [-1.05, -.2, -.85], [15, 14, 12]), P = [], N = [], F = [], v = i => new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), put = (a, b, c) => { const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-9) return; n.normalize(); const f = Math.abs(Math.sin(a.x * 41.3 + b.y * 27.1 + c.z * 63.7) * 437.5) % 1; for (const q of [a, b, c]) { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); F.push(f); } };
  for (let i = 0; i < ix.length; i += 3) { let [a, b, c] = [v(ix[i]), v(ix[i + 1]), v(ix[i + 2])]; const m = a.clone().add(b).add(c).divideScalar(3), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().multiplyScalar(.03); if (dBlob0(m.x + n.x, m.y + n.y, m.z + n.z) < dBlob0(m.x, m.y, m.z)) [b, c] = [c, b]; put(a, b, c); }
  for (const [x, y, z, dx, dz, h, r] of [[0, 1.36, 0, .02, -.04, .74, .15], [.24, 1.28, .02, .42, .02, .5, .115], [-.25, 1.27, 0, -.46, -.04, .54, .12], [.1, 1.28, -.25, .16, -.5, .46, .11], [-.13, 1.3, .2, -.14, .30, .32, .085]]) { const d = new THREE.Vector3(dx, 1, dz).normalize(), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), w = d.clone().cross(u), Q = (i, m, t) => new THREE.Vector3(x, y, z).addScaledVector(d, h * t).addScaledVector(u, Math.cos(i * 1.0472) * r * m).addScaledVector(w, Math.sin(i * 1.0472) * r * m), tip = new THREE.Vector3(x, y, z).addScaledVector(d, h); for (let i = 0; i < 6; i++) { put(Q(i, .82, -.15), Q(i, 1, .58), Q(i + 1, 1, .58)); put(Q(i, .82, -.15), Q(i + 1, 1, .58), Q(i + 1, .82, -.15)); put(Q(i, 1, .58), tip, Q(i + 1, 1, .58)); } }
  const c = new THREE.Vector3(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('f', new THREE.Float32BufferAttribute(F, 1)); return g; })();
const gemMat = ([lo, mid, hi]) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: gooT, lo: { value: new THREE.Color(lo) }, mid: { value: new THREE.Color(mid) }, hi: { value: new THREE.Color(hi) } }, vertexShader: 'attribute float f; varying vec3 n,e,r; varying float k; void main(){ k=f; r=position; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); e=-m.xyz; gl_Position=projectionMatrix*m; }',
  fragmentShader: `uniform float t; uniform vec3 lo,mid,hi; varying vec3 n,e,r; varying float k; void main(){ vec3 V=normalize(e), N=normalize(n); if(dot(N,V)<0.) N=-N; vec3 L=normalize(vec3(-.5,.75,.45)); float d=dot(N,L)*.5+.5, q=clamp(d*.85+(k-.5)*.42+.10*r.y,0.,1.);
    vec3 c=mix(lo,mid,smoothstep(.18,.55,q)); c=mix(c,hi,smoothstep(.58,.95,q)); // light from inside: every facet shows a bit of what lies behind it
    float s=sin(dot(r,vec3(7.,11.,-5.))+k*20.+dot(V,vec3(6.,3.,0.))); c=mix(c,hi,smoothstep(.55,.62,s)*.38); c*=.90+.10*smoothstep(-.9,.2,s);
    vec3 H=normalize(L+V); float g=pow(max(dot(N,H),0.),46.), g2=pow(max(dot(N,normalize(vec3(.65,.35,.6)+V)),0.),70.), rim=pow(1.-max(dot(N,V),0.),2.6), tw=pow(max(0.,sin(t*1.3+k*60.)),24.); c=mix(c,vec3(1.),min(1.,g*1.1+g2*.8+tw*.5)); c+=hi*rim*.45; gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
  }`.replace(' #include', '\n#include') });
const gemMats = {}; export function makeGemSlime(proto, tones) { const g = new THREE.Group(), m = new THREE.Mesh(gemGeo(), gemMats[tones[0]] ??= gemMat(tones)); g.add(m); for (const e of proto.eyes) { const c = e.clone(); c.position.z += .025; c.scale.multiplyScalar(1.05); g.add(c); } return g; }
/* ---------- sword belt ---------- */
const STRAP = '#75553a';
const strapMat = () => { const t = canvasTex(1024, 256, (g, W, H) => { g.fillStyle = '#805d40'; g.fillRect(0, 0, W, H); skin(g, 'armor', 0, 0, W, H, { px: 1024, dy: -640 }); skin(g, 'plaster', 0, 0, W, H, { px: 512 }); const l = g.createLinearGradient(0, 0, 0, H); for (const [o, c] of [[0, 'rgba(255,220,180,.35)'], [.07, 'rgba(255,220,180,.08)'], [.12, 'rgba(40,22,12,.30)'], [.24, 'rgba(40,22,12,0)'], [.5, 'rgba(255,220,180,.13)'], [.76, 'rgba(40,22,12,0)'], [.9, 'rgba(40,22,12,.34)'], [1, 'rgba(30,16,8,.62)']]) l.addColorStop(o, c); g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.lineCap = 'round'; for (let i = 0; i < 4; i++) for (const y of [48, H - 48]) { const x = i * 256 + 52, L = 140; for (const [o, c, w] of [[7, 'rgba(34,18,9,.55)', 30], [0, '#d8ae88', 22], [-4, '#f7dcc0', 8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo(x + L / 2, y + o - 3, x + L, y + o); g.stroke(); } g.fillStyle = 'rgba(28,14,6,.75)'; for (const q of [x - 13, x + L + 13]) { g.beginPath(); g.arc(q, y + 1, 9, 0, 7); g.fill(); } } }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(.25, 1); return toon({ side: THREE.DoubleSide, map: t }); };
function buckle() {
  const b = new THREE.Group(); for (const s of [1, -1]) { slab(b, .3, .06, .07, 0, s * .105, 0); slab(b, .06, .27, .07, s * .125, 0, 0); } slab(b, .2, .045, .06, .03, 0, .03, 0, 0, 0, CARD); return b;
}
// round the armor: four flat straps that meet at the corners
export function makeArmorBelt() {
  const g = new THREE.Group(), k = .29, tilt = -Math.atan(k), y = .3, x = .665, zf = .69, zb = -.655, put = (w, px, py, pz, ry, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .15, .055), mat(w)); m.position.set(px, py, pz); m.rotation.set(0, ry, rz, 'YXZ'); m.castShadow = true; g.add(m); };
  const mat = w => { const m = strapMat(); m.map.wrapS = THREE.RepeatWrapping; m.map.repeat.set(Math.round(w / .15) / 4, 1); return m; };
  put((2 * x + .05) / Math.cos(tilt), 0, y, zf, 0, tilt); put((2 * x + .05) / Math.cos(tilt), 0, y, zb, 0, tilt);
  for (const s of [1, -1]) put(zf - zb + .05, s * x, y - s * x * k, (zf + zb) / 2, Math.PI / 2, 0);
  const b = buckle(); b.position.set(.2, y - .2 * k, zf + .035); b.rotation.z = tilt; g.add(b); return g;
}
// round the bare blob: a loop fitted to his body that stretches and squishes with him
export function makeBlobBelt(blob) {
  const N = 56, A = -.5, u = [Math.cos(A), Math.sin(A)], c = .64, rest = [], uv = [], ix = [];
  for (let i = 0; i <= N; i++) { const f = i / N * Math.PI * 2, dx = Math.cos(f) * u[0], dy = Math.cos(f) * u[1], dz = Math.sin(f); let t = .3; for (let k = 0; k < 60; k++) { const x = dx * t, y = c + dy * t, z = dz * t; t += -Math.min(dBody(x, y, z), dLeg(x, y, z)) * .7; }
    for (const [w, o] of [[.07, .055], [-.07, .055], [-.07, -.02], [.07, -.02]]) { rest.push([dx * (t + o) - u[1] * w, c + dy * (t + o) + u[0] * w, dz * (t + o)]); uv.push(i / N * 22, w > 0 ? 1 : 0); }
    if (i < N) for (let q = 0; q < 4; q++) { const a = i * 4 + q, b = i * 4 + (q + 1) % 4; ix.push(a, b, a + 4, b, b + 4, a + 4); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(rest.flat(), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
  const mat = strapMat(); mat.map.wrapS = THREE.RepeatWrapping; const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; const b = buckle(); b.scale.setScalar(.9); m.add(b); blob.group.add(m);
  const o = [0, 0, 0], at = rest[Math.round(N * .2) * 4], bk = [(at[0] + rest[Math.round(N * .2) * 4 + 1][0]) / 2, (at[1] + rest[Math.round(N * .2) * 4 + 1][1]) / 2, at[2]];
  m.fit = () => { const p = geo.attributes.position; rest.forEach(([x, y, z], i) => { blob.point(x, y, z, cl((.6 - y) / .4) * cl(Math.abs(x) / .06), 0, o); p.setXYZ(i, ...o); }); p.needsUpdate = true; geo.computeVertexNormals(); blob.point(...bk, 0, 0, o); b.position.set(...o); b.rotation.set(-.05, Math.atan2(bk[0], bk[2]) * .9, A, 'YXZ'); };
  m.fit(); return m;
}
// what holds the sword: a back plate with two loops the blade slides through (same origin as the sword)
export function makeHolster() {
  const g = new THREE.Group(); slab(g, .3, 1, .06, 0, .55, .085, 0, 0, 0, STRAP);
  for (const [y, hw] of [[.2, .27], [.84, .35]]) { for (const s of [1, -1]) { slab(g, 2 * hw + .13, .15, .04, 0, y, s * .125, 0, 0, 0, STRAP); slab(g, .045, .15, .27, s * (hw + .045), y, 0, 0, 0, 0, STRAP); } slab(g, .09, .19, .03, 0, y, -.155); }
  return g;
}
const flatRest = (g, lo, hi) => { g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, r = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { r[i * 3 + 1] = lo + (hi - lo) * (p.getY(i) - b.min.y) / (b.max.y - b.min.y); r[i * 3 + 2] = 9; } g.setAttribute('rest', new THREE.BufferAttribute(r, 3)); return g; };
// green ball used for arms (same goo paint)
export function gooBall(r) { const m = new THREE.Mesh(flatRest(new THREE.SphereGeometry(r, 20, 14), .45, .95), gooMat); m.castShadow = true; return m; }

/* ---------- glass tank full of blob ---------- */
const glassMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 u; void main(){ vec2 q=min(u,1.-u); float s=u.x+u.y*.55; bool sh=(s>.36&&s<.46)||(s>.51&&s<.54); sh=sh&&q.x>.09&&q.y>.12;
    vec4 c=sh?vec4(1.,1.,1.,.75):vec4(.85,.97,1.,.10); if(min(q.x,q.y)<.03) c=vec4(1.,1.,1.,.6); gl_FragColor=c; }` });
// in the caves they are stuck in crystals instead, and have taken on their shape
const SPIKES = [[0, 0, .82, 2.5, 0, 0], [-.74, .12, .44, 1.45, .42, -.1], [.72, .2, .38, 1.15, -.46, -.12], [.3, -.62, .42, 1.6, -.14, -.34], [-.36, -.56, .34, 1.1, .2, -.4]]; // x, z, r, height, lean sideways, lean back
const spikeGeo = (k, list = SPIKES) => { const p = [], uv = [], rest = [], n = []; for (const [x, z, r, h, lx, lz] of list) { const R = r * k - (k < 1 ? .035 : 0), y0 = k < 1 ? .07 : -.12, y1 = h * .68, y2 = h * (k < 1 ? .93 : 1), P = (i, m, y) => { const a = (i + .5) / 6 * Math.PI * 2, f = 1 + .07 * Math.sin(i * 2.3 + x * 9); return [x + Math.sin(a) * R * m * f - lx * y, y, z + Math.cos(a) * R * m * f + lz * y]; }, top = [x - lx * y2, y2, z + lz * y2], put = (q, u) => { const a = new THREE.Vector3(...q[1]).sub(new THREE.Vector3(...q[0])).cross(new THREE.Vector3(...q[2]).sub(new THREE.Vector3(...q[0]))).normalize(); q.forEach((v, i) => { p.push(...v); uv.push(...u[i]); n.push(a.x, a.y, a.z); rest.push(v[0], .15 + v[1] * .42, v[2]); }); };
  for (let i = 0; i < 6; i++) { const a = P(i, .84, y0), b = P(i + 1, .84, y0), c = P(i + 1, 1, y1), d = P(i, 1, y1); put([a, b, c], [[0, 0], [1, 0], [1, 1]]); put([a, c, d], [[0, 0], [1, 1], [0, 1]]); put([d, c, top], [[0, 0], [1, 0], [.5, 1]]); } }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['rest', rest, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return g; };
const iceMats = {}, iceMat = c => iceMats[c] ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(c) } }, vertexShader: 'varying vec2 u; varying vec3 n,e; void main(){ u=uv; n=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(position,1.); e=-m.xyz; gl_Position=projectionMatrix*m; }',
  fragmentShader: 'uniform vec3 c; varying vec2 u; varying vec3 n,e; void main(){ float f=1.-abs(dot(normalize(n),normalize(e))), w=min(u.x,1.-u.x), l=smoothstep(.055,.03,w), s=u.x+u.y*.7, g=step(.42,s)*step(s,.54)+step(.60,s)*step(s,.64); vec3 k=mix(c,vec3(1.),.25+.5*l+.4*g); gl_FragColor=vec4(k,min(.95,.20+.34*f+.55*l+.30*g)); }' });
let iceGeo, iceGoo;
export function makeCrystal(tint) { const t = new THREE.Group(); iceGeo ??= spikeGeo(1); iceGoo ??= spikeGeo(.86); t.ice = tint; t.size = { w: 1.6, h: 2.3, d: 1.45 }; t.look = [.16, .09];
  t.goo = new THREE.Mesh(iceGoo, gooMat); t.goo.castShadow = true; t.add(t.goo); t.eyes = [[-.16, 1.08], [.16, 1.13]].map(([x, y]) => { const e = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 12), new THREE.MeshBasicMaterial({ color: INK })); e.position.set(x, y, .585); e.scale.z = .35; t.add(e); return e; });
  const gl = new THREE.Mesh(iceGeo, iceMat(tint)); gl.renderOrder = 3; t.add(gl); t.slosh = (time, amp) => { const k = 1 + Math.max(0, amp - .025) * .5 * Math.sin(time * 30); t.goo.scale.set(k, 1, k); }; return t; }
export const TANK = { w: 1.7, h: 1.45, d: 1.3 };
export function makeTank() {             // origin = bottom centre
  const { w, h, d } = TANK, t = new THREE.Group();
  const gg = new THREE.BoxGeometry(w - .16, h - .34, d - .16, 8, 2, 6); gg.translate(0, (h - .34) / 2 + .1, 0); flatRest(gg, .1, 1.25);
  t.goo = new THREE.Mesh(gg, gooMat); t.goo.castShadow = true; t.gooRest = gg.attributes.position.array.slice(); t.add(t.goo);
  t.eyes = [[-.26, .68], [.26, .75]].map(([x, y]) => { const e = new THREE.Mesh(new THREE.SphereGeometry(.105, 16, 12), new THREE.MeshBasicMaterial({ color: INK })); e.position.set(x, y, d / 2 - .07); e.scale.z = .35; t.add(e); return e; });
  const gl = new THREE.Mesh(new THREE.BoxGeometry(w, h - .1, d), glassMat); gl.position.y = h / 2; gl.renderOrder = 3; t.add(gl);
  t.slosh = (time, amp) => { const p = gg.attributes.position, r = t.gooRest; for (let i = 0; i < p.count; i++) if (r[i * 3 + 1] > .9) p.setY(i, r[i * 3 + 1] + amp * Math.sin(time * 4 + r[i * 3] * 4.2) + amp * .6 * Math.sin(time * 5.3 + r[i * 3 + 2] * 5)); p.needsUpdate = true; };
  return t;
}
