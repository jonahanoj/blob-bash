import * as THREE from 'three';
import * as CANNON from 'cannon';
import { makeBubbles } from './bubbles.js';
import { gooHex } from './textures.js';
import { Blob, makeHelmet, makeChest, makeSword, makeTank, makeCrystal, gooBall, makeArmorBelt, makeBlobBelt, makeHolster, makeJar, JAR, toon, INK, TANK, GRIP, gooT } from './models.js';
import * as W from './world.js';
import { buildWorld, land, START, PEAK, steps, vines, reach as stepReach, PINKS, HAYS } from './world.js';
import { startLogo, makeLetter } from './logo.js';
import { sfx, startSound, setMuted, setVolume, hush, stats } from './sound.js';
import { crackCrate, crateChips } from './props.js';
import { drawMap } from './cave.js';
import { drawHood } from './halls.js';
import { makeFolk } from './folk.js';
import { makeFishers } from './docks.js';
import { makeSky } from './sky.js';
import { makePost } from './post.js';
import { makeAir } from './air.js';
import { makeBigMap } from './minimap.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t), rand = (a, b) => a + Math.random() * (b - a);

/* ---------- scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true }); renderer.shadowMap.enabled = true; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
const scene = new THREE.Scene(), SKY = 0xc4e6ee; scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 70, 1150);
const hemi = new THREE.HemisphereLight(0xffffff, 0xe6dccb, 1.7); scene.add(hemi); const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.003; sun.shadow.normalBias = .1;
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 }); scene.add(sun, sun.target); const sky = makeSky(scene, sun, hemi);
const camera = new THREE.PerspectiveCamera(50, 1, .15, 900); camera.layers.enable(1); camera.layers.enable(2); camera.layers.enable(4); const post = makePost(renderer), air = makeAir(scene);

/* ---------- physics ---------- */
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
world.allowSleep = true; world.broadphase = new (class extends CANNON.Broadphase { // only moving things look for contacts, so hundreds of rocks cost nothing
  collisionPairs(w, A, B) { const all = w.bodies, dyn = all.filter(b => b.type === CANNON.Body.DYNAMIC), S = CANNON.Body.SLEEPING;
    for (const a of dyn) { const nap = a.sleepState === S; if (a.aabbNeedsUpdate) a.updateAABB(); for (const b of nap ? dyn : all) { if (b === a || (b.type === CANNON.Body.DYNAMIC && b.id < a.id) || (nap && b.sleepState === S) || !this.needBroadphaseCollision(a, b)) continue; if (b.aabbNeedsUpdate) b.updateAABB(); if (a.aabb.overlaps(b.aabb)) { A.push(a); B.push(b); } } } }
})(); world.solver.iterations = 14;
// remember only the pairs that really touch. The library's own table has a slot for every possible pair, and wiping it took half of every frame
class Touching { constructor() { this.s = new Set(); } key(a, b) { return a.id < b.id ? a.id * 65536 + b.id : b.id * 65536 + a.id; } get(a, b) { return this.s.has(this.key(a, b)) ? 1 : 0; } set(a, b, v) { v ? this.s.add(this.key(a, b)) : this.s.delete(this.key(a, b)); } reset() { this.s.clear(); } setNumObjects() {} }
world.collisionMatrix = new Touching(); world.collisionMatrixPrevious = new Touching();
const mats = { ground: new CANNON.Material(), card: new CANNON.Material(), slick: new CANNON.Material(), heavy: new CANNON.Material() };
const pair = (a, b, friction, restitution) => world.addContactMaterial(new CANNON.ContactMaterial(mats[a], mats[b], { friction, restitution }));
pair('ground', 'card', .45, .25); pair('card', 'card', .4, .2); pair('slick', 'ground', 0, 0); pair('slick', 'card', 0, 0); pair('heavy', 'ground', .9, 0); pair('heavy', 'heavy', .9, 0); pair('heavy', 'card', .6, .05); pair('slick', 'heavy', 0, 0);
const level = buildWorld(scene, world, mats);
const knock = (b, size) => { b.allowSleep = true; b.sleepSpeedLimit = .3; b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.2 && state === 'play') sfx.card(v / 11, size, 'box'); }); };
level.crates.forEach(c => knock(c.b, 1.35));

/* ---------- the hero ---------- */
const RAD = .6, me = new CANNON.Body({ mass: 6, shape: new CANNON.Sphere(RAD), material: mats.slick, fixedRotation: true, allowSleep: false, collisionFilterMask: ~(8 | 4) }); me.position.set(START.x, land(START.x, START.z) + RAD, START.z); world.addBody(me);
const root = new THREE.Group(); scene.add(root); const blob = new Blob(); root.add(blob.group); const bubbles = makeBubbles(blob);
const prev = V(START.x, land(START.x, START.z) + RAD, START.z), hero = { yaw: Math.PI, phase: 0, ground: true, air: 0, jumpBuf: 0, bob: 0, sqV: 0, lagV: V(), blinkT: 2, speed: 0, on: true, lastSide: 0 };
const Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(); const nubs = [1, -1].map(s => { const n = gooBall(.24); n.scale.setScalar(0.001); root.add(n); n.s = s; n.k = 1; return n; });

// Armor piece: a loose lid on springs. It is thrown around by his movement and really hits its limits, and each hit is what makes the noise.
// Loose things lie on the same ground he walks on: hills, ledges, hallways, the arena, islands. They come to rest flat, and he can walk right through them
const SA = V(), SB = new THREE.Quaternion(), UPV = V(0, 1, 0);
function settle(b, wall = 0) {
  if (b.sleepState === CANNON.Body.SLEEPING) return; const p = b.position, v = b.velocity, h = b.shapes[0].halfExtents, f = b.from ??= V(p.x, p.y, p.z); SB.copy(b.quaternion); let H = 0, best = 0, up = 0; [h.x, h.y, h.z].forEach((e, i) => { SA.set(+(i === 0), +(i === 1), +(i === 2)).applyQuaternion(SB); H += Math.abs(SA.y) * e; if (Math.abs(SA.y) * (i === 1 ? 1.25 : 1) > Math.abs(best)) { best = SA.y; up = i; } });
  if (wall) level.block(p, v, wall, Math.max(p.y, f.y) - H + .1, f); const top = Math.max(p.y, f.y), g = Math.max(land(p.x, p.z, top), level.deckAt(p.x, p.z, top - H)) + H;
  if (p.y < g + .02) { if (p.y < g) p.y = g; if (v.y < 0) v.y = v.y < -2.5 ? -v.y * .28 : 0; v.x *= .88; v.z *= .88; SA.set(+(up === 0), +(up === 1), +(up === 2)).applyQuaternion(SB); if (SA.y < 0) SA.negate(); SA.cross(UPV); const w = b.angularVelocity; w.x = w.x * .8 + SA.x * 2.2; w.y *= .85; w.z = w.z * .8 + SA.z * 2.2; }
  f.set(p.x, p.y, p.z); }
class Piece {
  constructor(mesh, y, o) { Object.assign(this, { mesh, y, p: V(), v: V(), r: V(), w: V(), state: 'worn', half: V(...o.half), mid: o.mid, size: o.size, loose: o.loose }); mesh.castShadow = true; root.add(mesh); }
  hit(v) { if (v > .45 && state === 'play') { sfx.card((v - .3) / 5.5, this.size, 'k' + this.size, .07); } }
  step(dt, dv, dyaw, floor, roof) {
    const { p, v, r, w, loose: L } = this;
    v.y += -22 * dt - dv.y; p.y += v.y * dt;
    if (p.y < floor) { const i = floor - this.floor0 > 0 ? (floor - this.floor0) / dt : 0, rel = i - v.y; p.y = floor; if (rel > .25) { this.hit(rel); v.y = Math.min(3, i + rel * .34); w.x += rand(-1, 1) * rel * .42 * L; w.z += rand(-1, 1) * rel * .42 * L; } else v.y = i; }
    if (p.y > roof) { this.hit(v.y); p.y = roof; v.y *= -.3; } this.floor0 = floor;
    for (const a of ['x', 'z']) { v[a] += -dv[a] * .4 * L + (-70 * p[a] - 5 * v[a]) * dt; p[a] += v[a] * dt; const m = .045 * L; if (Math.abs(p[a]) > m) { this.hit(Math.abs(v[a]) * 1.6); p[a] = m * Math.sign(p[a]); v[a] *= -.45; } }
    w.x -= dv.z * .85 * L; w.z += dv.x * .85 * L; r.y -= dyaw * .55 * L;
    for (const [a, k, m] of [['x', 85, .11], ['z', 85, .11], ['y', 65, .13]]) { w[a] += (-k * r[a] - 4.2 * w[a]) * dt; r[a] += w[a] * dt; const M = m * L; if (Math.abs(r[a]) > M) { this.hit(Math.abs(w[a]) * .5); r[a] = M * Math.sign(r[a]); w[a] *= -.4; } }
  }
  rest(P, Q) { P.set(this.p.x, this.y + this.p.y, this.p.z); Q.setFromEuler(new THREE.Euler(this.r.x, this.r.y, this.r.z)); }
  drop(kick) {
    scene.attach(this.mesh); const m = this.mesh, b = new CANNON.Body({ mass: 1, material: mats.card, angularDamping: .15, linearDamping: .05 });
    b.addShape(new CANNON.Box(new CANNON.Vec3(...this.half.toArray()))); const q = m.quaternion, c = V(0, this.mid, 0).applyQuaternion(q).add(m.position);
    b.position.copy(c); b.quaternion.copy(q); b.velocity.set(me.velocity.x * .5 + kick.x, kick.y, me.velocity.z * .5 + kick.z); b.angularVelocity.set(rand(-5, 5), rand(-3, 3), rand(-5, 5));
    b.collisionFilterGroup = 4; b.collisionFilterMask = 1 | 4; knock(b, this.size); world.addBody(b); this.body = b; this.state = 'loose';
  }
  recall(delay) { if (this.body) { world.removeBody(this.body); this.body = null; } this.state = 'fly'; this.t = -delay; this.P0 = this.mesh.position.clone(); this.Q0 = this.mesh.quaternion.clone(); }
}
const chest = new Piece(makeChest(), .26, { half: [.57, .32, .56], mid: .32, size: 1.15, loose: .55 }), helmet = new Piece(makeHelmet(), .82, { half: [.63, .34, .61], mid: .34, size: .85, loose: 1 }), pieces = [chest, helmet];

/* sword: hangs on his back, swings by his arm */
const sword = makeSword(), holster = makeHolster(), armorBelt = makeArmorBelt(), blobBelt = makeBlobBelt(blob); root.add(sword, holster, armorBelt); const jar = makeJar(); root.add(jar.g); const S = { n: 0, t: 9, idle: 9, b: 0, queued: false, hit: true, sx: 0, sz: 0, wx: 0, wz: 0, P: V(), Q: new THREE.Quaternion() };
const trail = (() => { const n = 14, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xa6f03c, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; scene.add(m); return { m, g, n, pts: [] }; })();
const swingLen = .36, swingGap = .05; // the short wait between one attack and the next
const slamLen = .5, PADWAIT = 20; // seconds for a stamina pad to refill
// one bar for everything: a jump slash takes 5/20, any other swing 1/20, sprinting drains it very slowly. It refills after a short breather.
// Run it all the way out and he is worn out: no attacking or sprinting until it is back up to the jump slash mark
const COST = { slam: .25, swing: .05, sprint: .036 }, stam = { v: 1, rest: 0, tired: false, shown: -1 };
const spend = n => { stam.v = Math.max(0, stam.v - n); stam.rest = .7; if (stam.v < .001) { stam.v = 0; stam.tired = true; } }, enough = n => stam.v >= n - .001;
function stamina(sprinting) {
  if (sprinting) { stam.v = Math.max(0, stam.v - COST.sprint * DT); stam.rest = Math.max(stam.rest, .4); if (stam.v <= 0) stam.tired = true; } 
  else { stam.rest -= DT; if (stam.rest <= 0) stam.v = Math.min(1, stam.v + (stam.tired ? .11 : .24) * DT); }
  if (stam.tired && stam.v >= COST.slam) { stam.tired = false; sfx.ready(); }
}
function staminaBar() { const v = Math.round(stam.v * 200); if (v === stam.shown) return; stam.shown = v; $('stamBar').style.width = v / 2 + '%'; $('stam').className = (v >= 200 ? 'max ' : '') + (stam.tired ? 'low' : enough(COST.slam) ? 'full' : 'some'); $('stamWord').textContent = stam.tired ? 'Worn out...' : 'Stamina'; }
function swing() { if (state !== 'play' || hp.out || S.jump || hero.climb) return; if (stam.tired) { if (S.t > .3) { const el = $('stam'); el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); sfx.nope(); } return; }
  const inAir = !hero.ground && hero.air > .06, slamOk = enough(COST.slam), weak = inAir && !slamOk; // not enough stamina for the big one: just a light swipe
  if (inAir && slamOk) { spend(COST.slam); S.weak = false; // jump slash: flip forward, then dive blade first
    S.jump = true; S.n = 3; S.t = 0; S.idle = 0; S.hit = true; S.noise = false; S.queued = false; hero.lock = 1.6; hero.aim = cam.yaw; me.velocity.y = Math.max(me.velocity.y, 4.5); me.velocity.x = Math.sin(hero.aim) * 6; me.velocity.z = Math.cos(hero.aim) * 6; sfx.jump(); return; }
  if (S.t < (S.n === 3 ? slamLen : swingLen) + swingGap) { S.queued = !weak; return; }
  S.weak = weak; spend(COST.swing); S.n = S.idle < .75 ? (S.n + 1) % 3 : 0; S.t = 0; S.idle = 0; S.hit = false; S.queued = false; hero.lock = .3; hero.aim = cam.yaw; S.noise = false; }
function swingDir(n, k, out) { let az = 0, el = 0; if (n >= 2) el = lerp(2.35, n === 3 ? -.25 : -.45, k); else { az = lerp(-2, 1.9, k) * (n ? -1 : 1); el = lerp(.28, -.12, k); } return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); }

/* ---------- tanks, shards, freed blobs ---------- */
let tanks = [], babies = [], bits = []; const shardMat = toon({ color: 0xc4ecfa, transparent: true, opacity: .75, side: THREE.DoubleSide }), gooDrop = toon({ color: gooHex('#9cf02f') });
const leafGeo = new THREE.PlaneGeometry(.12, .5), leafMats = { bush: PINKS, hay: HAYS }; for (const k in leafMats) leafMats[k] = leafMats[k].map(c => toon({ color: c, side: THREE.DoubleSide }));
const babyProto = new Blob(), folk = makeFolk(scene, level.halls, babyProto, sfx, level.under), fishers = makeFishers(scene, level.docks.fishers, babyProto, sfx);
function spawnTanks() {
  tanks.forEach(t => { scene.remove(t.g); if (t.b) world.removeBody(t.b); }); babies.forEach(b => scene.remove(b.g)); tanks = []; babies = [];
  for (const [x, y, z, ry] of level.tanks) { const g = y < -11 ? makeCrystal(['#7fe3e0', '#b795f2', '#f3a6d0', '#8fb6ff'][tanks.length % 4]) : makeTank(), Q = g.size || TANK; g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); const b = new CANNON.Body({ mass: 0, material: mats.ground, shape: new CANNON.Box(new CANNON.Vec3(Q.w / 2, Q.h / 2, Q.d / 2)) }); b.position.set(x, y + Q.h / 2, z); b.quaternion.setFromEuler(0, ry, 0); world.addBody(b); b.updateAABB(); tanks.push({ g, b, ry, hp: 2, shake: 0, seed: Math.random() * 9 }); }
}
// Wooden crates burst after a hit or three. Anything added to `onCrateBreak` is called with (crate, where it stood): company is crate.co (0 drop, 1 bolt, 2 mushroom), size is crate.s
const onCrateBreak = [];
function breakCrate(c, away) { if (c.gone) return; c.gone = true; c.m.visible = false; const p = V(c.b.position.x, c.b.position.y, c.b.position.z); world.removeBody(c.b); const i = level.solids.indexOf(c.solid); if (i >= 0) level.solids.splice(i, 1);
  for (const [m, half] of crateChips(c.co, c.s)) { const o = V(rand(-.38, .38), rand(-.38, .42), rand(-.38, .38)).multiplyScalar(c.s); bit(m, o.clone().add(p), V(o.x * 3 / c.s + away.x * 5 + rand(-2, 2), rand(3, 7.5), o.z * 3 / c.s + away.z * 5 + rand(-2, 2)), half); m.quaternion.random(); bits.at(-1).b.quaternion.copy(m.quaternion); }
  sfx.crunch(c.s); shake = Math.max(shake, .12 + c.s * .06); for (const f of onCrateBreak) f(c, p); }
