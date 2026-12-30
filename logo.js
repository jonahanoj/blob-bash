// BLOB BASH logo as real 3D models: each letter is an extruded glass tank, and a blob squeezes into it.
import { gooOut } from './textures.js';
import * as THREE from 'three';
import { nets } from './models.js';
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// p: outside corners, h: holes, e: where the eyes go
const G = {
  B: { p: [[-.86, -1.25], [.5, -1.25], [.8, -.95], [.8, -.24], [.6, -.02], [.7, .14], [.7, .95], [.4, 1.25], [-.86, 1.25]], h: [rect(-.28, -.68, .22, -.27), rect(-.28, .25, .14, .64)], e: [-.4, .8, .02, .86] },
  L: { p: [[-.8, -1.25], [.8, -1.25], [.8, -.62], [-.18, -.62], [-.18, 1.25], [-.8, 1.25]], h: [], e: [-.2, -.98, .22, -.92] },
  O: { p: [[-.58, -1.25], [.58, -1.25], [.88, -.95], [.88, .95], [.58, 1.25], [-.58, 1.25], [-.88, .95], [-.88, -.95]], h: [rect(-.27, -.64, .27, .6)], e: [-.21, .8, .21, .86] },
  A: { p: [[-.88, -1.25], [-.27, -1.25], [-.27, -.5], [.27, -.5], [.27, -1.25], [.88, -1.25], [.88, .95], [.58, 1.25], [-.58, 1.25], [-.88, .95]], h: [rect(-.27, .06, .27, .6)], e: [-.21, .8, .21, .86] },
  S: { p: [[-.86, -1.25], [.6, -1.25], [.86, -.99], [.86, .04], [.6, .3], [-.25, .3], [-.25, .64], [.86, .64], [.86, 1.25], [-.6, 1.25], [-.86, .99], [-.86, -.04], [-.6, -.3], [.25, -.3], [.25, -.64], [-.86, -.64]], h: [], e: [-.21, .8, .21, .86] },
  H: { p: [[-.88, -1.25], [-.27, -1.25], [-.27, -.3], [.27, -.3], [.27, -1.25], [.88, -1.25], [.88, 1.25], [.27, 1.25], [.27, .3], [-.27, .3], [-.27, 1.25], [-.88, 1.25]], h: [], e: [-.21, -.03, .21, .03] },
};
const DEEP = .8;
function inside(g) { // signed distance to the letter outline
  const rings = [g.p, ...g.h];
  return (x, y) => { let d = 1e9, s = 1; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const ex = r[j][0] - r[i][0], ey = r[j][1] - r[i][1], wx = x - r[i][0], wy = y - r[i][1], t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); if (r[i][1] > y !== r[j][1] > y && x < ex * (y - r[i][1]) / ey + r[i][0]) s = -s; } return s * Math.sqrt(d); };
}
function build(c) {
  const g = G[c], sh = new THREE.Shape(g.p.map(q => new THREE.Vector2(...q))); sh.holes = g.h.map(r => new THREE.Path(r.map(q => new THREE.Vector2(...q))));
  const glass = new THREE.ExtrudeGeometry(sh, { depth: DEEP, bevelEnabled: true, bevelSize: .045, bevelThickness: .045, bevelSegments: 2 }); glass.translate(0, 0, -DEEP / 2);
  const d2 = inside(g), r = .1, cut = r + .05;
  const goo = nets((x, y, z) => { const a = Math.max(d2(x, y), y - 1.06) + cut, b = Math.abs(z) - DEEP / 2 + cut; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; }, .058, [-1.02, -1.4, -.52], [36, 48, 19]);
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(goo.p, 3)); m.setIndex(goo.ix); m.computeVertexNormals();
  return { glass, goo: m, e: g.e };
}
// What makes the slime splash: its surface is a weight on a spring, thrown about when the letter is tipped or pushed. Hard throws whip up waves and flick drops off the top
const POSTS = { L: [[-.7, -.3]], H: [[-.76, -.4], [.4, .76]], B: [[-.7, .45]] }, dropG = new THREE.SphereGeometry(1, 12, 9), FULL = .93;
function makeSlosh(u, g, c, dropM) {
  Object.assign(u, { up: { value: new THREE.Vector3(0, 1, 0) }, lv: { value: FULL }, chop: { value: 0 } }); const s = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), a = new THREE.Vector3(), posts = POSTS[c] || [[-.62, .62]];
  const drops = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(dropG, dropM); m.visible = false; g.add(m); return { m, v: new THREE.Vector3(), b: posts[0] }; }); let wait = 0;
  return { height: x => (u.lv.value - x * u.up.value.x) / Math.max(.4, u.up.value.y),
    // up: which way is up for the letter, push: how hard it is being shoved, both in its own directions
    step(dt, up, push) { dt = Math.min(dt, .033); a.copy(up).sub(s).multiplyScalar(95).addScaledVector(push, -1).addScaledVector(v, -2.6); v.addScaledVector(a, dt); s.addScaledVector(v, dt); const n = u.up.value.copy(s).normalize(), sp = v.length();
      u.lv.value = FULL / 1.25 * (Math.abs(n.x) * .86 + Math.abs(n.y) * 1.25 + Math.abs(n.z) * .4); u.chop.value += (Math.min(.13, sp * .032) - u.chop.value) * Math.min(1, dt * 5); wait -= dt;
      if (sp > 2.1 && wait <= 0 && n.y > .8) { const d = drops.find(d => !d.m.visible); wait = .05 + Math.random() * .1; if (d) { d.b = posts[Math.floor(Math.random() * posts.length)]; const x = d.b[0] + Math.random() * (d.b[1] - d.b[0]); d.m.visible = true; d.m.scale.setScalar(.035 + Math.random() * .04); d.m.position.set(x, this.height(x), (Math.random() - .5) * .4); d.v.set(v.x * -.35 + (Math.random() - .5), 1 + Math.random() * 1.1, 0); } }
      for (const d of drops) if (d.m.visible) { const p = d.m.position; d.v.y -= 8 * dt; p.addScaledVector(d.v, dt); if (p.x < d.b[0] || p.x > d.b[1]) { p.x = Math.min(d.b[1], Math.max(d.b[0], p.x)); d.v.x *= -.5; } if (p.y > 1.14) { p.y = 1.14; d.v.y *= -.3; } if (p.y < this.height(p.x) - .05) { d.m.visible = false; u.chop.value = Math.min(.14, u.chop.value + .012); } } } };
}
const dropMat = () => new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; void main(){ n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 n; void main(){ float f=dot(normalize(n),normalize(vec3(-.45,.65,.6))); vec3 c=mix(vec3(.50,.84,.10),vec3(.72,.96,.40),step(.25,f)); c=mix(c,vec3(.93,1.,.84),step(.86,f)); ${gooOut} }` });
const gooMat = u => new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
  vertexShader: `uniform float t,m,id; varying vec3 vN,vL; varying vec2 vP;
  void main(){ vec3 p=position; vP=p.xy; vL=p; p.xy+=.016*vec2(sin(p.y*6.+t*2.+id),sin(p.x*6.-t*1.7+id)); p.z*=1.+.03*sin(t*1.9+p.y*3.);
    vec3 b=normalize(position+vec3(0.,0.,.001))*vec3(.8,.95,.6); p=mix(b,p,m); vN=normalize(normalMatrix*mix(normalize(b),normal,clamp(m,0.,1.))); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `uniform float t,m,id,lv,chop; uniform vec3 up; varying vec3 vN,vL; varying vec2 vP; void main(){
    // the liquid stops at a surface that tips and makes waves. Through the gap you see its top
    float w=chop*(sin(vL.x*5.5+t*8.+id)*.6+sin(vL.x*9.-t*11.+vL.z*4.)*.4)+.014*sin(vL.x*4.5+t*2.8+id)+.010*sin(vL.z*6.-t*3.4), h=lv+w+(1.-m)*3.-dot(vL,up); if(h<0.) discard;
    float f=.66*dot(normalize(vN),normalize(vec3(-.45,.65,.6)))+.17*vP.y, e=.012;
    vec3 c=mix(vec3(.36,.68,.03),vec3(.58,.92,.14),smoothstep(.10-e,.10+e,f)); c=mix(c,vec3(.70,.96,.38),smoothstep(.36-e,.36+e,f)); c=mix(c,vec3(.88,1.,.72),smoothstep(.60-e,.60+e,f)); c=mix(c,vec3(.90,1.,.74),(1.-smoothstep(.030,.045,h))*.85); if(!gl_FrontFacing) c=mix(vec3(.66,.94,.30),vec3(.80,.985,.52),smoothstep(-.02,.05,w+.25*vL.z)); ${gooOut} }` });
