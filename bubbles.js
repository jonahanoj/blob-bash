// Real bubbles inside the hero: little 3D balls that drift round in his goo, bump into his skin from the inside, lag and lurch when he moves, and go wild when he lands.
// The goo leaves a mark on the screen wherever it is visible (stencil), and the bubbles are drawn only there. So they show through the goo but never through armor, eyes or belt
import * as THREE from 'three';
import { inBlob } from './models.js';
import { PURPLE } from './textures.js';
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), R = (a, b) => a + Math.random() * (b - a);
export function makeBubbles(blob) {
  const goo = blob.mesh.material = blob.mesh.material.clone(); goo.uniforms = { ...blob.mesh.material.uniforms, t: blob.gooT, fizz: { value: 0 } };
  Object.assign(goo, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); blob.mesh.renderOrder = 4;
  const STAY = 24, POP = 26, N = STAY + POP, fade = new Float32Array(N), geo = new THREE.SphereGeometry(1, 18, 12), fa = new THREE.InstancedBufferAttribute(fade, 1); geo.setAttribute('fade', fa);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc,
    vertexShader: 'attribute float fade; varying vec3 n,v; varying float f; void main(){ vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); n=normalMatrix*mat3(instanceMatrix)*(normal/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),1e-6)); v=-m.xyz; f=fade; gl_Position=projectionMatrix*m; }',
    // a clear ball in thick goo: bright skin at the rim, light gathered at the bottom, a sharp glint at the top
    fragmentShader: `varying vec3 n,v; varying float f; void main(){ vec3 N=normalize(n), V=normalize(v); float nv=max(dot(N,V),0.), rim=smoothstep(.72,.12,nv), edge=smoothstep(.0,.16,nv);
      float glint=smoothstep(.90,.95,dot(N,normalize(V+vec3(-.75,.95,.15)))), low=smoothstep(.45,1.,dot(N,normalize(vec3(.45,-.75,.45))))*(1.-rim*.3), dark=smoothstep(.2,.9,dot(N,normalize(vec3(-.3,.9,.2))))*(1.-rim);
      vec3 c=mix(vec3(.74,.97,.36),vec3(.95,1.,.80),rim); c=mix(c,vec3(.34,.68,.03),dark*.85); c=mix(c,vec3(.30,.62,.03),smoothstep(.34,.10,nv)*.75); c=mix(c,vec3(.97,1.,.72),low*.8); c=mix(c,vec3(1.),glint);
      float a=max(max(max(.24+rim*.46,low*.75),dark*.42),max(glint,smoothstep(.40,.14,nv)*.72))*edge; gl_FragColor=vec4(${PURPLE ? 'c.rbg' : 'c'},max(a*f,glint*min(1.,f*1.3)*edge)); }` });
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.renderOrder = 4.5; mesh.layers.set(1); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); blob.group.add(mesh);
  // p: where in his resting shape, v: speed, r: size, k: how much of it is there (0 gone, 1 whole)
  const B = Array.from({ length: N }, (_, i) => ({ p: new THREE.Vector3(R(-.25, .25), R(.35, 1), R(-.22, .22)), v: new THREE.Vector3(), r: i < STAY ? .032 + .072 * ((i * .618) % 1) ** 1.8 : R(.015, .034), k: i < STAY ? 1 : 0, on: i < STAY, s: R(0, 50), tiny: i >= STAY }));
  let stir = 0, time = 0; const g = new THREE.Vector3(), o = [0, 0, 0], M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), X = new THREE.Vector3(), eye = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), inv = new THREE.Matrix4();
  return { list: B, get stir() { return stir; },
    // dv: how his speed changed this tick, turn: how far he turned, hit: how hard he landed
    step(dt, dv, turn, hit) {
      time += dt; stir *= Math.exp(-1.15 * dt);
      if (hit > 1.5) { const w = Math.min(1, hit / 15); stir = Math.min(1.25, stir + .25 + w); for (const b of B) if (b.on) b.v.add(g.set(R(-1, 1), R(-.35, 1.15), R(-1, 1)).multiplyScalar(.45 + w * 1.7)); let n = 4 + Math.round(w * 20); for (const b of B) if (b.tiny && !b.on && n-- > 0) { b.on = true; b.k = .01; b.life = R(1.1, 2.6); const a = R(0, 6.28), q = R(.05, .3); b.p.set(Math.cos(a) * q, R(.22, .42), Math.sin(a) * q * .9); b.v.set(Math.cos(a) * R(.2, 1), R(.5, 1.9) * (.5 + w), Math.sin(a) * R(.2, 1)); } }
      stir = Math.min(1.25, stir + Math.hypot(dv.x, dv.z) * .02); const cs = Math.cos(-turn * .75), sn = Math.sin(-turn * .75);
      for (const b of B) { if (!b.on) continue; const { p, v } = b, s = b.s, e = .13 + stir * .95;
        // the goo turns over slowly by itself: up through the middle, down along the skin. On top of that small eddies, stronger when stirred
        const q = p.x * p.x + p.z * p.z, h = (p.y - .68) * 1.6; g.set(p.x * h * .9, .30 * (1 - q * 13) - Math.max(0, p.y - .85) * .75 + Math.max(0, .5 - p.y) * .5, p.z * h * .9); g.x += e * Math.sin(p.y * 7 + time * 1.3 + s) * .8 + e * .5 * Math.sin(p.z * 13 - time * 2.6); g.y += e * Math.sin(p.x * 8 - time * 1.1 + s * 2) * .7; g.z += e * Math.cos(p.y * 6.3 - time * 1.2 + s * 3) * .8; if (b.tiny) g.y += .55;
        v.addScaledVector(g.sub(v), Math.min(1, dt * (2.6 - stir * 1.2))); v.x += cl(dv.x, -4, 4) * .20; v.y += cl(dv.y, -4, 4) * .05; v.z += cl(dv.z, -4, 4) * .20; v.clampLength(0, 3.4); p.addScaledVector(v, dt); if (turn) p.set(p.x * cs + p.z * sn, p.y, p.z * cs - p.x * sn);
        // his skin, from the inside
        const m = b.r + .035; let d = inBlob(p.x, p.y, p.z) + m; if (d > 0) { const E = .02; X.set(inBlob(p.x + E, p.y, p.z) + m - d, inBlob(p.x, p.y + E, p.z) + m - d, inBlob(p.x, p.y, p.z + E) + m - d).normalize(); p.addScaledVector(X, -Math.min(d, .12)); const w = v.dot(X); if (w > 0) v.addScaledVector(X, -w * 1.45); if (d > .4) { p.set(R(-.1, .1), .6, R(-.1, .1)); v.set(0, 0, 0); } }
        if (b.tiny) { b.life -= dt; b.k = b.life > .18 ? Math.min(1, b.k + dt * 6) : b.life / .18 * 1.0; if (b.life <= 0) { b.on = false; b.k = 0; } } }
    },
    // put them where his wobbling body carries them, a little stretched along the way they fly
    draw(camera) {
      blob.group.updateWorldMatrix(true, false); eye.copy(camera.position).applyMatrix4(inv.copy(blob.group.matrixWorld).invert()); eye.y -= .65; eye.normalize();
      B.forEach((b, i) => { const { p, v } = b; blob.point(p.x, p.y, p.z, cl((.6 - p.y) / .4, 0, 1) * cl(Math.abs(p.x) / .06, 0, 1), 0, o); const sp = v.length(), st = 1 + Math.min(.4, sp * .16), r = Math.max(1e-4, b.r * b.k * (1 + .07 * Math.sin(time * 5 + b.s))); Q.setFromUnitVectors(up, sp > .02 ? X.copy(v).divideScalar(sp) : up); M.compose(X.set(...o), Q, S.set(r / Math.sqrt(st), r * st, r / Math.sqrt(st))); mesh.setMatrixAt(i, M);
        // deeper in means fainter
        fade[i] = b.k * cl(.66 + ((o[0] * eye.x) + (o[1] - .65) * eye.y + o[2] * eye.z) * 1.0, .22, 1); }); fa.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
    } };
}