function mendCrates() { for (const c of level.crates) if (c.wood) { if (c.gone) { world.addBody(c.b); if (c.solid) level.solids.push(c.solid); } if (c.hurt) crackCrate(c.m, c.co, c.big, false); c.gone = false; c.hurt = 0; } }
const drops = toon({ color: 0xc9f3f2 }); let dropGeo; function splashAt(k) { dropGeo ??= new THREE.SphereGeometry(1, 6, 5); const y = level.water.level(me.position.x, me.position.z); for (let i = 0; i < 4 + k * 6; i++) { const r = rand(.04, .1) * (.8 + k * .4), m = new THREE.Mesh(dropGeo, drops); splashes.push({ m, r, p: V(me.position.x + rand(-.4, .4), y, me.position.z + rand(-.4, .4)), v: V(rand(-2, 2) * k + me.velocity.x * .3, rand(2, 4) * (.6 + k * .5), rand(-2, 2) * k + me.velocity.z * .3), y }); scene.add(m); } }
let splashes = [];
function bit(mesh, pos, vel, half) { mesh.position.copy(pos); mesh.castShadow = true; scene.add(mesh); const b = new CANNON.Body({ mass: .2, material: mats.card, shape: new CANNON.Box(new CANNON.Vec3(...half)), collisionFilterGroup: 2, collisionFilterMask: 1, angularDamping: .1 }); b.position.copy(pos); b.velocity.copy(vel); b.angularVelocity.set(rand(-12, 12), rand(-12, 12), rand(-12, 12)); world.addBody(b); bits.push({ mesh, b, t: 0 }); }
function smash(t, dir) {
  const c = V(t.g.position.x, t.g.position.y + .7, t.g.position.z); scene.remove(t.g); world.removeBody(t.b); t.b = null; t.dead = true; sfx.smash(); shake = .35;
  const out = () => V(rand(-4, 4), rand(2, 7), rand(-4, 4)).addScaledVector(dir, 4);
  for (let i = 0; i < 14; i++) { const s = rand(.18, .42), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-s, -s * .6, 0, s, -s * .4, 0, rand(-s, s), s, 0], 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, shardMat); bit(m, c.clone().add(V(rand(-.7, .7), rand(-.5, .5), rand(-.5, .5))), out(), [s * .7, s * .6, .03]); }
  for (let i = 0; i < 10; i++) { const r = rand(.08, .17); bit(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), gooDrop), c.clone(), out(), [r, r, r]); }
  const g = babyProto.group.clone(); g.scale.setScalar(.5); scene.add(g); babies.push({ g, p: c.clone(), v: V(dir.x * 3, 7.5, dir.z * 3), yaw: rand(0, 6), wait: .4, sq: 1, sv: 0, a: babies.length * 2.4, r: 1.7 + (babies.length % 3) * .55 });
  hud(); if (freed() === tanks.length) setTimeout(win, 900);
}
function strike(big) {
  const f = V(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)), pos = V(me.position.x, me.position.y, me.position.z), strong = (hero.on && !S.weak) || big; let any = false;
  const reach = (p, extra) => { const d = V(p.x - pos.x, 0, p.z - pos.z), l = d.length(); return l < (big ? 3.5 : S.weak ? 2.2 : 2.75) + extra && Math.abs(p.y - pos.y) < 1.9 && (big || l < .9 || d.dot(f) / l > (S.n === 2 ? .45 : .05)) ? d.normalize() : null; };
  for (const t of tanks) if (!t.dead) { const d = reach(t.b.position, .6); if (d) { any = true; t.hp -= strong ? 2 : 1; if (t.hp <= 0) smash(t, d); else { t.shake = 1; sfx.crack(); } } }
  for (const l of [...letters]) { const p = l.b.position, d = V(p.x - pos.x, 0, p.z - pos.z).length() < (big ? 4.4 : 3.6) && Math.abs(p.y - pos.y) < 3 ? reach({ x: pos.x + (p.x - pos.x) * .5, y: pos.y, z: pos.z + (p.z - pos.z) * .5 }, 0) : null; if (d) { any = true; for (const o of letters) o.b.wakeUp(); breakLetter(l, d); } }
  const hug = c => { const a = c.home[3], dx = pos.x - c.b.position.x, dz = pos.z - c.b.position.z, C = Math.cos(a), N = Math.sin(a), h = c.s / 2, u = clamp(dx * C - dz * N, -h, h), v = clamp(dx * N + dz * C, -h, h), X = c.b.position.x + u * C + v * N, Z = c.b.position.z - u * N + v * C; return Math.abs(pos.y - c.b.position.y) < h + 1 ? reach({ x: X, y: pos.y, z: Z }, .1) : null; };
  const push = (b, d, k) => { b.wakeUp(); b.velocity.x += d.x * k; b.velocity.z += d.z * k; b.velocity.y += k * .55; b.angularVelocity.set(d.z * k * .8, rand(-3, 3), -d.x * k * .8); };
  for (const c of level.crates) { if (c.gone) continue; const d = c.big ? hug(c) : reach(c.b.position, c.wood ? c.s * .5 - .1 : .5); if (d) { any = true; if (c.wood) c.jig = 1; if (!c.big && !c.still) push(c.b, d, (strong ? 10 : S.weak ? 3.5 : 6.5) * (c.wood ? Math.min(1, 1.5 / c.s) : 1)); if (c.wood) { c.hurt = (c.hurt || 0) + (strong ? 2 : 1); if (c.hurt >= c.hp) { breakCrate(c, d); if (c.still) for (const o of level.crates) if (o.still && !o.gone && o !== c && Math.abs(o.b.position.y - o.s / 2 - c.b.position.y - c.s / 2) < .1 && Math.hypot(o.b.position.x - c.b.position.x, o.b.position.z - c.b.position.z) < c.s * .7) breakCrate(o, d); continue; } crackCrate(c.m, c.co, c.big, true); sfx.wood(c.s); } else sfx.card(.95, c.barrel ? 1.7 : 1.3, 'bash'); } }
  if (folk.hit(p => reach(p, .5))) any = true;
  for (const p of pieces) if (p.state === 'loose') { const d = reach(p.body.position, .4); if (d) { any = true; push(p.body, d, 7); sfx.card(.8, p.size, 'bash'); } }
  let tufts = 0, dry = false; for (const [x, z, r, kind, y] of level.soft) { const d = reach({ x, y: y + .6, z }, r * .4); if (d && !tufts) dry = kind === 'hay'; if (d && tufts++ < 4) for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(leafGeo, leafMats[kind][i % 4]); bit(m, V(x + rand(-.5, .5), pos.y + rand(-.1, .7), z + rand(-.5, .5)), V(d.x * rand(1, 5) + rand(-2, 2), rand(2, 6), d.z * rand(1, 5) + rand(-2, 2)), [.05, .2, .03]); } } if (tufts) sfx.leaves(dry);
  if (any) { freeze = .05; shake = Math.max(shake, .16); }
}

// landing a jump slash: hits everything around him, any tank breaks in one hit
const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xf3e6cc, transparent: true, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring); let ringT = 9;
// clods of dirt, each one a different lump
const dirt = ['#7b5d43', '#94714e', '#604632', '#a5825c'].map(c => toon({ color: c })), clods = Array.from({ length: 4 }, () => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, at = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(), s = at.get(k) ?? at.set(k, rand(.6, 1.15)).get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .8, p.getZ(i) * s); } g.computeVertexNormals(); return g; });
function slam() {
  S.jump = false; S.t = Math.max(S.t, slamLen); S.idle = 0; hero.lock = .16; me.velocity.x *= .3; me.velocity.z *= .3; hero.sqV -= 7; sfx.slam(); strike(true); shake = .5; freeze = .07;
  ringT = 0; ring.position.set(me.position.x, me.position.y - RAD + .12, me.position.z);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rand(-.1, .1), r = i % 4 ? rand(.05, .11) : rand(.13, .2), out = rand(2.5, 6.5), m = new THREE.Mesh(clods[i % 4], dirt[(i * 7 + (i >> 2)) % 4]); m.scale.setScalar(r); bit(m, V(me.position.x + Math.sin(a) * 1.1, me.position.y - .25, me.position.z + Math.cos(a) * 1.1), V(Math.sin(a) * out, rand(3, 7.5), Math.cos(a) * out), [r, r, r]); }
}

/* ---------- secret: type BLOB BASH and the logo falls out of the sky ---------- */
let letters = [], typed = ''; const LS = 1.35, freed = () => babies.filter(b => !b.bonus).length;
function clearLetters() { letters.forEach(l => { scene.remove(l.g); world.removeBody(l.b); }); letters = []; }
function dropLogo() {
  clearLetters(); const y = cam.yaw, fx = Math.sin(y), fz = Math.cos(y), rx = -Math.cos(y), rz = Math.sin(y), cx = me.position.x + fx * 11, cz = me.position.z + fz * 11; let ground = land(cx, cz); for (let i = -4; i <= 4; i++) ground = Math.max(ground, land(cx + rx * i * 1.4, cz + rz * i * 1.4));
  ['BASH', 'BLOB'].forEach((w, row) => [...w].forEach((c, i) => {
    const g = makeLetter(c, row * 4 + i), o = (i - 1.5) * 2.62, b = new CANNON.Body({ mass: 5, material: mats.heavy, shape: new CANNON.Box(new CANNON.Vec3(.88 * LS, 1.27 * LS, .44 * LS)), angularDamping: .7, linearDamping: .02 }); g.scale.setScalar(LS); scene.add(g);
    b.position.set(cx + rx * o, ground + 14 + row * 7 + i * .8, cz + rz * o); b.quaternion.setFromEuler(0, y + Math.PI, 0); b.velocity.set(0, -4, 0); b.allowSleep = true; b.sleepSpeedLimit = .3;
    b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 3 && state === 'play') { sfx.thud(v / 18); shake = Math.max(shake, Math.min(.35, v / 50)); } }); world.addBody(b); letters.push({ g, b });
  }));
}
function breakLetter(l, dir) {
  const c = V().copy(l.b.position); scene.remove(l.g); world.removeBody(l.b); letters.splice(letters.indexOf(l), 1); sfx.smash(); shake = Math.max(shake, .35);
  const out = () => V(rand(-4, 4), rand(2, 8), rand(-4, 4)).addScaledVector(dir, 4), at = () => V(rand(-1, 1), rand(-1.5, 1.5), rand(-.4, .4)).applyQuaternion(l.g.quaternion).add(c);
  for (let i = 0; i < 11; i++) { const s = rand(.25, .55), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-s, -s * .6, 0, s, -s * .4, 0, rand(-s, s), s, 0], 3)); geo.computeVertexNormals(); bit(new THREE.Mesh(geo, shardMat), at(), out(), [s * .7, s * .6, .03]); }
  for (let i = 0; i < 9; i++) { const r = rand(.1, .24); bit(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), gooDrop), at(), out(), [r, r, r]); }
  if (babies.filter(b => b.bonus).length < 16) { const g = babyProto.group.clone(); g.scale.setScalar(.5); scene.add(g); babies.push({ bonus: true, g, p: c.clone(), v: V(dir.x * 3, 8, dir.z * 3), yaw: rand(0, 6), wait: .4, sq: 1, sv: 0, a: babies.length * 2.4, r: 1.7 + (babies.length % 4) * .55 }); }
}

/* ---------- armor on / off ---------- */
/* ---------- the jar: Q puts the closest follower in, holding Q puts them all in. With nobody left outside it lets them out again the same way ---------- */
let jarQ = -1; const HOLD = .4, outside = () => babies.filter(b => !b.jar && !b.job), inside = () => babies.filter(b => b.jar === 2);
// droplets of goo out of the neck of the jar
function gooSplash(n, up, at) { dropGeo ??= new THREE.SphereGeometry(1, 6, 5); const o = at || jar.g.localToWorld(V(0, JAR.h, 0)); for (let i = 0; i < n && splashes.length < 90; i++) { const r = rand(.035, .085), m = new THREE.Mesh(dropGeo, gooDrop), a = rand(0, 6.283), k = rand(.5, 1.7); splashes.push({ m, r, p: o.clone(), v: V(Math.sin(a) * k + me.velocity.x * .6, up * rand(.6, 1.1), Math.cos(a) * k + me.velocity.z * .6), y: me.position.y - RAD }); m.position.copy(o); m.scale.setScalar(r); scene.add(m); } }
// E calls everybody back: one after the other they lift off, spiral in and dive through the neck
function recall() { if (state !== 'play' || hp.out) return; const p = me.position, l = outside().sort((a, c) => a.p.distanceToSquared(p) - c.p.distanceToSquared(p)); if (!l.length) { sfx.nope(); return; } const gap = Math.min(.10, 1.7 / l.length); l.forEach((b, n) => { b.jar = 1; b.jt = 0; b.wait0 = n * gap; b.from = b.p.clone(); b.spin = n % 2 ? 1 : -1; b.len = .55 + Math.min(.4, b.p.distanceTo(p) * .03); }); jar.open(.6 + l.length * gap); sfx.charge(); hud(); }
// Q lets them out again, one for a tap and everybody for a hold
let popN = 0, popT = 0; function popOne() { const b = inside()[0]; if (!b) return false; b.jar = 0; jar.g.localToWorld(b.p.set(0, JAR.h + .15, 0)); const a = Math.random() * 6.283; b.v.set(Math.sin(a) * 3.4, 7 + Math.random() * 2, Math.cos(a) * 3.4); b.wait = .3; b.sq = 1.4; b.g.visible = true; b.lost = 0; jar.open(.35); jar.bump(-1); gooSplash(4, 4); sfx.squeak(); hud(); return true; }
function jarDown() { if (state === 'play' && !hp.out) jarQ = 0; }
function jarUp() { if (jarQ < 0) return; const t = jarQ; jarQ = -1; if (t < HOLD && !popOne()) sfx.nope(); }
function jarHold(dt) { if (jarQ >= 0) { const was = jarQ; jarQ += dt; if (was < HOLD && jarQ >= HOLD) { popN = inside().length; popT = 0; if (!popN) sfx.nope(); } } if (popN > 0 && (popT -= dt) <= 0) { popT = Math.min(.09, 1.6 / popN); if (popOne()) popN--; else popN = 0; } $('jarKey').style.setProperty('--h', jarQ > .08 ? Math.min(1, jarQ / HOLD) : 0); }
function toggleArmor() {
  if (state !== 'play' || pieces.some(p => p.state === 'fly')) return; hero.on = !hero.on; sfx.tape();
  if (hero.on) { chest.recall(0); helmet.recall(.14); } else { const a = hero.yaw; helmet.drop(V(Math.sin(a + 2.5) * 2.4, 6.5, Math.cos(a + 2.5) * 2.4)); chest.drop(V(Math.sin(a - 2.2) * 3.2, 4, Math.cos(a - 2.2) * 3.2)); hero.sqV += 5; }
  hud();
}

