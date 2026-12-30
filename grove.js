// Dark groves: trees so close together that only thin beams of light get through, with dust floating in them
import * as THREE from 'three';
export const GROVE_R = 16;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const shadeAt = (groves, x, z) => { let k = 0; for (const g of groves) k = Math.max(k, sm(g.r + 1.5, g.r - 6, Math.hypot(x - g.x, z - g.z))); return k; };
// how strongly a spot on the ground is lit by one of the gaps in the leaves
export const spotAt = (groves, x, z) => { let k = 0; for (const g of groves) if (Math.hypot(x - g.x, z - g.z) < g.r + 3) for (const b of g.beams) k = Math.max(k, sm(b.w * 1.25, b.w * .5, Math.hypot(x - b.x, z - b.z))); return k; };
const NS = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }`;
const H = 12.5;

export function buildGroves(scene, groves, land) {
  const u = { t: { value: 0 }, dir: { value: new THREE.Vector3(.3, 1, .2) }, on: { value: 0 }, near: { value: 0 }, col: { value: new THREE.Color('#fff1c4') } };
  const glow = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, vertexShader: 'uniform float t; uniform vec3 dir;\n' + vertexShader, fragmentShader: 'uniform float t,on,near; uniform vec3 col;\n' + NS + fragmentShader + '\n' });
  // a beam always turns its flat side to the camera
  const beamMat = glow(`attribute vec3 base; attribute vec4 q; varying vec2 v; varying float s, far; void main(){ vec3 p=base+dir*q.y*${H.toFixed(1)}; vec3 e=cameraPosition-p; vec3 a=normalize(cross(dir,e)); p+=a*q.x*q.z*mix(1.,.62,q.y); v=q.xy; s=q.w; far=smoothstep(2.,7.,length(e)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `varying vec2 v; varying float s, far; void main(){ float e=1.-abs(v.x), a=smoothstep(0.,.55,e); float r=.55+.45*ns(vec2(v.x*3.2+s*9.,t*.10+s*5.)), f=.7+.3*ns(vec2(v.x*8.+s*3.,t*.22)); a*=r*f*smoothstep(1.,.62,v.y)*smoothstep(-.02,.10,v.y); a*=.82+.18*sin(t*.5+s*20.); gl_FragColor=vec4(col*a*far*on*mix(.20,.46,near),1.); }`);
  const poolMat = glow(`attribute vec4 q; varying vec2 v; varying float s; void main(){ v=q.xy; s=q.w; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    `varying vec2 v; varying float s; void main(){ float r=length(v), n=ns(v*2.6+s*17.+t*.06); float a=smoothstep(1.,.55,r+(n-.5)*.5); gl_FragColor=vec4(col*a*on*.30,1.); }`);
  const dustMat = glow(`attribute vec3 base; attribute vec4 q; varying float a; void main(){ float k=fract(q.x+t*(.008+.012*q.w)), g=q.y*6.283+t*(.10+.18*q.w)*(q.z>.5?1.:-1.); vec3 p=base+dir*k*8.; p+=vec3(cos(g),.35*sin(g*1.7+q.w*9.),sin(g))*q.z*mix(1.,.7,k); p.x+=.16*sin(t*.7+q.y*40.); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; a=smoothstep(0.,.12,k)*smoothstep(1.,.7,k)*(.45+.55*sin(t*(1.+q.w*1.6)+q.y*50.))*smoothstep(38.,16.,-m.z)*smoothstep(.8,2.5,-m.z); gl_PointSize=clamp((26.+34.*q.w)/-m.z,1.6,9.); }`,
    `varying float a; void main(){ float r=length(gl_PointCoord-.5); if(r>.5||a<=0.) discard; gl_FragColor=vec4(col*a*on*smoothstep(.5,.18,r)*.95,1.); }`);
  const attr = (g, n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)), sets = [];
  for (const g of groves) { const P = [], Q = [], I = [], pp = [], pq = [], pi = [], dp = [], dq = [];
    for (const b of g.beams) { const y = land(b.x, b.z), s = Math.random();
      if (b.tall) { const o = P.length / 3; for (const h of [0, .12, .5, 1]) for (const e of [-1, 0, 1]) { P.push(b.x, y, b.z); Q.push(e, h, b.w * 1.15, s); } for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const a = o + j * 3 + i; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } for (let i = 0; i < 34; i++) { dp.push(b.x, y, b.z); dq.push(Math.random(), Math.random(), Math.sqrt(Math.random()) * b.w * .9, Math.random()); } }
      const o = pp.length / 3, R = b.w * 1.35, N = 12; pp.push(b.x, y + .09, b.z); pq.push(0, 0, 0, s); for (const r of [.5, 1]) for (let i = 0; i < N; i++) { const a = i / N * 6.2832, x = b.x + Math.cos(a) * R * r, z = b.z + Math.sin(a) * R * r; pp.push(x, land(x, z) + .09, z); pq.push(Math.cos(a) * r, Math.sin(a) * r, 0, s); }
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; pi.push(o, o + 1 + j, o + 1 + i, o + 1 + i, o + 1 + j, o + 1 + N + i, o + 1 + j, o + 1 + N + j, o + 1 + N + i); } }
    const mk = (p, q, i, mat, base) => { const G = new THREE.BufferGeometry(); attr(G, 'position', p, 3); if (base) attr(G, 'base', p, 3); attr(G, 'q', q, 4); if (i) G.setIndex(i); const m = i ? new THREE.Mesh(G, mat) : new THREE.Points(G, mat); m.frustumCulled = false; m.renderOrder = 6; return m; };
    const all = new THREE.Group(); all.add(mk(pp, pq, pi, poolMat), mk(P, Q, I, beamMat, true), mk(dp, dq, null, dustMat, true)); scene.add(all); sets.push({ g, all }); }
  return { u, sets,
    tick(dt, eye, light, sun, bright, inside, deep) { u.t.value += dt; const f = Math.hypot(light.x, light.z), k = Math.min(1, .62 * light.y / Math.max(.001, f)); u.dir.value.set(light.x * k / light.y, 1, light.z * k / light.y).normalize(); u.on.value = bright; u.near.value = inside; u.col.value.set('#fff0bf').lerp(sun, .45); for (const { g, all } of sets) all.visible = !deep && bright > .02 && Math.hypot(eye.x - g.x, eye.z - g.z) < 85; } };
}