const glassMat = side => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { a: { value: 0 } },
  vertexShader: `varying vec3 n,v; varying vec2 p; void main(){ p=position.xy; vec4 q=modelViewMatrix*vec4(position,1.); v=-q.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*q; }`,
  fragmentShader: `uniform float a; varying vec3 n,v; varying vec2 p; void main(){ vec3 N=normalize(n); float k=1.-abs(dot(N,normalize(v))), s=p.x+p.y*.55; bool st=N.z>.9&&(abs(s+.25)<.07||abs(s+.09)<.022);
    float o=.10+.75*smoothstep(.04,.75,k); vec3 c=mix(vec3(.80,.95,1.),vec3(1.),smoothstep(.1,.5,N.y)); gl_FragColor=st?vec4(1.,1.,1.,.55*a):vec4(c,o*a); }` });
const cache = {};
// one letter as a solid object for the game world (used by the secret code)
export function makeLetter(c, id) {
  const b = cache[c] ??= build(c), g = new THREE.Group(), u = { t: { value: 0 }, m: { value: 1 }, id: { value: id } }, sl = makeSlosh(u, g, c, dropMat()), goo = new THREE.Mesh(b.goo, gooMat(u)); goo.castShadow = true; g.add(goo);
  for (const i of [0, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.115, 14, 10), new THREE.MeshBasicMaterial({ color: 0x2b2a29 })); e.position.set(b.e[i * 2], b.e[i * 2 + 1], .345); e.scale.z = .35; g.add(e); }
  [THREE.BackSide, THREE.FrontSide].forEach((s, k) => { const m = new THREE.Mesh(b.glass, glassMat(s)); m.material.uniforms.a.value = 1; m.renderOrder = k ? 4 : 2; g.add(m); });
  const last = new THREE.Vector3(), vel = new THREE.Vector3(), now = new THREE.Vector3(), up = new THREE.Vector3(), push = new THREE.Vector3(), Q = new THREE.Quaternion(); let first = true; g.wobble = t => { const dt = Math.max(.001, Math.min(.05, t - u.t.value)); u.t.value = t; Q.copy(g.quaternion).invert(); if (first) { last.copy(g.position); first = false; } now.copy(g.position).sub(last).divideScalar(dt); last.copy(g.position); push.copy(now).sub(vel).divideScalar(dt).clampLength(0, 60).multiplyScalar(.9).applyQuaternion(Q); vel.copy(now); sl.step(dt, up.set(0, 1, 0).applyQuaternion(Q), push); }; return g;
}
export function startLogo(canvas) {
  let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return () => {}; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1.52, 1, 60), all = new THREE.Group(), made = {}, L = []; scene.add(all);
  const eyeG = new THREE.SphereGeometry(.115, 18, 14), eyeM = new THREE.MeshBasicMaterial({ color: 0x2b2a29 });
  const dropM = dropMat(), upL = new THREE.Vector3(), push = new THREE.Vector3(), Q = new THREE.Quaternion(), wasV = [0, 0], tap = { x: 9, y: 9, vx: 0 }; let before = 0;
  ['BLOB', 'BASH'].forEach((w, r) => [...w].forEach((c, i) => {
    const b = cache[c] ??= build(c), g = new THREE.Group(), u = { t: { value: 0 }, m: { value: 0 }, id: { value: r * 4 + i } }, sl = makeSlosh(u, g, c, dropM), goo = new THREE.Mesh(b.goo, gooMat(u)); goo.frustumCulled = false; g.add(goo);
    const eyes = [0, 1].map(k => { const e = new THREE.Mesh(eyeG, eyeM); e.home = [b.e[k * 2], b.e[k * 2 + 1]]; g.add(e); return e; });
    const glass = [THREE.BackSide, THREE.FrontSide].map((s, k) => { const m = new THREE.Mesh(b.glass, glassMat(s)); m.renderOrder = k ? 3 : -1; g.add(m); return m; });
    g.position.set((i - 1.5) * 2.02, r ? -1.42 : 1.42, 0); all.add(g); L.push({ g, u, eyes, glass, sl, sway: 0, sv: 0 });
  }));
  const look = [0, 0], soft = [0, 0], still = matchMedia('(prefers-reduced-motion:reduce)').matches; let t0 = null, on = true;
  addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(), nx = ((e.clientX - r.left) / r.width * 2 - 1) * 4.6, ny = -((e.clientY - r.top) / r.height * 2 - 1) * 3.05; if (tap.x < 8) for (const l of L) if (Math.hypot(nx - l.g.position.x, (ny - l.g.position.y) * .8) < 1.25) l.sv += Math.max(-1.1, Math.min(1.1, (nx - tap.x) * 1.5)); tap.x = nx; tap.y = ny; look[0] = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 450)); look[1] = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 450)); });
  const back = x => { x = Math.min(1, Math.max(0, x)); return 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; };
  const frame = now => {
    requestAnimationFrame(frame); const w = canvas.clientWidth, h = canvas.clientHeight; if (!on || !w) return; t0 ??= now; const t = still ? 9 : (now - t0) / 1000, d = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.floor(w * d) || canvas.height !== Math.floor(h * d)) { R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const dt = Math.max(.001, Math.min(.033, t - before)); before = t; const s0 = [...soft]; for (const a of [0, 1]) soft[a] += (look[a] - soft[a]) * .08; const V = soft.map((q, a) => (q - s0[a]) / dt), ac = V.map((q, a) => (q - wasV[a]) / dt); wasV[0] = V[0]; wasV[1] = V[1]; all.rotation.set(.13 + soft[1] * .16, -.2 + soft[0] * .42 + (still ? 0 : Math.sin(t * .7) * .07), 0); push.set(Math.max(-70, Math.min(70, ac[0] * 2.4 + V[0] * 5)), 0, Math.max(-20, Math.min(20, ac[1]))); cam.position.z = 14.6;
    L.forEach((l, k) => { const tt = t - .4 - k * .12, m = back(tt / .75), a = Math.min(1, Math.max(0, (tt - .15) * 4)); l.u.t.value = t; l.u.m.value = m; l.glass.forEach(q => { q.material.uniforms.a.value = a; q.visible = a > 0; }); l.sv += (-120 * l.sway - 5 * l.sv) * dt; l.sway += l.sv * dt; l.g.rotation.z = still ? 0 : Math.sin(t * 1.3 + k) * .03 - l.sway; if (!still) l.sl.step(dt, upL.set(0, 1, 0).applyQuaternion(Q.setFromEuler(l.g.rotation).invert()), push);
      const shut = (t * .21 + k * .37) % 1 > .965 ? .12 : 1; l.eyes.forEach((e, i) => { const h = e.home, s = Math.min(1, Math.max(0, m)), x0 = i ? .24 : -.24; const top = Math.max(h[1] - .17, Math.min(h[1], l.sl.height(h[0]) - .13)); e.position.set(x0 + (h[0] - x0) * s + soft[0] * .05 + .02 * Math.sin(t * 1.3 + k), .2 + (top - .2) * s - soft[1] * .03, .57 + (.345 - .57) * s); e.scale.set(1, shut, .35); }); });
    R.render(scene, cam);
  };
  requestAnimationFrame(frame); return v => { on = v; };
}