/* ---------- input ---------- */
const keys = new Set(), cam = { yaw: Math.PI, pitch: .3, dist: 7 }, stick = { x: 0, y: 0 }; let state = 'menu', shake = 0, freeze = 0, clock = 0, began = false, won = false, touch = matchMedia('(pointer:coarse)').matches, locked = false, muted = false;
const jump = () => { hero.jumpBuf = .13; };
// out of health: goo splats against the screen, one after the other, and runs down
function splatter() {
  const box0 = $('goo'), box = box0, ns = 'http://www.w3.org/2000/svg', el = (n, a, p) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; }; box.replaceChildren(); $('faint').classList.add('on');
  const at = [[50, 46, 74], [16, 24, 50], [84, 30, 54], [24, 80, 56], [78, 82, 52], [50, 8, 44], [4, 55, 46], [97, 60, 44], [50, 96, 46], [36, 30, 34], [66, 62, 38], [92, 4, 40], [6, 2, 40], [8, 98, 38], [96, 98, 40], [33, 58, 34], [68, 22, 34]];
  at.forEach(([x, y, w], i) => { const delay = i ? 60 + i * 62 + rand(-20, 20) : 0, s = el('svg', { viewBox: '-100 -100 200 260' }, box), hue = ['#9cf02f', '#8be026', '#a9f64a'][i % 3], n = 9 + i % 4, pts = []; s.style.cssText = `left:${x + rand(-4, 4)}%;top:${y + rand(-4, 4)}%;--w:${w}vmax;--r:${rand(-14, 14)}deg;animation-delay:${delay}ms`;
    // drips first, so they come out from under the splat
    for (let k = 0; k < 4; k++) { const dx = -42 + k * 28 + rand(-8, 8), dw = rand(8, 15), dl = rand(50, 130), g = el('g', { class: 'drip' }, s); g.style.animationDelay = delay + 140 + 'ms'; g.style.setProperty('--l', dl / 100); el('rect', { x: dx - dw / 2, y: 20, width: dw, height: 100, rx: dw / 2, fill: '#6fbf1c' }, g); el('rect', { x: dx - dw / 2, y: 18, width: dw * .72, height: 98, rx: dw / 2, fill: hue }, g); }
    for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * Math.PI * 2 + rand(-.07, .07), r = k % 2 ? rand(50, 58) : rand(66, 90); pts.push([Math.cos(a) * r, Math.sin(a) * r]); } const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m0 = mid(pts.at(-1), pts[0]); let d = `M${m0}`; pts.forEach((p, k) => { d += `Q${p} ${mid(p, pts[(k + 1) % pts.length])}`; }); d += 'Z';
    el('path', { d, fill: '#6fbf1c', transform: 'translate(3 5)' }, s); el('path', { d, fill: hue }, s); for (let k = 0; k < 5; k++) { const a = rand(0, 6.28), r = rand(84, 98), q = rand(3, 9); el('circle', { cx: Math.cos(a) * r, cy: Math.sin(a) * r, r: q, fill: hue }, s); } el('ellipse', { cx: -22, cy: -26, rx: 15, ry: 8, fill: '#f4ffd9', transform: 'rotate(-32 -22 -26)' }, s); el('circle', { cx: 2, cy: -36, r: 4, fill: '#f4ffd9' }, s); setTimeout(() => hp.out && sfx.splat(w / 60), delay); });
  // with the armor on it bursts off him and tumbles past
  if (hero.on) { const D = '#7a5236', M = '#b8855a', L = '#dcab7c', T = '#4c3a2e', box = (x, y, w, h, e, p) => { el('path', { d: `M${x} ${y}h${w}l${e} ${-e * .7}h${-w}z`, fill: L }, p); el('path', { d: `M${x + w} ${y}l${e} ${-e * .7}v${h}l${-e} ${e * .7}z`, fill: D }, p); el('rect', { x, y, width: w, height: h, fill: M }, p); el('rect', { x: x + w * .4, y, width: w * .2, height: h, fill: '#c9a06f' }, p); };
    const parts = [
      p => { box(-62, -30, 100, 74, 34, p); el('rect', { x: -44, y: -2, width: 64, height: 17, rx: 3, fill: T }, p); el('path', { d: 'M-70 -28L-12 -72L48 -28L82 -50L20 -94L-36 -52Z', fill: L }, p); },
      p => { box(-56, -44, 92, 96, 36, p); el('path', { d: 'M-56 10L36 -20V-2L-56 28Z', fill: T }, p); },
      p => { box(-50, -18, 78, 34, 24, p); }, p => { box(-44, -20, 70, 36, 24, p); },
      p => { el('path', { d: 'M-12 -96L10 -96L16 40L-18 40Z', fill: L }, p); el('path', { d: 'M4 -96L10 -96L16 40L4 40Z', fill: D }, p); el('rect', { x: -40, y: 38, width: 78, height: 14, rx: 3, fill: M }, p); el('rect', { x: -7, y: 52, width: 13, height: 36, fill: T }, p); el('circle', { cx: 0, cy: 93, r: 11, fill: T }, p); },
      p => { el('path', { d: 'M-40 -20L30 -34L44 6L-22 26Z', fill: M }, p); el('path', { d: 'M-40 -20L30 -34L32 -28L-38 -13Z', fill: L }, p); }, p => { el('path', { d: 'M-26 -26L34 -10L16 28L-34 14Z', fill: L }, p); el('path', { d: 'M-34 14L16 28L14 34L-36 20Z', fill: D }, p); }];
    const paths = [[-25, 70, 122, 12, 46], [125, 26, -26, 78, 50], [-22, 14, 120, 66, 28], [122, 84, -22, 30, 28], [20, 128, 74, -40, 52], [70, 126, 14, -30, 20], [-20, 42, 118, 92, 20]];
    parts.forEach((draw, i) => { const s = el('svg', { viewBox: '-100 -100 200 200', class: 'fling' }, box0), [x0, y0, x1, y1, w] = paths[i], dl = 180 + i * 130; s.style.cssText = `--w:${w}vmax;--x0:${x0}vw;--y0:${y0}vh;--x1:${x1}vw;--y1:${y1}vh;--s:${(i % 2 ? -1 : 1) * rand(420, 760)}deg;animation-delay:${dl}ms;animation-duration:${rand(.95, 1.35)}s`; draw(el('g', {}, s)); setTimeout(() => hp.out && sfx.card(.8, .6 + i * .07, 'fling' + i, .05), dl + 160); }); }
}
/* ---------- tutorial: one short task at a time, with an arrow over the thing it is about ---------- */
const near = (list, at) => { let b = null, m = 1e9; for (const q of list) { const [x, y, z] = at(q), d = Math.hypot(x - me.position.x, (y - me.position.y) * 1.5, z - me.position.z); if (d < m) { m = d; b = [x, y, z]; } } return b; };
const LESSONS = [
  { k: 'Walk with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>', t: 'Drag your left thumb to walk', go: (u, dt) => (u.n += Math.hypot(me.velocity.x, me.velocity.z) * dt) > 6 },
  { k: 'Move the mouse to look around', t: 'Drag your right thumb to look around', go: u => { u.n += Math.abs(angle(cam.yaw - (u.a ?? cam.yaw))); u.a = cam.yaw; return u.n > 1.6; } },
  { k: 'Hold <kbd>Shift</kbd> to run. It uses stamina', t: 'Tap Run to run. It uses stamina', go: (u, dt) => (u.n += hero.run ? dt : 0) > 1 },
  { k: 'Press <kbd>Space</kbd> to jump', t: 'Tap Jump', go: () => !hero.ground && me.velocity.y > 4 },
  { k: 'Bounce on a jump pad. Steer while you fly', t: 'Bounce on a jump pad. Steer while you fly', at: () => near(level.jumps.filter(j => j.y < 30), j => [j.x, j.y + 1, j.z]), go: () => !!hero.load },
  { k: 'Break a tank open to free the blob inside. <b>Click</b> to swing', t: 'Break a tank open to free the blob inside. Tap Swing', at: () => near(tanks.filter(t => !t.dead), t => [t.b.position.x, t.b.position.y + 1, t.b.position.z]), go: u => { u.s ??= freed(); return freed() > u.s; } },
  { k: 'Your blobs can ride in the jar on your back. Press <kbd>E</kbd> to call them all in', t: 'Your blobs can ride in the jar on your back. Tap Jar to call them all in', go: () => babies.some(b => b.jar) },
  { k: 'Tap <kbd>Q</kbd> to let one out, hold it to let them all out', t: 'Tap Jar to let one out, hold it to let them all out', go: () => inside().length === 0 && babies.length > 0 },
  { k: '<kbd>R</kbd> takes your armor off. You get faster, but hit softer', t: 'Tap Armor to take it off. You get faster, but hit softer', go: u => { u.s ??= hero.on; return hero.on !== u.s; } },
  { k: 'Stand on a green pad to get your stamina and health back', t: 'Stand on a green pad to get your stamina and health back', at: () => near(level.pads.filter(p => p.y > -5), p => [p.x, p.y, p.z]), go: () => level.pads.some(p => Math.hypot(p.x - me.position.x, p.z - me.position.z) < p.r + .2 && Math.abs(p.y - me.position.y) < 2) },
  { k: 'Press <kbd>M</kbd> for the map. It shows every tank', t: 'Tap the corner map to open the big one. It shows every tank', go: () => state === 'map' },
]; const tut = { i: -1, u: null, wait: 0 }, tutArrow = new THREE.Group();
{ const m = new THREE.MeshBasicMaterial({ color: '#9cf02f' }), w = new THREE.MeshBasicMaterial({ color: '#fffdf2', side: THREE.BackSide }); for (const [mat, k] of [[m, 1], [w, 1.22]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.55 * k, 1 * k, 4), mat), s = new THREE.Mesh(new THREE.BoxGeometry(.34 * k + (k - 1) * .3, .9 * k, .34 * k + (k - 1) * .3), mat); c.rotation.x = Math.PI; s.position.y = .9; tutArrow.add(c, s); } tutArrow.visible = false; scene.add(tutArrow); }
function lesson(i) { tut.i = i; tut.u = { n: 0 }; tut.wait = 0; const el = $('tut'), L = LESSONS[i]; el.classList.remove('did'); if (i < 0) { el.hidden = true; tutArrow.visible = false; try { localStorage.setItem('blobbash-tut', '1'); } catch {} return; } el.hidden = false; $('tutNo').textContent = L ? `${i + 1} of ${LESSONS.length}` : 'Ready!'; $('tutText').innerHTML = L ? touch ? L.t : L.k : `Free all ${tanks.length} blobs. Good luck!`; $('tutSkip').textContent = touch ? 'Skip' : 'T to skip'; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
function teach(dt) { if (tut.i < 0 || (state !== 'play' && state !== 'map') || hp.out) return; const L = LESSONS[tut.i]; if (tut.wait > 0) { tut.wait -= dt; tutArrow.visible = false; if (tut.wait <= 0) lesson(L ? tut.i + 1 : -1); return; } if (!L) { tut.wait = 4.5; return; }
  const at = L.at?.(); tutArrow.visible = !!at; if (at) { tutArrow.position.set(at[0], at[1] + 2.3 + Math.sin(performance.now() / 260) * .28, at[2]); tutArrow.rotation.y += dt * 1.6; const m = Math.round(Math.hypot(at[0] - me.position.x, at[2] - me.position.z)); $('tutFar').textContent = m > 3 ? `Follow the green arrow, ${m} m` : ''; } else $('tutFar').textContent = '';
  if (L.go(tut.u, dt)) { tut.wait = 1; $('tut').classList.add('did'); $('tutFar').textContent = ''; sfx.charge(); } }
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && !e.repeat && (state === 'play' || state === 'map')) { bigMap(state !== 'map'); return; } if (state === 'map') { if (e.code === 'Escape' || e.code === 'KeyP') bigMap(false); if (e.key === '+' || e.key === '=') big.zoom(1.4); if (e.key === '-') big.zoom(1 / 1.4); return; }
  if (e.code === 'KeyN' && !e.repeat) { opts.sound = !opts.sound; setUp(); }
  if (state === 'menu' && began && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { play(); return; }
  if (state !== 'play') { if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') play(); return; }
  if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (/^[a-z]$/i.test(e.key)) { typed = (typed + e.key.toLowerCase()).slice(-8); if (typed === 'blobbash') { typed = ''; dropLogo(); } }
  if (e.code === 'Space') jump(); if (e.code === 'KeyV' && opts.dev) flyToggle(); if (e.code === 'KeyT' && tut.i >= 0) lesson(-1); if (e.code === 'KeyF') swing(); if (e.code === 'KeyR') toggleArmor(); if (e.code === 'KeyE') recall(); if (e.code === 'KeyY') switchView(); if (e.code === 'KeyQ') jarDown(); if (e.code === 'KeyP' || e.code === 'Escape') pause();
});
$('dev').onclick = () => flyToggle(); $('tutSkip').onclick = () => lesson(-1); $('toTut').onclick = () => { play(); lesson(0); }; addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyQ') jarUp(); }); addEventListener('blur', () => { keys.clear(); jarQ = -1; });
const turn = (dx, dy, k = .0026) => { k *= opts.look / 100; cam.yaw = angle(cam.yaw - dx * k); cam.pitch = clamp(cam.pitch + dy * k, -1.2, 1.15); };
const view = $('view'), lock = () => { if (!touch) try { view.requestPointerLock()?.catch?.(() => {}); } catch {} };
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === view; if (l && state !== 'play') { document.exitPointerLock(); return; } if (locked && !l && state === 'play') pause(); locked = l; });
let look = null, joy = null; const joyHome = () => { $('joy').style.cssText = ''; $('joy').firstElementChild.style.transform = ''; $('joy').classList.remove('on'); };
view.addEventListener('pointerdown', e => {
  if (state !== 'play') return; e.preventDefault();
  if (e.pointerType === 'mouse') { if (e.button === 0) swing(); if (e.button === 2) toggleArmor(); if (!locked) lock(); look = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
  else if (e.clientX < innerWidth * .45 && !joy) { joy = { id: e.pointerId, x: Math.max(70, e.clientX), y: Math.min(innerHeight - 70, e.clientY) }; $('joy').style.cssText = `left:${joy.x}px;top:${joy.y}px;bottom:auto`; $('joy').classList.add('on'); }
  else look = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
view.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('pointermove', e => {
  if (state !== 'play') return; if (locked) return turn(e.movementX, e.movementY);
  if (joy?.id === e.pointerId) { let x = (e.clientX - joy.x) / 50, y = (e.clientY - joy.y) / 50; const l = Math.max(1, Math.hypot(x, y)); if (Math.hypot(x, y) < .14) x = y = 0; stick.x = x / l; stick.y = y / l; stick.run = l > 1.9; $('joy').firstElementChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`; }
  else if (look?.id === e.pointerId) { turn(e.clientX - look.x, e.clientY - look.y, .0055); look.x = e.clientX; look.y = e.clientY; }
});
const up = e => { if (joy?.id === e.pointerId) { joy = null; stick.x = stick.y = 0; stick.run = false; joyHome(); } if (look?.id === e.pointerId) look = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
view.addEventListener('wheel', e => { if (state === 'play') { cam.dist = clamp(cam.dist + Math.sign(e.deltaY) * .5, 4, 11); e.preventDefault(); } }, { passive: false });
// buttons work with any finger while the others steer. You can also start on a button and drag to look around
let sprintOn = false; const sprint = on => { sprintOn = on; $('bRun').classList.toggle('on', on); };
$('bJar').addEventListener('pointerdown', e => { e.preventDefault(); $('bJar').classList.add('down'); if (outside().length) { recall(); } else jarDown(); const off = q => { if (q.pointerId !== e.pointerId) return; $('bJar').classList.remove('down'); jarUp(); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); });
for (const [id, f] of [['bSwing', swing], ['bJump', jump], ['bArmor', toggleArmor], ['bRun', () => sprint(!sprintOn)]]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); $(id).classList.add('down'); f(); if (!look && id !== 'bRun') { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; $(id).releasePointerCapture?.(e.pointerId); } const off = q => { if (q.pointerId === e.pointerId) { $(id).classList.remove('down'); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); } }; addEventListener('pointerup', off); addEventListener('pointercancel', off); });
// show the touch controls the moment a finger is used, hide them again when a keyboard is
const setTouch = on => { if (touch === on) return; touch = on; document.body.classList.toggle('touch', on); document.body.classList.toggle('fingers', on); quality(); setUp(); };
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(true); }, true); addEventListener('keydown', e => { if (/^(Key[WASD]|Arrow|Shift)/.test(e.code) && e.isTrusted) setTouch(false); }, true);
for (const t of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, e => { if (state === 'play') e.preventDefault(); }, { passive: false });
// phones: lighter picture so it stays smooth
function quality() { renderer.setPixelRatio(Math.min(touch ? 1.4 : 1.6, devicePixelRatio || 1)); const s = touch ? 1024 : 2048; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; } level.light = touch; }
document.body.classList.toggle('fingers', touch); quality();
// no keyboard on a phone, so the secret is five quick taps on the blob counter
let taps = []; $('count').addEventListener('pointerdown', () => { const n = performance.now(); taps = [...taps.filter(t => n - t < 2000), n]; if (taps.length >= 5 && state === 'play') { taps = []; dropLogo(); } });

/* ---------- menu + hud ---------- */
const logoOn = startLogo($('logo'));
let shownFree = 0, shownArmor = true; function hud() { const n = freed(), all = tanks.length, el = $('count'); $('num').textContent = n; $('tot').textContent = `/ ${all}`; $('prog').style.width = (all ? n / all * 100 : 0) + '%'; el.setAttribute('aria-label', `${n} of ${all} blobs free`); if (n > shownFree) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } shownFree = n; { const j = inside().length, k = $('jarKey'); k.hidden = !babies.length; $('jarNum').textContent = j; k.classList.toggle('none', !j); k.classList.toggle('full', j === babies.length); } $('armorWord').textContent = hero.on ? 'Armor on' : 'Armor off'; $('armorTip').lastElementChild.textContent = hero.on ? 'Hits hard, falls hurt less' : 'Fast, jumps high'; if (hero.on !== shownArmor) { const k = $('armorKey'); k.classList.toggle('off', !hero.on); k.classList.remove('swap'); void k.offsetWidth; k.classList.add('swap'); shownArmor = hero.on; } }
function play() { if (state === 'play') return; startSound(); if (won) restart(); if (!began) { began = true; glide.t = 0; glide.p.copy(camera.position); glide.q.copy(camera.quaternion); cam.yaw = Math.PI; cam.pitch = .3; hero.yaw = Math.PI; let seen = 0; try { seen = localStorage.getItem('blobbash-tut'); } catch {} if (!seen) lesson(0); } state = 'play'; document.body.className = 'playing' + (touch ? ' touch' : '') + (won ? ' won' : ''); setUp(); logoOn(false); lock(); hud(); document.activeElement?.blur?.(); }
function pause() { if (state !== 'play') return; state = 'menu'; keys.clear(); joy = look = null; stick.x = stick.y = 0; stick.run = false; joyHome(); sprint(false); hush(); document.body.className = (touch ? 'touch fingers ' : '') + 'paused'; progress(); setUp(); logoOn(false); setTimeout(() => $('resume').focus({ preventScroll: true }), 30); $('play').textContent = 'Keep playing'; if (document.pointerLockElement) document.exitPointerLock(); }
function win() { if (won) return; won = true; while (popOne()); sfx.win(); if (locked) { locked = false; document.exitPointerLock(); } $('winTime').textContent = `${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')}`; document.body.classList.add('won'); babies.forEach(b => { b.v.y = 9; }); $('play').textContent = 'Play again'; }
function restart() { hp.v = 100; hp.wait = 0; hp.out = 0; hero.top = undefined; $('faint').classList.remove('on'); if (!hero.on) { hero.on = true; chest.recall(0); helmet.recall(.14); } won = false; clock = 0; level.pads.forEach(p => { p.wait = 0; p.full = 1; }); safe.length = 0; clearLetters(); stam.v = 1; stam.tired = false; spawnTanks(); mendCrates(); for (const c of level.crates) { c.b.position.set(...c.home.slice(0, 3)); c.b.quaternion.setFromEuler(0, c.home[3], 0); c.b.velocity.setZero(); c.b.angularVelocity.setZero(); c.b.updateAABB(); } me.position.set(START.x, land(START.x, START.z) + RAD, START.z); me.velocity.setZero(); prev.set(START.x, land(START.x, START.z) + RAD, START.z); cam.yaw = hero.yaw = Math.PI; document.body.classList.remove('won'); $('play').textContent = 'Play'; hud(); }
$('play').onclick = play; $('pause').onclick = pause;
// settings, kept for next time where the browser allows it
const opts = { sound: true, vol: 80, look: 100, mini: true, fast: null, visor: true, dev: false, first: true, front: false }; try { Object.assign(opts, JSON.parse(localStorage.getItem('blobbash') || '{}')); } catch {}
function setUp() { muted = !opts.sound; setVolume(opts.vol / 100); setMuted(muted); level.light = opts.fast ?? touch; document.body.classList.toggle('nomini', !opts.mini); $('sSound').checked = opts.sound; $('sVol').value = opts.vol; $('sLook').value = opts.look; $('sMini').checked = opts.mini; $('sVisor').checked = opts.visor; helmet.mesh.see(opts.visor); chest.mesh.see(opts.visor); $('sFast').checked = !!level.light; $('sDev').checked = opts.dev; $('sFirst').checked = opts.first; if (!opts.dev && dev.fly) flyToggle(false); devBadge(); try { localStorage.setItem('blobbash', JSON.stringify(opts)); } catch {} }
for (const [id, k] of [['sDev', 'dev'], ['sFirst', 'first'], ['sSound', 'sound'], ['sMini', 'mini'], ['sFast', 'fast'], ['sVisor', 'visor']]) $(id).onchange = e => { opts[k] = e.target.checked; setUp(); }; $('sVol').oninput = e => { opts.vol = +e.target.value; opts.sound = opts.vol > 0; setUp(); }; $('sLook').oninput = e => { opts.look = +e.target.value; setUp(); };
let sure = 0; const calmDown = () => { clearTimeout(sure); sure = 0; $('startOver').textContent = 'Start over'; }; $('resume').onclick = play; $('toMap').onclick = () => { play(); bigMap(true); }; $('startOver').onclick = () => { if (!sure) { $('startOver').textContent = 'Lose everything? Click again'; sure = setTimeout(calmDown, 3000); return; } calmDown(); restart(); play(); }; $('dim').onclick = e => { if (e.target === $('dim')) play(); };
function progress() { $('score').textContent = `${freed()} of ${tanks.length} blobs free, ${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')} played`; } $('again').onclick = () => { restart(); lock(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- health ---------- */
const SAFE = 10, hp = { v: 100, wait: 0, out: 0, shown: -1 }; // SAFE: how far he can drop without a scratch
function hurt(d) { if (hp.out || won || opts.dev) return; hp.v = Math.max(0, hp.v - d); hp.wait = 6; const k = Math.min(1, d / 45); sfx.hurt(k); shake = Math.max(shake, .2 + k * .4); hero.sqV -= 6; const o = $('ouch'); o.style.setProperty('--k', .35 + k * .65); o.classList.remove('on'); void o.offsetWidth; o.classList.add('on'); $('hp').classList.remove('hit'); void $('hp').offsetWidth; $('hp').classList.add('hit'); if (hp.v <= 0) { hp.out = 3.3; keys.clear(); joy = null; stick.x = stick.y = 0; joyHome(); sprint(false); sfx.faint(); splatter(); } }
// out of health: the screen goes dark and he wakes up on the closest green pad. Freed blobs stay free
function health(dt) { if (hp.out) { const was = hp.out; hp.out -= dt; if (was > 1 && hp.out <= 1) { const p = me.position, deep = p.y < -10, q = level.pads.filter(q => (q.y < -10) === deep).sort((a, b) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 - (b.x - p.x) ** 2 - (b.z - p.z) ** 2)[0] || { ...START, y: land(START.x, START.z) }; me.position.set(q.x, q.y + RAD + .25, q.z); prev.copy(me.position); me.velocity.setZero(); hero.climb = null; hero.top = me.position.y; S.jump = false; safe.length = 0; hp.v = 100; stam.v = 1; stam.tired = false; } if (hp.out <= 0) { hp.out = 0; $('faint').classList.remove('on'); } }
  else if ((hp.wait -= dt) < 0 && hp.v < 100) hp.v = Math.min(100, hp.v + dt * 5);
  const v = Math.round(hp.v * 2); if (v !== hp.shown) { hp.shown = v; $('hpBar').style.width = $('hpGhost').style.width = v / 2 + '%'; $('hpNum').textContent = Math.ceil(hp.v); $('hp').className = (hp.v <= 30 ? 'low ' : '') + ($('hp').classList.contains('hit') ? 'hit' : ''); } }
const safe = []; // the last few places he stood with room around him
/* ---------- jelly: loose springs that every move, step, turn and landing sets swinging ---------- */
let jellyStep = 0; const JV = { belly: V(), twist: 0 };
function spring(p, v, k, c, max) { for (const a of ['x', 'y', 'z']) { v[a] += (-k * p[a] - c * v[a]) * DT; p[a] += v[a] * DT; if (Math.abs(p[a]) > max) { p[a] = max * Math.sign(p[a]); v[a] *= -.3; } } }
function jelly(dv, dyaw, step, hit) { const T2 = hero.on ? .35 : 1;
  const b = JV.belly; b.x -= dv.x * .16; b.y -= dv.y * .1; b.z -= dv.z * .16; if (step >= 0) b.y += .45; if (hit) b.y -= Math.min(1.8, hit * .14); spring(blob.belly, b, 130, 4.2, .1 * T2);
  JV.twist -= dyaw * 5.5 * T2; JV.twist += (-120 * blob.twist - 5 * JV.twist) * DT; blob.twist = clamp(blob.twist + JV.twist * DT, -.45 * T2, .45 * T2);
  if (hit > 3) { blob.ripple = Math.min(.17, .04 + hit * .011) * T2; blob.wave = 0; } blob.wave += DT * 24; blob.ripple *= 1 - 2.2 * DT; }
/* ---------- one physics tick ---------- */
const DT = 1 / 60, oldV = V(), dv = V(), tmp = V(), tq = new THREE.Quaternion();
// on a jump pad: he sinks into the cloth, it stops him, then it springs back and lets go of him at the top
const DOWN = .19, UP = .13;
function sink() {
  const L = hero.load, m = L.m, y = m.top + RAD; L.t += DT;
  if (state !== 'play' || Math.abs(me.position.y - y) > 1.2 || Math.hypot(me.position.x - L.x, me.position.z - L.z) > 1.2) { hero.load = null; hero.dip = 0; m.jig = .5; return; }
  const k = L.t < DOWN ? Math.sin(L.t / DOWN * Math.PI / 2) : Math.cos(Math.min(1, (L.t - DOWN) / UP) * Math.PI / 2), u = ((L.x - m.x) * m.c - (L.z - m.z) * m.n) / m.w, v = ((L.x - m.x) * m.n + (L.z - m.z) * m.c) / m.w;
  L.s = L.d * k; hero.dip = (L.d + .17) * k * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v);
  me.position.set(L.x, y, L.z); me.velocity.setZero(); hero.top = y; hero.jumpBuf = 0; hero.ground = true; hero.from = m.top;
  if (L.t >= DOWN + UP) { hero.load = null; hero.dip = 0; me.velocity.set(L.vx, m.pow || 25, L.vz); hero.air = 1; hero.ground = false; hero.sqV += 13; m.jig = 1; sfx.boing(); }
}
// dev mode: switched on in the pause menu. Nothing hurts, and V makes him fly through everything, the way the camera looks
const dev = { fly: false }; function flyToggle(on = !dev.fly) { if (on && (!opts.dev || state !== 'play' || hp.out)) return; dev.fly = on; me.collisionFilterMask = on ? 0 : ~(8 | 4); me.velocity.setZero(); hero.top = me.position.y; hero.from = null; safe.length = 0; hero.pinch = hero.pit = 0; hero.gy = undefined; if (S.jump) { S.jump = false; S.t = slamLen; S.idle = 0; hero.lock = 0; } devBadge(); }
function devBadge() { const b = $('dev'); b.hidden = !opts.dev; b.classList.toggle('fly', dev.fly); $('devWord').textContent = dev.fly ? 'Flying' : 'Dev mode'; $('devHow').textContent = touch ? (dev.fly ? 'Stick flies where you look, Jump goes up. Tap here to drop' : 'Tap here to fly') : dev.fly ? 'W A S D fly where you look, Space up, C down, Shift fast, V drop' : 'V to fly'; }
function flyStep(f, r) {
  const yaw0 = hero.yaw, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), cp = Math.cos(cam.pitch), sp = -Math.sin(cam.pitch), l = Math.max(1, Math.hypot(f, r)), v = (keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run || sprintOn ? 52 : 17) / l, up = (keys.has('Space') || $('bJump').classList.contains('down') ? 1 : 0) - (keys.has('KeyC') ? 1 : 0);
  X.set((s * cp * f - c * r) * v, sp * f * v + up * v * l * .8, (c * cp * f + s * r) * v); hero.flv ??= V(); hero.flv.lerp(X, .16); const p = me.position; p.x = clamp(p.x + hero.flv.x * DT, -420, 420); p.y = clamp(p.y + hero.flv.y * DT, -45, 330); p.z = clamp(p.z + hero.flv.z * DT, -480, 360); T.copy(p); me.velocity.setZero(); world.step(DT); p.copy(T); me.velocity.setZero();
  hero.climb = hero.load = hero.from = null; hero.dip = hero.wade = hero.fell = 0; hero.ground = false; hero.jumpBuf = 0; hero.top = hero.lastY = p.y; hero.run = false; hero.air = 1; hero.speed = 0; if (Math.hypot(f, r) > .1) hero.yaw = angle(hero.yaw + angle(Math.atan2(X.x, X.z) - hero.yaw) * .2);
  hero.bob *= .8; hero.sqV += (-190 * (blob.squash - 1) - 11 * hero.sqV) * DT; blob.squash = clamp(blob.squash + hero.sqV * DT, .6, 1.3); hero.tip = lerp(hero.tip || 0, clamp(Math.hypot(hero.flv.x, hero.flv.z) / 40, 0, .5), .1); hero.roll = lerp(hero.roll || 0, 0, .1); hero.phase += DT * 3; for (let i = 0; i < 2; i++) { blob.legs[i][0] = .05; blob.legs[i][1] = -.12 + Math.sin(hero.phase + i * Math.PI) * .08; blob.arms[i] += (0 - blob.arms[i]) * .2; blob.raise[i] += (0 - blob.raise[i]) * .2; }
  dv.set(0, 0, 0); const dy = angle(hero.yaw - yaw0); jelly(dv, dy, -1, 0); bubbles.step(DT, dv, dy, 0); if (chest.state === 'worn') chest.step(DT, dv, dy, 0, .04 + helmet.p.y); if (helmet.state === 'worn') helmet.step(DT, dv, dy, chest.state === 'worn' ? chest.p.y - .03 : 0, .11);
}
function tick() {
  const playing = state === 'play' && !hp.out, f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - stick.y, r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x;
  if (dev.fly) { if (playing) return flyStep(f, r); if (hp.out) flyToggle(false); else { me.velocity.setZero(); return; } }
  oldV.copy(me.velocity); const yaw0 = hero.yaw; let wx = 0, wz = 0;
  if (playing) { const l = Math.max(1, Math.hypot(f, r)), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), run = (keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run || sprintOn) && !stam.tired && stam.v > 0, top = (hero.on ? 6.2 : 8.4) * (run ? 1.6 : 1); hero.run = run && Math.hypot(f, r) > .1; stamina(hero.run); wx = (s * f - c * r) / l * top; wz = (c * f + s * r) / l * top; clock += won ? 0 : DT; }
  const moving = Math.hypot(wx, wz) > .3, acc = hero.ground ? .2 : .07; hero.lock = Math.max(0, (hero.lock || 0) - DT);
  // wading: deeper water slows him down, and he splashes along
  { const y = me.position.y - RAD, d = y > -11 && level.water.dist(me.position.x, me.position.z) < 0 ? level.water.level(me.position.x, me.position.z) - y : 0; hero.wade = d > .15 && d < 2 ? Math.min(1, d) : 0; if (hero.wade) { const k = 1 - .3 * hero.wade; wx *= k; wz *= k; if (hero.ground && Math.hypot(me.velocity.x, me.velocity.z) > 1.5 && (hero.drip = (hero.drip || 0) + DT) > .24) { hero.drip = 0; splashAt(.5); sfx.splash(.5); } } if (hero.wade && !hero.wasWet && me.velocity.y < -3) { splashAt(1.4); sfx.splash(1); } hero.wasWet = hero.wade > 0; }
  if (hero.lock > 0) { wx = wx * .45 + Math.sin(hero.aim) * (S.jump ? 6 : 2.2); wz = wz * .45 + Math.cos(hero.aim) * (S.jump ? 6 : 2.2); }
  me.velocity.x += (wx - me.velocity.x) * acc; me.velocity.z += (wz - me.velocity.z) * acc;
  const want = hero.climb ? Math.atan2(-hero.climb.nx, -hero.climb.nz) : hero.lock > 0 ? hero.aim : moving ? Math.atan2(wx, wz) : state === 'menu' && !began ? menuYaw : hero.yaw; hero.yaw = angle(hero.yaw + angle(want - hero.yaw) * (hero.lock > 0 ? .4 : .2));
  hero.jumpBuf -= DT; hero.air = hero.ground ? 0 : hero.air + DT;
  // Ladders: walk into one, forward (W) goes up and back (S) goes down wherever the camera looks, jump lets go. Vines: walk into one to grab it, forward climbs, back goes down, jump lets go
  hero.letGo = Math.max(0, (hero.letGo || 0) - DT); const vine = playing && !S.jump && hero.letGo <= 0 && !(hero.lock > 0) ? level.vineAt(me.position) : null, into = vine ? -(wx * vine.nx + wz * vine.nz) / 6 : 0, rungs = !!vine?.ladder, dir = rungs && hero.climb ? (f > .2 ? 1 : f < -.2 ? -1 : 0) : into > .2 ? 1 : into < -.2 ? -1 : 0;
  if (hero.jumpBuf > 0 && hero.air < .1) { me.velocity.y = hero.on ? 9 : 11.6; hero.jumpBuf = 0; hero.air = 1; hero.ground = false; hero.sqV += 4; sfx.jump(); }
  if (S.jump && S.t > .24) me.velocity.y = Math.min(me.velocity.y, -17);
  if (vine && (hero.climb || into > .35) && !(dir < 0 && hero.ground)) {
    const rung = () => vine.ladder ? sfx.step() : sfx.leaves(); if (!hero.climb) rung(); hero.climb = vine; hero.sway = (hero.sway || 0) + ((rungs ? dir : Math.abs(into) > .2) ? DT : 0); if (hero.sway > .42) { hero.sway = 0; rung(); }
    const tx = -vine.nz, tz = vine.nx, along = rungs && dir ? 0 : clamp(wx * tx + wz * tz, -3, 3) * .55, up = dir > 0 ? 4.6 : dir < 0 ? -4.2 : 0; const hug = vine.ladder && me.position.y < vine.y1 + .75 ? (((me.position.x - vine.x) * vine.nx + (me.position.z - vine.z) * vine.nz) - .5) * 7 : vine.ladder ? 5 : 1.6; me.velocity.set(tx * along - vine.nx * hug, up + 22 * DT, tz * along - vine.nz * hug); if (up || along) hero.phase += DT * 9;
    if (hero.jumpBuf > 0) { hero.jumpBuf = 0; hero.climb = null; hero.letGo = .4; me.velocity.set(vine.nx * 6.5, 7.5, vine.nz * 6.5); sfx.jump(); }
  } else hero.climb = null;
  world.step(DT);
  // rolling ground: stand on it, and stick to it going downhill
  const feet = Math.max(me.position.y, prev.y) - RAD; const pinched = level.block(me.position, me.velocity, RAD, feet, prev);
  // safety net: wedged in a crack for more than a moment? hop back to the last spot where he stood freely
  hero.pinch = pinched ? (hero.pinch || 0) + DT : 0;
  // walled in on every side by more than he can jump: same rescue
  if ((hero.pitN = (hero.pitN || 0) + 1) % 12 === 0) { if (hero.ground || hero.gy === undefined) hero.gy = feet; const held = Math.hypot(me.position.x - (hero.px ?? 0), me.position.z - (hero.pz ?? 0)) < 1.2; hero.px = me.position.x; hero.pz = me.position.z; let open = !held; for (let k = 0; k < 10 && !open; k++) { const c = Math.cos(k * .6283), s = Math.sin(k * .6283); let hi = 0; for (const d of [.7, 1.2, 1.7, 2.2]) hi = Math.max(hi, land(me.position.x + c * d, me.position.z + s * d, hero.gy + 3) - hero.gy); if (hi < 1.8) open = true; } hero.pit = open ? 0 : (hero.pit || 0) + 1; if (hero.pit > 4) { hero.pit = 0; hero.pinch = 1; } } if (hero.pinch > .5 && safe.length) { const s = safe[0]; me.position.set(s[0], s[1] + .3, s[2]); me.velocity.setZero(); prev.copy(me.position); hero.pinch = 0; hero.rescues = (hero.rescues || 0) + 1; } level.fence(me.position, me.velocity, 1.3); for (const b of bits) settle(b.b); for (const p of pieces) if (p.body) settle(p.body, .5); for (const o of [...level.crates.map(c => c.b), ...pieces.map(p => p.body)]) if (o) level.fence(o.position, o.velocity, 1);
  const was = hero.ground; const lift = me.position.y - RAD - Math.max(land(me.position.x, me.position.z, feet, true), level.deckAt(me.position.x, me.position.z, feet)), onLand = lift <= .01 || (was && lift < .3 && me.velocity.y <= .5); if (onLand) { me.position.y -= lift; if (me.velocity.y < 0) me.velocity.y = 0; }
  hero.ground = onLand; for (const c of world.contacts) if ((c.bi === me && c.ni.y < -.5) || (c.bj === me && c.ni.y > .5)) hero.ground = true; if (me.velocity.y > 3) hero.ground = false; // giant mushrooms throw him back up, higher if he falls on them from higher. Jumping at the right moment adds a bit more
  hero.fell = me.velocity.y < -1 ? Math.max(hero.fell || 0, -me.velocity.y) : hero.ground ? (hero.fell || 0) : 0; if (hero.load) sink(); else if ((hero.ground || me.velocity.y < -2) && playing) { const m = level.bouncy(T.set(me.position.x, me.position.y - RAD, me.position.z), !hero.ground); if (m?.pad) { hero.load = { m, t: 0, x: me.position.x, z: me.position.z, vx: me.velocity.x, vz: me.velocity.z, d: Math.min(.56, .42 + hero.fell * .014) }; hero.sqV -= 6; if (S.jump) { S.jump = false; S.t = slamLen; S.idle = 0; hero.lock = 0; } sink(); } else if (m) { hero.from = m.top; me.velocity.y = m.cloth ? clamp(12.5 + hero.fell * .3, 13.5, 17.5) : clamp(11.5 + hero.fell * .28, 12, 17) + (hero.jumpBuf > 0 ? 1.5 : 0); /* a cloth throws him up, but never like a jump pad (25) */ hero.jumpBuf = 0; hero.air = 1; hero.ground = false; hero.sqV += 9; m.jig = 1; sfx.boing(); if (S.jump) { S.jump = false; S.t = slamLen; S.idle = 0; hero.lock = 0; } } hero.fell = 0; }
  // after a bounce a landing only hurts if it is lower than where he bounced (the pad itself is almost a meter high, so the ground beside it is fine)
  // falling: the highest point since he last stood somewhere counts. Water, vines, ladders and bouncy mushrooms save him
  { const y = me.position.y, soft = hero.climb || hero.wade > .3 || hero.air === 1 && me.velocity.y > 10; if (hero.top === undefined || Math.abs(y - hero.lastY) > 2.5 || soft || !playing) hero.top = y; if (hero.climb || hero.wade > .3 || !playing) hero.from = null; if (hero.ground && !soft) { const h = hero.top - y, ok = hero.from != null && y - RAD > hero.from - 1; hero.from = null; hero.top = y; if (h > SAFE && playing && !ok) hurt((h - SAFE) * 4.5 * (hero.on ? .5 : 1)); } else hero.top = Math.max(hero.top, y); hero.lastY = y; }
  if (S.jump && ((hero.ground && S.t > .08) || S.t > 1.6)) slam();
  if (hero.ground && !was && oldV.y < -3) { hero.sqV -= Math.min(9, -oldV.y * .75); if (playing) sfx.land(-oldV.y / 14); }
  if (!isFinite(me.position.y)) { me.position.set(0, 3, 5); me.velocity.setZero(); }
  if (hero.ground && !hero.pinch && (!safe.length || Math.hypot(me.position.x - safe.at(-1)[0], me.position.z - safe.at(-1)[2]) > 1.5)) { safe.push([me.position.x, me.position.y, me.position.z]); if (safe.length > 3) safe.shift(); }
  // body wobble
  dv.set(me.velocity.x - oldV.x, me.velocity.y - oldV.y, me.velocity.z - oldV.z); const cs = Math.cos(hero.yaw), sn = Math.sin(hero.yaw); dv.set(dv.x * cs - dv.z * sn, dv.y, dv.x * sn + dv.z * cs);
  const demo = !began; hero.speed = demo ? 3.4 : Math.hypot(me.velocity.x, me.velocity.z); const go = hero.ground && hero.speed > .5; if (go) hero.phase += DT * (4.5 + hero.speed * 1.05); const st = Math.floor(hero.phase / Math.PI);
  if (go && st !== hero.lastSide) for (const f of helmet.mesh.pads) f.w += (st % 2 ? 1 : -1) === f.s ? 5.2 : 3.4;
  if (go && st !== hero.lastSide) { hero.lastSide = st; if (playing) sfx.step(); const s = st % 2 ? 1 : -1; helmet.w.z += s * 1.5; helmet.w.y += s * .8; chest.w.z -= s * 1.1; blob.lag && (hero.lagV.x += s * .5); }
  const amp = go ? clamp(hero.speed / 7, .25, 1) : 0; hero.bob += (Math.abs(Math.sin(hero.phase)) * .13 * amp - hero.bob) * .5;
  hero.sqV += (-190 * (blob.squash - 1) - 11 * hero.sqV) * DT; blob.squash = clamp(blob.squash + hero.sqV * DT, hero.on ? .82 : .55, hero.on ? 1.15 : 1.4);
  for (const a of ['x', 'z']) { hero.lagV[a] += -dv[a] * .3 + (-130 * blob.lag[a] - 7 * hero.lagV[a]) * DT; blob.lag[a] = clamp(blob.lag[a] + hero.lagV[a] * DT, -.3, .3); }
  if (hero.on) blob.lag.multiplyScalar(.75);
  jelly(dv, angle(hero.yaw - yaw0), go && st !== jellyStep ? (st % 2 ? 1 : 0) : -1, !was && hero.ground ? Math.max(0, -oldV.y) : 0); bubbles.step(DT, dv, angle(hero.yaw - yaw0), !was && hero.ground ? Math.max(0, -oldV.y) : 0); jellyStep = st;
  // in the air: he stretches as he pushes off, tucks up at the top, then paddles with his legs and arms on the way down. The arms stay by his sides: lifted, they stretch into wings
  const flying = !hero.ground && !hero.climb && hero.air > .04, vy = me.velocity.y; if (flying && !hero.flew) { hero.side = -(hero.side || 1); JV.twist += hero.side * (hero.on ? 1.2 : 3.4); hero.sqV += clamp(vy, 0, 14) * .42; hero.paddle = hero.side > 0 ? 0 : Math.PI; } hero.flew = flying; hero.fly = lerp(hero.fly || 0, flying ? 1 : 0, flying ? .22 : .3); const fl = hero.fly, rise = clamp(vy / 9, 0, 1), drop = clamp(-vy / 9, 0, 1), peak = Math.max(0, 1 - Math.abs(vy) / 4.5); hero.paddle = (hero.paddle || 0) + DT * (7 + 11 * drop + 3 * hero.speed / 7);
  if (flying) { hero.sqV += (rise * 24 + drop * 13 - peak * 20) * DT * (hero.on ? .6 : 1.3); blob.lag.y = 0; }
  { const fwd = clamp(hero.speed / 7, 0, 1.3); hero.tip = lerp(hero.tip || 0, flying ? fwd * (rise * .20 - drop * .13) - drop * .04 : 0, .12); hero.roll = lerp(hero.roll || 0, flying ? (hero.side || 1) * (.07 * rise + .05 * Math.sin(hero.paddle * .5) * drop) : 0, .12); }
  for (let i = 0; i < 2; i++) { const ph = hero.phase + i * Math.PI, up = Math.max(0, Math.sin(ph)), q = hero.paddle + i * Math.PI, sd = (i ? -1 : 1) * (hero.side || 1), walk = hero.climb ? up * .16 : up * .17 * amp, stride = hero.climb ? .1 : Math.cos(ph) * -.2 * amp;
    const airUp = -.10 * rise + .19 * peak + drop * (.07 + .11 * Math.sin(q)), airZ = rise * (-.10 + sd * .13) + peak * (.06 + sd * .07) + drop * .19 * Math.cos(q); blob.legs[i][0] = walk * (1 - fl) + airUp * fl; blob.legs[i][1] = stride * (1 - fl) + airZ * fl;
    const sw = hero.climb ? .3 + Math.cos(ph) * .22 : Math.cos(ph) * .22 * amp * (1 - fl) + fl * (-.26 * rise + .12 * peak + drop * .24 * Math.sin(q)), lift = hero.on ? 0 : fl * (.03 * rise + .07 * peak + drop * (.08 + .05 * Math.sin(hero.paddle * 1.5 + i * .7))); blob.arms[i] += (sw - blob.arms[i]) * .3; blob.raise[i] += (lift - blob.raise[i]) * .24; }
  // armor: head pushes the helmet up, helmet falls back down
  const sq = (blob.squash - 1), dy = angle(hero.yaw - yaw0); if (chest.state === 'worn') { chest.step(DT, dv, dy, hero.bob * .8 + sq * .5, .04 + helmet.p.y); } if (helmet.state === 'worn') helmet.step(DT, dv, dy, Math.max(hero.bob + sq * 1.15, chest.state === 'worn' ? chest.p.y - .03 : -9), .11);
  // shoulder pads: heavy flaps on a hinge. Steps and bumps kick them up, falling lifts them, then they smack back down
  const hop = helmet.v.y - (hero.lastHop || 0); hero.lastHop = helmet.v.y;
  for (const f of helmet.mesh.pads) {
    if (helmet.state === 'worn') f.w += -(22 * DT + dv.y) * 2.1 + clamp(hop, -3, 3) * 1.1 - f.s * dv.x * 1.3 + (hero.ground ? 0 : clamp(-me.velocity.y, 0, 18) * 3.4 * DT) + f.s * dy * 6;
    else if (helmet.state === 'carried') f.w += -46 * DT + (Math.random() < .09 ? 5 : 0); else f.w -= 46 * DT;
    f.w *= 1 - 2.2 * DT; f.a += f.w * DT;
    if (f.a < 0) { if (f.w < -2.2 && playing && helmet.state === 'worn') sfx.card((-f.w - 1.5) / 14, .75, 'pad' + f.s, .07); f.a = 0; f.w *= f.w < -.8 ? -.38 : 0; } if (f.a > .95) { f.a = .95; f.w *= -.3; }
    f.hinge.rotation.z = f.s * f.a;
  }
  if (playing) sfx.rustle(pieces.reduce((a, p) => a + (p.state === 'worn' ? p.w.length() * .006 + p.v.length() * .008 : 0), 0) - .012);
  // sword bounces against his back
  S.wx += dv.z * .5 + (-60 * S.sx - 4 * S.wx) * DT; S.wz += dv.x * .5 - dy * 2 + (-45 * S.sz - 3 * S.wz) * DT; S.sx += S.wx * DT; S.sz += S.wz * DT; if (S.sx < 0) { if (S.wx < -1 && S.b < .05 && playing) sfx.card(-S.wx / 14, .7, 'sword', .07); S.sx = 0; S.wx *= -.4; } S.sx = Math.min(S.sx, .16); S.sz = clamp(S.sz, -.14, .14); if (go) S.wz += Math.cos(hero.phase) * .25 * amp;
}
let menuYaw = .55;
/* ---------- first person: in the halls the camera sits behind his own eyes. His body is left out of the picture (layer 4), only the sword and his arms show ---------- */
const eyes = { k: 0, on: false, wait: 0, was: .3, step: 0, body: null };
// Y switches the view. The halls and the rest of the world each remember what he picked
const inHall = () => !!level.halls.inside(pos.x, pos.z, pos.y + .3); function switchView() { if (inHall()) opts.first = !opts.first; else opts.front = !opts.front; eyes.wait = 9; setUp(); }
function eyesOpen(dt) { const want = (inHall() ? opts.first : opts.front) && !dev.fly && state !== 'menu' && !hero.climb; eyes.wait = want === eyes.on ? 0 : eyes.wait + dt; if (eyes.wait > (want ? .10 : .22)) { eyes.on = want; eyes.wait = 0; if (want) { eyes.was = cam.pitch; eyes.to = .04; } else eyes.to = Math.max(.18, Math.min(.4, eyes.was)); } if (eyes.to !== undefined && dt) { cam.pitch = lerp(cam.pitch, eyes.to, 1 - Math.exp(-dt * 12)); if (Math.abs(cam.pitch - eyes.to) < .015) eyes.to = undefined; } eyes.k = clamp(eyes.k + (eyes.on ? dt : -dt) / .28, 0, 1); const e = ease(eyes.k);
  if (!eyes.body) { eyes.body = new Set(); const keep = [sword, ...nubs]; for (const c of root.children) if (!keep.includes(c)) eyes.body.add(c); } for (const c of eyes.body) { const n = pieces.some(p => p.mesh === c && p.state !== 'worn') ? 0 : 4; if (c.userData.lay !== n) { c.userData.lay = n; c.traverse(o => o.layers.set(n)); } } const hide = e > .55, held = S.b > .02; if (hide) camera.layers.disable(4); else camera.layers.enable(4); sword.visible = !hide || held; for (const n of nubs) n.visible = !hide || held;
  if (e <= 0) return; eyes.step += dt * hero.speed * (hero.ground ? 1 : 0); const p = cam.pitch, c = Math.cos(p), dir = X.set(Math.sin(cam.yaw) * c, -Math.sin(p), Math.cos(cam.yaw) * c), low = eyes.dip = lerp(eyes.dip || 0, clamp((1 - blob.squash) * .35, -.12, .2), 1 - Math.exp(-dt * 16)), at = T.set(pos.x, pos.y + 1.28 - low + Math.sin(eyes.step * 1.5) * .028 * Math.min(1, hero.speed / 4), pos.z).addScaledVector(dir, .12);
  camera.position.lerp(at, e); const q = tq.copy(camera.quaternion); camera.lookAt(at.add(dir)); camera.quaternion.slerpQuaternions(q, Q1.copy(camera.quaternion), e); camera.fov = lerp(camera.fov, 74, e); }

/* ---------- drawing ---------- */
const D = V(), T = V(), X = V(), Z = V(), M = new THREE.Matrix4(), bP = V(), bQ = new THREE.Quaternion(), hP = V(), hQ = new THREE.Quaternion(), pos = V(), eul = new THREE.Euler();
function pose(dt, alpha) {
  if (eyes.on && !hero.climb && !(hero.lock > 0)) hero.yaw = cam.yaw;
  pos.set(lerp(prev.x, me.position.x, alpha), lerp(prev.y, me.position.y, alpha) - RAD - (hero.dip || 0), lerp(prev.z, me.position.z, alpha)); root.position.copy(pos); root.rotation.set(hero.tip || 0, hero.yaw, hero.roll || 0, 'YXZ'); if (hero.tip || hero.roll) root.position.add(T.set(0, .7, 0)).sub(X.set(0, .7, 0).applyQuaternion(Q1.setFromEuler(E1.set(hero.tip || 0, hero.yaw, hero.roll || 0, 'YXZ')))); // leaning round his middle
  if (S.jump) { const a = ease(clamp(S.t / .36, 0, 1)) * Math.PI * 2; root.rotation.x = a; root.position.add(T.set(0, .85, 0)).sub(X.set(0, .85, 0).applyEuler(root.rotation)); } root.updateMatrixWorld();
  hero.blinkT -= dt; if (hero.blinkT < 0) hero.blinkT = rand(1.5, 4.5); blob.blink = hero.blinkT < .12 ? 1 : 0;
  blob.group.position.y = hero.bob; blob.group.scale.set(1 - .17 * nubs[0].k, 1, 1 - .19 * nubs[0].k);
  // sword
  S.t += dt; const len = S.n === 3 ? slamLen : swingLen; if (!S.jump && S.t >= len) { S.idle += dt; if (S.queued && S.t >= len + swingGap) swing(); } const out = S.jump || S.t < len || S.idle < .45; const b0 = S.b; S.b = clamp(S.b + (out ? dt / .07 : -dt / .2), 0, 1); if (b0 > 0 && S.b === 0) { chest.w.x += .5; helmet.w.x += .6; }
  bP.set(-.5, 1.5 + hero.bob * .7 + chest.p.y * .5, hero.on ? -.75 : -.66); bQ.setFromEuler(eul.set(.05 + S.sx, 0, -2.27 + S.sz * .7));
  holster.position.copy(bP); holster.quaternion.copy(bQ); jar.g.position.set(JAR.x, JAR.y + hero.bob * .7 + chest.p.y * .5, JAR.z + (hero.on ? 0 : .12)); jar.g.rotation.x = .04 + S.sx * .5; jar.tick(dt, babies.filter(b => b.jar === 2).length, performance.now() / 1000, clamp(-me.velocity.y * .06, -.4, .4));
  const q = clamp(S.t / len, 0, S.jump ? .77 : 1), k = q < .22 ? 0 : ease(clamp((q - .22) / .5, 0, 1)); swingDir(S.n, k, D); swingDir(S.n, Math.min(1, k + .02), T); if (k > .98) { swingDir(S.n, .98, X); T.copy(D).sub(X); } else T.sub(D);
  X.copy(T).addScaledVector(D, -T.dot(D)).normalize(); Z.crossVectors(X, D); hQ.setFromRotationMatrix(M.makeBasis(X, D, Z)); hP.set(-.1, S.n >= 2 ? 1.05 : .82, .05).addScaledVector(D, 1.36);
  const e = ease(S.b); S.P.lerpVectors(bP, hP, e); S.Q.slerpQuaternions(bQ, hQ, e); sword.position.copy(S.P); sword.quaternion.copy(S.Q);
  if (q > .25 && !S.noise) { S.noise = true; sfx.whoosh(S.weak ? -1 : S.n); hero.lagV.x += (S.n === 1 ? -1 : 1) * 2; } if (!S.hit && q > .46) { S.hit = true; strike(); }
  // arms
  for (const n of nubs) { const hold = n.s < 0 ? e : 0, showing = hero.on || hold > .02; n.k += ((showing ? 1 : 0) - n.k) * Math.min(1, dt * 16); const i = n.s > 0 ? 0 : 1; blob.tuck[i] = n.k;
    const sh = tmp.set(n.s * (hero.on ? .62 : .5), 1.06 + hero.bob + chest.p.y * .4, (hero.on ? -.1 : 0) + blob.arms[i] * (hero.on ? .5 : 0)); n.position.copy(sh); n.rotation.set(-blob.arms[i] * 1.6, 0, n.s * .16); n.scale.set(.84, 2.15, .86).multiplyScalar(Math.max(.001, n.k)); n.position.y -= .33; n.position.x += n.s * .02;
    if (hold > .02) { const hand = X.set(0, GRIP, 0).applyQuaternion(S.Q).add(S.P); hand.lerp(sh, 1 - hold); const len = hand.distanceTo(sh); n.position.lerpVectors(sh, hand, .5); root.localToWorld(T.copy(hand)); n.lookAt(T); n.scale.set(.82, .82, (len / 2 + .2) / .24); } }
  // armor pieces
  for (const p of pieces) { p.rest(bP, bQ);
    if (p.state === 'worn') { p.mesh.position.copy(bP); p.mesh.quaternion.copy(bQ); }
    else if (p.state === 'loose') { p.mesh.quaternion.copy(p.body.quaternion); p.mesh.position.set(0, -p.mid, 0).applyQuaternion(p.mesh.quaternion).add(p.body.position); }
    else if (p.state === 'fly') { p.t += dt / .42; const t = ease(clamp(p.t, 0, 1)); root.localToWorld(bP); bQ.premultiply(root.quaternion); p.mesh.position.lerpVectors(p.P0, bP, t); p.mesh.position.y += Math.sin(t * Math.PI) * 1.6; p.mesh.quaternion.slerpQuaternions(p.Q0, bQ, t);
      if (p.t >= 1) { root.attach(p.mesh); p.state = 'worn'; p.p.set(0, .14, 0); p.v.set(0, -3, 0); p.w.set(rand(-3, 3), rand(-3, 3), rand(-3, 3)); p.r.set(0, 0, 0); p.floor0 = 0; hero.sqV -= 3; sfx.card(.9, p.size, 'snap'); } } }
  blob.deform(); bubbles.draw(camera);
  { const w = chest.state === 'worn'; armorBelt.visible = w; blobBelt.visible = !w; if (w) { armorBelt.position.copy(chest.mesh.position); armorBelt.quaternion.copy(chest.mesh.quaternion); } else blobBelt.fit(); }
  // swoosh ribbon
  root.updateMatrixWorld(true); if (q > .22 && q < .78) trail.pts.unshift([sword.localToWorld(V(0, 1.5, 0)), sword.localToWorld(V(0, .45, 0))]); else trail.pts.pop(); if (trail.pts.length > trail.n) trail.pts.length = trail.n;
  trail.m.visible = trail.pts.length > 2; if (trail.m.visible) { const a = trail.g.attributes.position; for (let i = 0; i < trail.n; i++) { const p = trail.pts[Math.min(i, trail.pts.length - 1)], w = i / (trail.pts.length - 1); T.lerpVectors(p[1], p[0], Math.min(1, w)); a.setXYZ(i * 2, p[0].x, p[0].y, p[0].z); a.setXYZ(i * 2 + 1, T.x, T.y, T.z); } a.needsUpdate = true; }
}
// two or more freed blobs: they run over to dropped armor, lift it on their heads and bring it along
function crew(dt) {
  pieces.forEach((p, i) => {
    if (p.state !== 'loose' && p.state !== 'carried') { p.idle = 0; if (p.crew) { p.crew.forEach(b => { b.job = null; }); p.crew = null; } return; }
    if (babies.length < 2 || won || !p.crew && !outside().length) return;
    if (p.state === 'loose') {
      p.idle = (p.idle || 0) + dt; if (p.idle < .9) return;
      if (!p.crew) { const idle = outside(); p.crew = idle.slice(0, idle.length >= 4 ? 2 : 1); p.crew.forEach((b, k) => { b.job = p; b.mate = k ? p.crew[0] : null; }); }
      const c = p.crew[0], q = p.body.position; if (c && Math.hypot(c.p.x - q.x, c.p.z - q.z) < 1.5 && Math.abs(c.p.y - q.y) < 2 || p.idle > 6) { world.removeBody(p.body); p.body = null; p.state = 'carried'; p.k = 0; sfx.squeak(); sfx.card(.5, p.size, 'lift'); }
    } else { // riding on their heads
      const [a, m] = p.crew; p.k = Math.min(1, p.k + dt / .35); const e = Math.min(1, dt * (8 + 40 * p.k * p.k)), hx = m ? (a.p.x + m.p.x) / 2 : a.p.x, hz = m ? (a.p.z + m.p.z) / 2 : a.p.z;
      p.mesh.position.lerp(T.set(hx, a.p.y + .7 * a.sq + .02, hz), e); bQ.setFromEuler(eul.set(clamp(-a.v.y * .02, -.2, .2), a.g.rotation.y, Math.sin(clockT * 9 + i * 2) * .07)); p.mesh.quaternion.slerp(bQ, Math.min(1, dt * 12));
    }
  });
}
let clockT = 0;
function others(dt, time) {
  clockT = time; crew(dt);
  health(state === 'play' ? dt : 0); teach(dt); staminaBar(); guide(dt);
  for (const p of level.pads) { // step on a charged pad: full stamina at once, then it has to brew again
    if (p.wait > 0) { p.wait -= dt; p.full = Math.min(1, 1 - Math.max(0, p.wait) / PADWAIT); if (p.wait <= 0) { p.full = 1; if (Math.hypot(p.x - me.position.x, p.z - me.position.z) < 25) sfx.ready(); } }
    else if (state === 'play' && !hp.out && (stam.v < .985 || hp.v < 99) && Math.abs(me.position.y - RAD - p.y) < .9 && Math.hypot(p.x - me.position.x, p.z - me.position.z) < p.r) { stam.v = 1; hp.v = 100; stam.rest = 0; stam.tired = false; p.wait = PADWAIT; p.full = 0; hero.sqV += 4; sfx.charge(); ringT = .1; ring.position.set(p.x, p.y + .45, p.z); for (let i = 0; i < 9; i++) { const r = rand(.06, .14); bit(new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), gooDrop), V(p.x, p.y + .5, p.z), V(rand(-2.5, 2.5), rand(4, 8), rand(-2.5, 2.5)), [r, r, r]); } }
    const u = p.m.goo.material.uniforms; u.full.value += (p.full - u.full.value) * Math.min(1, dt * 10); u.t.value = time; const pulse = p.full >= 1 ? 1 + .025 * Math.sin(time * 3 + p.x) : 1; p.m.goo.scale.set(pulse, 1, pulse);
  }
  ringT += dt; ring.visible = ringT < .35; if (ring.visible) { const k = ringT / .35; ring.scale.setScalar(.6 + 3.2 * Math.sqrt(k)); ring.material.opacity = .85 * (1 - k); }
  for (const l of letters) { const q = l.b.position, f = land(q.x, q.z); if (q.y < f + .3) { q.y = f + .5; l.b.velocity.y = Math.max(0, l.b.velocity.y); } level.fence(q, l.b.velocity, 1.5); l.g.position.copy(q); l.g.quaternion.copy(l.b.quaternion); l.g.wobble(time); }
  for (const q of level.shrooms) if (q.s.jig > 0) { q.s.jig = Math.max(0, q.s.jig - dt * 1.7); const t = 1 - q.s.jig, j = -Math.cos(t * 22) * q.s.jig ** 2 * .3; q.m.scale.set(q.r * (1 - j * .55), q.h * (1 + j), q.r * (1 - j * .55)); }
  // jump pads: the cloth goes down with him, and shivers after it has thrown him up
  for (const q of level.jumps) if (q.s.jig > 0) { q.s.jig = Math.max(0, q.s.jig - dt * .85); const t = (1 - q.s.jig) / .85; q.m.cloth.scale.y = Math.min(.6, .13 - Math.sin(t * 21) * q.s.jig ** 2.6 * .95); }
  if (hero.load) { const q = level.jumps.find(q => q.s === hero.load.m); q.s.jig = 0; q.m.cloth.scale.y = .13 + hero.load.s; }
  for (const c of level.crates) { c.m.position.copy(c.b.position); c.m.quaternion.copy(c.b.quaternion); if (c.jig > 0) { c.jig = Math.max(0, c.jig - dt * 3.2); const j = Math.sin(c.jig * 26) * c.jig * .035; c.m.scale.set(c.s * (1 + j), c.s * (1 - j), c.s * (1 + j)); } }
  for (const t of tanks) if (!t.dead) { t.shake *= Math.exp(-dt * 5); t.g.slosh(time + t.seed, .025 + t.shake * .09); t.g.rotation.z = Math.sin(time * 38) * .07 * t.shake; const bl = (time * .3 + t.seed) % 1 > .97 ? .12 : 1; for (const e of t.g.eyes) { e.scale.y = bl; e.position.x = (e === t.g.eyes[1] ? 1 : -1) * (t.g.look?.[0] ?? .26) + clamp(angle(Math.atan2(me.position.x - t.g.position.x, me.position.z - t.g.position.z) - t.ry), -1, 1) * (t.g.look?.[1] ?? .13); } }
  splashes = splashes.filter(s => { s.v.y -= 16 * dt; s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p); s.m.scale.setScalar(s.r); if (s.p.y > s.y - .1) return true; scene.remove(s.m); return false; });
  bits = bits.filter(b => { b.t += dt; b.mesh.position.copy(b.b.position); b.mesh.quaternion.copy(b.b.quaternion); if (b.t > 2.4) b.mesh.scale.setScalar(Math.max(.01, 1 - (b.t - 2.4) * 2)); if (b.t < 2.9) return true; scene.remove(b.mesh); world.removeBody(b.b); return false; });
  jarHold(dt); for (const b of babies) { // freed blobs hop after him
    if (b.jar === 2) { b.g.visible = false; b.p.copy(me.position); continue; } if (b.jar === 1) { b.g.visible = true; if ((b.wait0 -= dt) > 0) { b.sq = 1 - .25 * Math.sin(Math.min(1, 1 - b.wait0 * 3) * 3.14); const w = .5 / Math.sqrt(b.sq); b.g.position.copy(b.from); b.g.scale.set(w, .5 * b.sq, w); continue; }
      if (!b.jt) sfx.squeak(); b.jt += dt / b.len; const k = clamp(b.jt, 0, 1), e = jar.g.localToWorld(T.set(0, JAR.h * 1.05, 0)), f = k * k * (3 - 2 * k), up = Math.sin(Math.min(1, k * 1.08) * Math.PI), far = b.from.distanceTo(e), a = Math.atan2(e.x - b.from.x, e.z - b.from.z) + Math.PI / 2, s = Math.sin(k * 6.283) * Math.min(1.5, .4 + far * .12) * b.spin * (1 - k); const was = X.copy(b.g.position); b.g.position.lerpVectors(b.from, e, f); b.g.position.y += up * (1.1 + far * .16); b.g.position.x += Math.sin(a) * s; b.g.position.z += Math.cos(a) * s; const v = was.sub(b.g.position).length() / Math.max(.004, dt), w = .5 * (1 - .74 * k ** 3), st = 1 + Math.min(.9, v * .05); b.g.scale.set(w / Math.sqrt(st), w * st, w / Math.sqrt(st)); b.g.rotation.y += dt * 11 * b.spin; if (Math.random() < dt * 14) gooSplash(1, .6, b.g.position.clone());
      if (b.jt >= 1) { b.jar = 2; b.g.visible = false; jar.bump(1); gooSplash(3, 3.2); sfx.splat(.35); hud(); } continue; }
    const seek = b.job?.state === 'loose' ? b.job.body.position : null, near = seek ? .5 : 1;
    if (b.mate && b.job?.state === 'carried') { const l = b.mate, s = l.g.rotation.y; b.p.set(l.p.x + Math.cos(s) * .62, l.p.y, l.p.z - Math.sin(s) * .62); b.sq = l.sq; b.yaw = l.yaw; b.v.set(0, 0, 0); b.g.scale.copy(l.g.scale); b.g.position.copy(b.p); b.g.rotation.y = s; continue; }
    // he went somewhere they cannot follow
    { const dy = Math.abs(b.p.y - me.position.y), dh = Math.hypot(b.p.x - me.position.x, b.p.z - me.position.z); b.lost = !b.job && (dy > 6 && hero.ground || dh > 15 || dy > 18) ? (b.lost || 0) + dt : 0; if (b.lost > .7 + b.r * .2) { b.lost = 0; b.v.set(0, 0, 0); if (dh < 9 && dy < 9) { b.jar = 1; b.jt = b.wait0 = 0; b.len = .6; b.spin = 1; b.from = b.p.clone(); jar.open(.7); } else { b.jar = 2; b.g.visible = false; jar.bump(); sfx.splat(.3); } hud(); continue; } } // left behind: back into the jar
    b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt); level.fence(b.p, b.v, 1); { const q = level.halls.inside(b.p.x, b.p.z, b.p.y); if (q && b.p.y > q.y + (q.s.door ? 1.7 : 2.8)) { b.p.y = q.y + (q.s.door ? 1.7 : 2.8); if (b.v.y > 0) b.v.y = 0; } }
    const fl = level.top(b.p.x, b.p.z, b.p.y + .5); if (b.p.y < fl && b.v.y < 0) { b.p.y = fl; if (b.v.y < -2) b.sv -= 5; b.v.set(0, 0, 0); b.wait -= dt;
      if (b.wait < 0) { const tx = (seek ? seek.x : me.position.x + Math.sin(b.a) * b.r) - b.p.x, tz = (seek ? seek.z : me.position.z + Math.cos(b.a) * b.r) - b.p.z, d = Math.hypot(tx, tz), rise = Math.max(0, (seek ? seek.y - .3 : me.position.y - RAD) - fl); b.wait = won ? rand(0, .15) : rand(.02, .2); if (d > near || won) { const hop = Math.sqrt(2 * 22 * (rise + (won ? 1.3 : .7))), air = 2 * hop / 22, s = won ? 0 : Math.min(1, 8 * air / d); b.v.set(tx * s / air, hop, tz * s / air); if (!won) b.yaw = Math.atan2(tx, tz); b.sv += 4; if (Math.random() < .16) sfx.squeak(); } else { b.wait = rand(.4, 1.6); b.yaw = Math.atan2(me.position.x - b.p.x, me.position.z - b.p.z); } } }
    b.sv += (-170 * (b.sq - 1) - 9 * b.sv) * dt; b.sq = clamp(b.sq + b.sv * dt, .5, 1.5); const w = .5 / Math.sqrt(b.sq); b.g.scale.set(w, .5 * b.sq, w); b.g.visible = Math.hypot(b.p.x - camera.position.x, b.p.y + .4 - camera.position.y, b.p.z - camera.position.z) > 1.25; b.g.position.copy(b.p); /* never right in front of the lens */ b.g.rotation.y += angle(b.yaw - b.g.rotation.y) * Math.min(1, dt * 10);
  }
}
const glide = { t: 1, p: V(), q: new THREE.Quaternion() }, camAt = V(START.x, land(START.x, START.z) + 1, START.z), camPos = V();
// underground: no sun, no sky, just lantern light (painted on the rock) and darkness further off
let dark = 0; const PIT = new THREE.Color(0x0c0a10), fogNear = scene.fog.near, fogFar = scene.fog.far;
let shady = 0; const LEAFY = new THREE.Color(0xa9dcc0), LEAFLOW = new THREE.Color(0x4a7a66), WOODS = new THREE.Color(0x1f4238);
function gloom(dt, deep) { { const under = !deep && pos.y < land(pos.x, pos.z) + 9 ? level.shade(pos.x, pos.z) : 0, bright = clamp(sun.intensity / 1.9, 0, 1); shady += (under - shady) * (1 - Math.exp(-dt * 2.6)); if (shady < .004) shady = 0; level.grove.tick(dt, camera.position, sky.light, sun.color, bright, shady, deep);
    if (shady) { const beam = level.lit(pos.x, pos.z); hero.inBeam = lerp(hero.inBeam || 0, beam, 1 - Math.exp(-dt * 7)); const k = shady * (1 - .45 * hero.inBeam); hemi.color.lerp(LEAFY, shady * .7); hemi.groundColor.lerp(LEAFLOW, shady * .8); hemi.intensity *= 1 - .58 * k; sun.intensity *= 1 - .62 * k; scene.fog.color.lerp(WOODS, shady * .72 * bright); } } const inside = deep ? 1 : Math.max(clamp((level.under.inRamp(pos)?.s ?? 0) / 20, 0, 1), level.halls.inside(pos.x, pos.z, pos.y + .3) ? .8 : level.arena.has(pos.x, pos.z, pos.y + .3) ? .3 : 0); dark += (inside - dark) * (1 - Math.exp(-dt * 5)); if (dark < .004) dark = 0; sky.dome.visible = !deep; scene.background = deep ? PIT : null; if (dark <= 0) { scene.fog.near = lerp(fogNear, 14, shady); scene.fog.far = lerp(fogFar, 105, shady); return; }
  if (deep) { scene.fog.color.copy(PIT); scene.fog.near = 9; scene.fog.far = 66; } else { scene.fog.near = fogNear; scene.fog.far = fogFar; } hemi.color.lerp(LAMPLIT, dark); hemi.groundColor.lerp(LAMPLOW, dark); hemi.intensity = lerp(hemi.intensity, 2.05, dark); sun.intensity = lerp(sun.intensity, .55, dark); sun.color.lerp(LAMPLIT, dark); sky.light.lerp(V(.25, 1, .3), dark).normalize(); }
const LAMPLIT = new THREE.Color(0xfff0dc), LAMPLOW = new THREE.Color(0xc9b6a6);
// the map in the corner while he stands at a board, and the name of the place he walks into
const chart = $('chart'), chartG = $('chartC').getContext('2d'); let atBoard = false, placeNow = '', placeT = 0;
const maps = {}; let big, menuFrames = 0, layerNow = 'land';
// The round map in the corner is a real camera hanging over him. Outside it is high up in the air. Underground it sits just above his head, so everything higher than that is cut away.
// It films a few times a second; in between, that picture is slid and turned so it always moves smoothly with him
const drone = { R: 24, t: 0, at: V(), eye: new THREE.OrthographicCamera(-1, 1, 1, -1, .02, 260), view: new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), scene: new THREE.Scene(), h: 60, film: null, black: new THREE.Color(0) }; drone.eye.layers.enable(2);
drone.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: null }, off: { value: new THREE.Vector2() }, rot: { value: new THREE.Vector2(1, 0) }, k: { value: 1 }, px: { value: 100 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D map; uniform vec2 off, rot; uniform float k, px; varying vec2 v; void main(){ float r=length(v), a=smoothstep(1.,1.-1.5/px,r), ring=smoothstep(1.-5.5/px,1.-4./px,r); vec2 q=vec2(v.x*rot.x-v.y*rot.y, v.x*rot.y+v.y*rot.x)*k+off; vec3 c=texture2D(map,q*.5+.5).rgb; gl_FragColor=vec4(mix(c,vec3(1.,.985,.9),ring),a);\n#include <colorspace_fragment>\n}` });
{ const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), drone.mat); m.frustumCulled = false; drone.disc = m; drone.scene.add(m); }
function filmMap(dt, deep) { if (state !== 'play' || !opts.mini || atBoard) return; const box = miniEl.getBoundingClientRect(), d = drone, inside = deep || layerNow !== 'land', N = touch ? 256 : 448; if (!box.width) return; if (!d.film || d.film.width !== N) { d.film?.dispose(); d.film = new THREE.WebGLRenderTarget(N, N, { samples: touch ? 0 : 4 }); d.mat.uniforms.map.value = d.film.texture; d.t = 0; }
  const want = inside ? 15 : 24, jump = d.inside !== inside; d.R = jump ? want : d.R + (want - d.R) * .1; d.inside = inside; const W2 = d.R * 1.22; d.h = inside ? 2.35 : shady > .97 ? 2.5 : lerp(70, 2.5, shady);
  if ((d.t -= dt) <= 0 || jump) { d.t = level.light ? .2 : .11; d.at.copy(pos); const e = d.eye; Object.assign(e, { left: -W2, right: W2, top: W2, bottom: -W2 }); e.updateProjectionMatrix(); e.position.set(pos.x, pos.y + d.h, pos.z); e.up.set(0, 0, -1); e.lookAt(pos.x, pos.y - 50, pos.z); e.updateMatrixWorld(); d.S = W2;
    const f = [scene.fog.near, scene.fog.far], bg = scene.background, sky2 = sky.dome.visible, auto = renderer.shadowMap.autoUpdate, lamp = hemi.intensity; scene.fog.near = 5000; scene.fog.far = 6000; scene.background = inside ? d.black : PAPER; sky.dome.visible = false; renderer.shadowMap.autoUpdate = false; hemi.intensity *= inside ? 1.9 : 1.15; const lawn = level.hush(), off = []; if (inside && !deep) { for (const o of scene.children) if (o.visible && !o.isLight && o !== root && o !== level.den.always && o !== level.inner.group) { o.visible = false; off.push(o); } const q = level.under.inRamp(pos); if (!level.halls.inside(pos.x, pos.z, pos.y + .3) && !level.arena.has(pos.x, pos.z, pos.y + .3) && (!q || q.s > q.m.S - 13)) { level.den.near(pos); level.den.group.visible = true; } } renderer.setRenderTarget(d.film); renderer.clear(); renderer.render(scene, e); renderer.setRenderTarget(null); d.calls = renderer.info.render.calls; d.tris = renderer.info.render.triangles; if (inside && !deep) { for (const o of off) o.visible = true; level.den.group.visible = false; } lawn(); hemi.intensity = lamp; scene.fog.near = f[0]; scene.fog.far = f[1]; scene.background = bg; sky.dome.visible = sky2; renderer.shadowMap.autoUpdate = auto; }
  const u = d.mat.uniforms, th = cam.yaw - Math.PI; u.rot.value.set(Math.cos(th), Math.sin(th)); u.k.value = d.R / d.S; u.off.value.set((pos.x - d.at.x) / d.S, -(pos.z - d.at.z) / d.S); u.px.value = box.width / 2 * renderer.getPixelRatio(); Object.assign(d.view, { right: innerWidth, top: innerHeight }); d.view.updateProjectionMatrix(); d.disc.position.set(box.left + box.width / 2, innerHeight - box.top - box.height / 2, 0); d.disc.scale.set(box.width / 2, box.height / 2, 1);
  const c = renderer.autoClear; renderer.autoClear = false; renderer.render(d.scene, d.view); renderer.autoClear = c; }
