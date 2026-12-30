// The finishing touch on every picture: a soft glow round bright things, sunbeams, warm light against cool shadows, slightly darker corners.
// It works on a copy of the finished frame, so everything before it stays as it was
import * as THREE from 'three';
export function makePost(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), size = new THREE.Vector2(), at0 = new THREE.Vector2(); quad.frustumCulled = false; scene.add(quad);
  const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', mat = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: 'varying vec2 u;\n' + fs, depthTest: false, depthWrite: false });
  const tex = v => ({ value: v ?? null }), S = { value: new THREE.Vector2() }, asp = { value: 1 }, sunK = { value: 0 }, px = { value: new THREE.Vector2() };
  const pick = mat({ a: tex(), S, asp, px, low: { value: .8 } }, `uniform sampler2D a; uniform vec2 S,px; uniform float asp,low; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture2D(a,u+(vec2(float(i&1),float(i>>1))*2.-1.)*px).rgb*.25; float l=dot(c,vec3(.3,.55,.15)), m=max(c.r,max(c.g,c.b)); vec2 d=(u-S)*vec2(asp,1.); gl_FragColor=vec4(c*smoothstep(low,1.05,mix(l,m,.35)), smoothstep(.68,.95,l)*exp(-dot(d,d)*7.)); }`);
  const blur = mat({ a: tex(), d: { value: new THREE.Vector2() } }, `uniform sampler2D a; uniform vec2 d; void main(){ vec4 c=texture2D(a,u)*.2; for(int i=1;i<5;i++){ float w=.2-.043*float(i)+.0*.1; c+=(texture2D(a,u+d*float(i)*1.5)+texture2D(a,u-d*float(i)*1.5))*w; } gl_FragColor=c/1.34; }`);
  const rays = mat({ a: tex(), S }, `uniform sampler2D a; uniform vec2 S; void main(){ vec2 s=(S-u)/26.*.85; float r=0.,k=1.,n=fract(sin(dot(u,vec2(91.7,37.3)))*4375.5); vec2 p=u+s*n; for(int i=0;i<26;i++){ r+=texture2D(a,p).a*k; k*=.955; p+=s; } gl_FragColor=vec4(vec3(r/14.),1.); }`);
  const last = mat({ a: tex(), b: tex(), w: tex(), r: tex(), sunK, day: { value: 1 }, night: { value: 0 }, asp, tint: { value: new THREE.Color(1, 1, 1) } }, `uniform sampler2D a,b,w,r; uniform float sunK,day,night,asp; uniform vec3 tint;
    void main(){ vec3 c=texture2D(a,u).rgb, g=texture2D(b,u).rgb*.42+texture2D(w,u).rgb*.55; c=1.-(1.-c)*(1.-min(g*(.62+.5*night),1.)); c+=tint*texture2D(r,u).r*sunK*(1.-c*.6);
      c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.12); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.03); c+=(1.-l)*(1.-l)*vec3(-.004,.006,.040)+l*vec3(.022,.014,-.010)*day;
      vec2 d=u-.5; c*=1.-.30*pow(dot(d,d)*1.55,1.35); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
  let full, A, B, W, W2, R; const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); }, P = new THREE.Vector3();
  return (camera, { sunD, day, night, rays: want, tint }) => {
    renderer.getDrawingBufferSize(size); const w = size.x, h = size.y;
    if (!full || full.image.width !== w || full.image.height !== h) { for (const o of [full, A, B, W, W2, R]) o?.dispose(); full = new THREE.FramebufferTexture(w, h); full.minFilter = full.magFilter = THREE.LinearFilter; full.needsUpdate = true; const q = k => [Math.max(8, w / k | 0), Math.max(8, h / k | 0)]; A = rt(...q(4)); B = rt(...q(4)); W = rt(...q(12)); W2 = rt(...q(12)); R = rt(...q(4)); }
    P.copy(camera.position).addScaledVector(sunD, 400).project(camera); const front = P.z < 1 && P.z > -1, off = Math.max(Math.abs(P.x), Math.abs(P.y)); S.value.set(P.x * .5 + .5, P.y * .5 + .5); asp.value = w / h; px.value.set(1.2 / w, 1.2 / h); sunK.value = front ? want * Math.max(0, 1 - Math.max(0, off - .9) / .7) : 0;
    const auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(full, at0);
    const b = (m, from, dx, dy, to) => { m.uniforms.a.value = from.texture; m.uniforms.d.value.set(dx / to.width, dy / to.height); draw(m, to); };
    pick.uniforms.a.value = full; pick.uniforms.low.value = .82 - .34 * night; draw(pick, A); if (sunK.value > .01) { rays.uniforms.a.value = A.texture; draw(rays, R); }
    b(blur, A, 1, 0, B); b(blur, B, 0, 1, A); b(blur, A, 1, 0, W2); b(blur, W2, 0, 1, W);
    Object.assign(last.uniforms.a, { value: full }); last.uniforms.b.value = A.texture; last.uniforms.w.value = W.texture; last.uniforms.r.value = R.texture; last.uniforms.day.value = day; last.uniforms.night.value = night; last.uniforms.tint.value.copy(tint); draw(last, null);
    renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = need;
  };
}