// the whole map. The game waits while it is open
function bigMap(on) { if (!big || on === big.open || (on && state !== 'play')) return; if (on) { state = 'map'; keys.clear(); joy = look = null; stick.x = stick.y = 0; stick.run = false; joyHome(); hush(); big.show({ x: pos.x, z: pos.z, yaw: hero.yaw, layer: layerNow, pic: S.jump || hero.climb ? null : photoSelf() }, tanks); if (document.pointerLockElement) document.exitPointerLock(); } else { big.hide(); state = 'play'; startSound(); lock(); } document.body.classList.toggle('mapping', on); }
$('mini').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); bigMap(true); });
// Photos taken straight down by a real camera, once. The corner map glides over them. There are three separate layers: the land, the caves, and the slopes in between
const lut = Uint8Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v < .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); });
function photo(N, only, { bg = null, light = [1.75, 1.75], S = 500, x = 0, y = 330, z = -62, far = 420, shade = false } = {}) { const rt = new THREE.WebGLRenderTarget(N, N, { samples: level.light ? 0 : 4 }), eye = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 1, far), px = new Uint8Array(N * N * 4); eye.layers.enable(2); eye.position.set(x, y, z); eye.up.set(0, 0, -1); eye.lookAt(x, y - 1, z); eye.updateMatrixWorld();
  const old = { bg: scene.background, auto: renderer.shadowMap.autoUpdate, si: sun.intensity, hi: hemi.intensity, sc: sun.color.clone(), hc: hemi.color.clone(), hg: hemi.groundColor.clone(), sp: sun.position.clone(), fn: scene.fog.near, ff: scene.fog.far, ca: renderer.getClearAlpha(), cc: renderer.getClearColor(new THREE.Color()) }, seen = [], see = (o, on) => { seen.push([o, o.visible]); o.visible = on; };
  only(see); scene.background = null; scene.fog.near = 5000; scene.fog.far = 6000; renderer.shadowMap.autoUpdate = false; sun.intensity = light[0]; sun.color.set('#fffaf0'); hemi.intensity = light[1]; hemi.color.set('#ffffff'); hemi.groundColor.set('#e6dccb'); sun.position.copy(sun.target.position).add(new THREE.Vector3(-26, 40, -14)); const sc = sun.shadow.camera, was = [sc.left, sc.right, sc.top, sc.bottom, sc.near, sc.far, sun.target.position.clone(), sun.shadow.bias, sun.shadow.normalBias]; if (shade) { const e = S * .62; Object.assign(sc, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 900 }); sc.updateProjectionMatrix(); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); sun.position.set(x - 260, 300, z - 150); sun.updateMatrixWorld(); sun.shadow.bias = -.002; sun.shadow.normalBias = S / 900; renderer.shadowMap.needsUpdate = true; }
  renderer.setRenderTarget(rt); renderer.setClearColor(bg ?? 0x000000, bg ? 1 : 0); renderer.clear(); renderer.render(scene, eye); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); renderer.setRenderTarget(null); rt.dispose(); renderer.setClearColor(old.cc, old.ca);
  if (shade) { [sc.left, sc.right, sc.top, sc.bottom, sc.near, sc.far] = was; sun.shadow.bias = was[7]; sun.shadow.normalBias = was[8]; sc.updateProjectionMatrix(); sun.target.position.copy(was[6]); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; } scene.background = old.bg; renderer.shadowMap.autoUpdate = old.auto; sun.intensity = old.si; hemi.intensity = old.hi; sun.color.copy(old.sc); hemi.color.copy(old.hc); hemi.groundColor.copy(old.hg); sun.position.copy(old.sp); scene.fog.near = old.fn; scene.fog.far = old.ff; for (const [o, v] of seen.reverse()) o.visible = v;
  const out = document.createElement('canvas'); out.width = out.height = N; const g = out.getContext('2d'), im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0, a = (N - 1 - y) * N * 4, b = y * N * 4; x < N; x++, a += 4, b += 4) { im.data[b] = lut[px[a]]; im.data[b + 1] = lut[px[a + 1]]; im.data[b + 2] = lut[px[a + 2]]; im.data[b + 3] = px[a + 3]; } g.putImageData(im, 0, 0); return out; }
const loose = see => { for (const f of [...folk.still, ...folk.walkers, ...folk.gems]) see(f.g, false); see(sky.dome, false); see(root, false); for (const t of tanks) see(t.g, false); for (const b of babies) see(b.g, false); for (const o of level.grove.sets) see(o.all, false); }, solo = (see, list) => { for (const o of scene.children) if (!o.isLight && o !== sun.target && !list.includes(o)) see(o, false); };
const BIGN = () => level.light ? 1024 : 2048;
function photoLand(o = {}) { const N = BIGN(), S = o.S || 500, X = o.x ?? 0, Z = o.z ?? -62, out = photo(N, see => { loose(see); level.aerial(S < 130); }, { bg: PAPER, shade: true, ...o }); level.near(camera.position); return out; }
// roofs only have an inside, so from above you look right through them
const photoCaves = (o = {}) => photo(BIGN(), see => { loose(see); solo(see, [level.den.group]); see(level.den.group, true); for (const q of level.den.cells) see(q.m, true); }, { light: [1.6, 3.4], ...o });
// the inside of the mountain and of the outer walls: hallways, rooms and the arena without its roof
const photoInside = (o = {}) => photo(BIGN(), see => { loose(see); solo(see, [level.inner.group]); see(level.inner.group, true); for (const q of level.inner.list) see(q.m, true); see(level.hall.group, true); for (const m of level.hall.lid) see(m, false); }, { light: [4.2, 5.2], ...o }), photoOf = { land: photoLand, inside: photoInside, caves: photoCaves };
// and him, from above, with and without his armor
function photoSelf() { const yaw = hero.yaw, c = photo(128, see => { solo(see, [root]); }, { S: 3.4, x: pos.x, y: pos.y + 6, z: pos.z, far: 14, light: [1.6, 2] }); return { c, yaw }; }
const PAPER = new THREE.Color('#7a563c'); const miniEl = $('mini');
// the floor under the camera. Next to a slope that is the tunnel, never the land above it
function groundAt(c, slope) { if (level.halls.inside(pos.x, pos.z, pos.y + .3)) return level.halls.near(c.x, c.z, pos.y + .3)?.y ?? pos.y; if (slope) { const m = slope.m, s = (c.x - m.x) * m.dx + (c.z - m.z) * m.dz; if (s >= m.S) return level.under.floor(c.x, c.z); if (s > -.5) return m.y0 - m.k * Math.max(0, s - 1.5); } return land(c.x, c.z, pos.y); }
function guide(dt) { const p = me.position, down = p.y < -10; if (!big && (state === 'play' || ++menuFrames > 3)) { maps.land = photoLand(); maps.caves = photoCaves(); maps.inside = photoInside(); level.near(camera.position); big = makeBigMap($('full'), level, maps, { close: () => bigMap(false), photo: (l, x, z, S) => { const c = photoOf[l]({ x, z, S }); if (l === 'inside') level.near(camera.position); return c; } }); } layerNow = down || level.under.inShaft(p) || (level.under.inRamp(p)?.s ?? 0) > 1.5 || 0 ? 'caves' : level.halls.inside(p.x, p.z, p.y) || level.arena.has(p.x, p.z, p.y) ? 'inside' : 'land'; const b = state !== 'play' ? null : down ? level.den.boards.find(b => Math.hypot(b.x - p.x, b.z - p.z) < 4.6) : level.inner.boards.find(b => Math.abs(b.y - p.y) < 2.5 && Math.hypot(b.x - p.x, b.z - p.z) < 3.6); if (!!b !== atBoard) { atBoard = !!b; chart.classList.toggle('on', atBoard); miniEl.classList.toggle('off', atBoard); if (atBoard) sfx.ready(); } if (atBoard) down ? drawMap(chartG, chart.firstElementChild.width, level.under, { x: p.x, z: p.z, yaw: hero.yaw }) : drawHood(chartG, chart.firstElementChild.width, level.halls, b.view, { x: p.x, z: p.z, yaw: hero.yaw });
  const w = down ? level.under.where(p)?.name || '' : level.halls.where(p) || (level.arena.has(p.x, p.z, p.y) ? level.arena.name : ''); if (w && w !== placeNow) { placeNow = w; $('place').textContent = w; placeT = 2.6; $('place').classList.add('on'); } if (!down && !w) placeNow = ''; if (placeT > 0 && (placeT -= dt) <= 0) $('place').classList.remove('on'); }
let shadeN = 0, wasDeep = false; const nearAt = V(1e5, 0, 0); // shadows are worked out every other frame
function shoot(dt, time) {
  const w = innerWidth, h = innerHeight, tall = w < h * .95; if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; }
  if (state === 'menu' && !began) { menuYaw = .55 + Math.sin(time * .5) * .5; camera.fov = 32; camPos.set(pos.x - (tall ? 1.2 : 1.7), pos.y + 1.15, pos.z + (tall ? 11 : 8.2)); camera.position.copy(camPos); camera.lookAt(pos.x, pos.y + (tall ? 1.3 : 1.55), pos.z); const ox = tall ? 0 : -.245, oy = tall ? .035 : 0; camera.setViewOffset(w, h, w * ox, h * oy, w, h); }
  else { camera.clearViewOffset(); cam.zoom = lerp(cam.zoom || 0, hero.run && hero.speed > 7 ? 1 : 0, 1 - Math.exp(-dt * 6)); camera.fov = (tall ? 64 : 52) + cam.zoom * 8; const k = 1 - Math.exp(-dt * 14); camAt.lerp(T.set(pos.x, pos.y + 1.45, pos.z), k); let d = 1, shaft = level.under.inShaft(pos); cam.shaft = lerp(cam.shaft || 0, shaft ? 1 : 0, 1 - Math.exp(-dt * 7)); const slope = level.under.inRamp(pos); cam.slope = lerp(cam.slope || 0, slope && slope.s > 1 ? 1 : 0, 1 - Math.exp(-dt * 4)); if (slope) { const m = slope.m, tilt = Math.atan(m.k * (Math.sin(cam.yaw) * m.dx + Math.cos(cam.yaw) * m.dz)); cam.tilt = lerp(cam.tilt ?? tilt, tilt, 1 - Math.exp(-dt * 9)); } // on a slope the camera leans with the floor and the roof
    const low = lerp(lerp(Math.max(cam.pitch, -.12), clamp(cam.pitch, (cam.tilt || 0) + .02, (cam.tilt || 0) + .3), cam.slope), 1.22, cam.shaft), far = lerp(cam.dist, Math.min(cam.dist, 4.6), cam.shaft); let pit = low; const put = () => { const cp = Math.cos(pit); camPos.set(camAt.x - Math.sin(cam.yaw) * cp * d, camAt.y + Math.sin(pit) * d, camAt.z - Math.cos(cam.yaw) * cp * d); }, probe = () => { d = 1; put(); while (d < far) { d += .3; put(); const g = shaft || slope || pos.y < -12 ? -99 : land(camPos.x, camPos.z, pos.y); if (dev.fly) continue; if (level.wall(camPos) || (g > pos.y + 1.2 && g + .5 > camPos.y)) { d -= .45; break; } } };
    // wall right behind him: swing the camera up over his head instead of burying it in the wall
    const home = level.village.indoors(pos); level.village.uIn.value = home ? 1 : 0; const roof = home || !level.arena.has(pos.x, pos.z, pos.y + .3) && land(pos.x, pos.z, 1e6) > pos.y + 3 && land(pos.x, pos.z, 1e6) > land(pos.x, pos.z, pos.y) + 3; let lift = 0; probe(); while (!roof && d < 2.6 && pit < 1.3) { lift += .15; pit = Math.min(1.3, low + lift); probe(); } if (lift) lift += .15; cam.lift = lerp(cam.lift || 0, lift, 1 - Math.exp(-dt * (lift > cam.lift ? 16 : 5))); pit = Math.min(Math.max(1.4, low), low + cam.lift); probe(); d = clamp(d, roof ? 1.7 : 2.4, far); put(); while (d > 2.6 && level.leafy(camPos)) { d -= .4; put(); } cam.d = lerp(cam.d ?? d, d, 1 - Math.exp(-dt * (d < cam.d ? 25 : 5))); d = cam.d; put(); if (!shaft) camPos.y = Math.max(camPos.y, groundAt(camPos, slope) + .5); if (pos.y < -12 && !shaft) camPos.y = Math.min(camPos.y, Math.max(pos.y + .8, level.under.ceil(camPos.x, camPos.z) - .4)); { const hall = level.halls.inside(pos.x, pos.z, pos.y + .3); if (hall) { level.halls.eye(camAt, pos.y, -Math.sin(cam.yaw), -Math.cos(cam.yaw), Math.tan(clamp(cam.pitch, -.12, 1.1)), cam.dist * Math.cos(clamp(cam.pitch, 0, 1.1)), X); X.sub(camAt); if (!(cam.hk > .02)) (cam.off ??= V()).copy(camPos).sub(camAt); cam.off.lerp(X, 1 - Math.exp(-dt * 14)); } cam.hk = lerp(cam.hk || 0, hall ? 1 : 0, 1 - Math.exp(-dt * 11)); if (cam.hk > .02) { camPos.lerp(X.copy(camAt).add(cam.off), cam.hk); const q = hall && level.halls.near(camPos.x, camPos.z, camPos.y - .8); if (q && q.d < 0) camPos.y = clamp(camPos.y, q.y + .3, q.y + (q.s.door ? 2.6 : 3.7) - .3); } }
    // last word: walk from his head to where the camera wants to be and stop before the first bit of rock, so it never looks out from inside a wall
    { let f = 1; if (!dev.fly && !shaft && !slope && pos.y > -9 && !(cam.hk > .5) && !level.arena.has(pos.x, pos.z, pos.y + .3)) { T.copy(camPos).sub(camAt); const L = T.length(), n = Math.max(4, Math.ceil(L / .16)); X.copy(camAt); let start = 0; while (start < 4 && level.tight(X, .30 - start * .08)) start++; const gap = .30 - start * .08; for (let i = 1; i <= n; i++) { X.copy(camAt).addScaledVector(T, i / n); if (gap > 0 && level.tight(X, gap)) { f = Math.max(.12, (i - 1.2) / n); break; } } } cam.free = f < (cam.free ?? 1) ? f : lerp(cam.free ?? 1, f, 1 - Math.exp(-dt * 4)); if (cam.free < .995) camPos.sub(camAt).multiplyScalar(cam.free).add(camAt); root.visible = eyes.k > 0 || camPos.distanceTo(camAt) > .95 || cam.hk > .5; }
    shake = Math.max(0, shake - dt * 1.1); camera.position.copy(camPos).add(T.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(shake * .35)); camera.lookAt(camAt); if (cam.pitch < -.12 && cam.shaft < .3) camera.rotateX(-.12 - cam.pitch); // looking up: the camera stays near the ground and tips back
    if (began) eyesOpen(dt);
    if (glide.t < 1) { glide.t = Math.min(1, glide.t + dt / 1.1); const e = ease(glide.t); tq.copy(camera.quaternion); camera.position.lerpVectors(glide.p, T.copy(camera.position), e); camera.quaternion.slerpQuaternions(glide.q, tq, e); camera.fov = lerp(32, camera.fov, e); } }
  { const A = level.arena, c = camera.position; A.has(c.x, c.z, c.y) && A.has(pos.x, pos.z, pos.y) ? camera.layers.disable(2) : camera.layers.enable(2); }
  camera.updateProjectionMatrix(); const deep = pos.y < -9 && land(pos.x, pos.z, 1e6) > pos.y + 2.6; sfx.water(deep ? 0 : Math.max(.55 * clamp(1 - level.water.dist(pos.x, pos.z) / 13, 0, 1), ...level.wet.falls.map(f => clamp(1 - Math.hypot(f.x - pos.x, f.y - pos.y, f.z - pos.z) / 24, 0, 1) * Math.min(1, .5 + f.h * .06)))); level.wet.tick(dt, .34 + .66 * (1 - sky.u.night.value) - .1 * sky.u.dusk.value); level.setDeep(deep); if (shadeN % 3 === 0 || deep !== wasDeep || camera.position.distanceToSquared(nearAt) > 9) { nearAt.copy(camera.position); if (deep) level.den.near(camera.position); else level.near(camera.position); } level.den.nearOut(camera.position, deep ? 60 : level.light ? 260 : 420);
  { const far = deep ? 66 : level.light ? 170 : 320, see = (x, y, z) => (y < -11) === deep && Math.hypot(x - camera.position.x, z - camera.position.z) < far; for (const t of tanks) if (!t.dead) t.g.visible = see(t.g.position.x, t.g.position.y, t.g.position.z); for (const p of level.pads) p.m.visible = see(p.x, p.y, p.z); for (const p of level.jumps) p.m.visible = see(p.x, p.y, p.z) && Math.abs(p.y - camera.position.y) < 90; } level.night(sky.u.night.value * .9 + sky.u.dusk.value * .25); level.eye.value.copy(camera.position); level.wind.value = gooT.value = time; level.birds.u.t.value = time; level.birds.u.lum.value = .4 + .6 * (1 - sky.u.night.value); level.heroAt.value.copy(pos); sky.tick(dt, camera.position); gloom(dt, deep); sun.position.copy(pos).addScaledVector(sky.light, 38); sun.target.position.copy(pos); renderer.shadowMap.autoUpdate = false; if (++shadeN % (level.light ? 3 : 2) === 0 || deep !== wasDeep) renderer.shadowMap.needsUpdate = true; wasDeep = deep; const open = 1 - Math.min(1, dark * 1.4); air(time, camera.position, pos, sky.u.night.value, sky.day, deep ? 0 : open, level.light); renderer.render(scene, camera); if (!level.light) post(camera, { sunD: sky.u.sunD.value, day: sky.day * open, night: sky.u.night.value * open, rays: deep ? 0 : open * clamp(sky.u.sunD.value.y * 12 + .6, 0, 1) * (.42 + .5 * sky.u.dusk.value), tint: sun.color }); filmMap(dt, deep);
}
let then = 0, acc = 0, pace = 1 / 60, sharp = 1, wasSharp = 1, wait = 4; const paused = () => state === 'menu' && began;
function loop(now) {
  requestAnimationFrame(loop); let dt = Math.min(.1, (now - then) / 1000 || 0); then = now;
  // struggling? draw a little less sharp until it runs smoothly again, and sharpen up if there is time to spare
  if (dt > 0 && dt < .1 && state === 'play') { pace = pace * .97 + dt * .03; if ((wait -= dt) < 0) { const full = Math.min(touch ? 1.4 : 1.6, devicePixelRatio || 1); if (pace > .0225 && sharp > .55) { sharp = Math.max(.55, sharp - .15); wait = 2.5; } else if (pace < .0145 && sharp < 1) { sharp = Math.min(1, sharp + .1); wait = 12; } if (sharp !== wasSharp) { wasSharp = sharp; renderer.setPixelRatio(full * sharp); } } }
  const time = now / 1000; if (state === 'map') { big.tick(dt); return; } if (paused()) { shoot(0, time); return; }
  if (freeze > 0) { freeze -= dt; dt = 0; } acc += dt; while (acc >= DT) { prev.copy(me.position); tick(); acc -= DT; }
  pose(dt, acc / DT); others(dt, time); level.village.bounce(dt); fishers.tick(dt, time, pos, pos.y < -11); for (const f of [...folk.walkers, ...folk.still]) if (f.g.visible) f.g.visible = f.g.position.distanceToSquared(camera.position) > 1.1; else if (f.on) f.g.visible = true; if (folk.tick(dt, V(pos.x, pos.y - RAD, pos.z)) && hp.v < 100 && !hp.out) hp.v = Math.min(100, hp.v + dt * 22); // a bite to eat at a counter
  { const s = level.summit, d = Math.hypot(pos.x - s.x, pos.z - s.z), k = clamp((21 - d) / 8, 0, 1) * clamp((pos.y - s.y + 5) / 4, 0, 1) * clamp((s.y + 26 - pos.y) / 8, 0, 1), u = s.k; u.value += (k - u.value) * (1 - Math.exp(-dt * 3)); if (u.value < .004) u.value = 0; for (const m of s.parts) m.visible = u.value > 0; } shoot(dt, time);
}
spawnTanks(); hud(); setUp(); requestAnimationFrame(loop); document.body.classList.add('ready'); $('play').disabled = false; $('play').textContent = 'Play';
window.blobBash = { fishers, eyes, jar, recall, popOne, switchView, jarDown, jarUp, folk, hurt, dev, opts, flyToggle, tut, crateChips, hp, camera, bubbles, blob, root, drone, bigMap, big: () => big,  THREE, frustumOf: c => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), onCrateBreak, restart, sky, hero, me, S, helmet, chest, cam, tanks: () => tanks, babies: () => babies, stats, state: () => state, swing, toggleArmor, crates: level.crates, trail, info: renderer.info.render, renderer, world, land, steps, vines, PEAK, START, stepReach, W, vines, letters: () => letters, freed, stam, level };
