// The sky: day turning into night and back, a sun, a moon, and at night thousands of stars with a river of star dust. A huge ringed planet always hangs over one side. Soft clouds that drift and slowly change shape.
import * as THREE from 'three';
import { picture } from './textures.js';
const C = h => new THREE.Color(h), mix = (a, b, k) => a.clone().lerp(b, k), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const DAY = { top: C('#3f9be0'), low: C('#cdeaf0'), cloud: C('#ffffff'), shade: C('#b4d2ea') }, DUSK = { top: C('#5a5fb8'), low: C('#ffbd84'), cloud: C('#ffdcb8'), shade: C('#e0869c') }, NIGHT = { top: C('#0a2136'), low: C('#2b6f93'), cloud: C('#74bfe0'), shade: C('#1b4f78') };
export const LENGTH = 260, NOON = .55; // seconds for a whole day and night, and how much of that is daytime
export function makeSky(scene, sun, hemi) {
  const u = { t: { value: 0 }, top: { value: C(0) }, low: { value: C(0) }, cloud: { value: C(0) }, shade: { value: C(0) }, sunD: { value: new THREE.Vector3(0, 1, 0) }, moonD: { value: new THREE.Vector3(0, -1, 0) }, night: { value: 0 }, dusk: { value: 0 }, space: { value: null }, turn: { value: new THREE.Vector2(1, 0) }, orb: { value: null }, moon: { value: null } };
  for (const [n, k, srgb] of [['space', 'space', false], ['planet', 'orb', true], ['moon', 'moon', true]]) { const p = picture(n), x = p ? new THREE.Texture(p) : new THREE.DataTexture(new Uint8Array([40, 40, 128, 0]), 1, 1); if (srgb) x.colorSpace = THREE.SRGBColorSpace; if (p) { x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = 4; } x.needsUpdate = true; u[k].value = x; }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t,night,dusk; uniform vec3 top,low,cloud,shade,sunD,moonD; uniform sampler2D space,orb,moon; uniform vec2 turn; varying vec3 d;
    float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
    // clouds: big soft shapes with smaller and smaller billows on their edges
    float puffs(vec2 p){ p+=vec2(t*.004,0.); float a=ns(p*.62)*.50, w=.25; vec2 q=p*1.31+3.1; for(int i=0;i<5;i++){ float n=ns(q+vec2(0.,t*.006*float(i))); a+=(i>0?1.-abs(n*2.-1.):n)*w*(i>0?.56:1.); w*=.52; q=mat2(1.62,1.18,-1.18,1.62)*q+5.3; } return a; }
    // one layer of stars: z is how thick they stand here. Always round and sharp, however big the screen
    vec3 dots(vec2 q,float k,float z,float fw,float size){ float w=k*1.7; q=mat2(cos(w),sin(w),-sin(w),cos(w))*q*k; q+=vec2(ns(q*.37),ns(q*.37+50.))*.6; vec2 id=floor(q),f=fract(q)-.5; float r=h2(id), on=step(1.-z,r); if(on<.5) return vec3(0.); vec2 o=(vec2(h2(id+7.),h2(id+13.))-.5)*.80; float b=h2(id+21.), rad=max(size*(.5+b*b),fw*k*.62), tw=.72+.28*sin(t*(1.+b*3.)+b*60.); return mix(mix(vec3(.62,.88,1.),vec3(1.),smoothstep(.2,.6,b)),vec3(1.,.80,.62),step(.88,h2(id+31.)))*(1.-smoothstep(rad*.45,rad*1.15,length(f-o)))*tw*(.42+.72*b)*min(1.,rad/(fw*k*.62+.0001)); }
    void main(){ vec3 v=normalize(d); float y=v.y; vec3 c=mix(low,top,pow(smoothstep(-.02,.75,y),.75));
      float s=dot(v,sunD), m=dot(v,moonD);
      c+=vec3(1.,.48,.20)*dusk*.42*pow(max(s,0.),4.)*(1.-smoothstep(0.,.65,y)); c+=vec3(.55,.12,.38)*dusk*.20*smoothstep(.5,.12,y)*smoothstep(-.02,.12,y); c+=vec3(1.,.86,.55)*(1.-night)*.16*pow(max(s,0.),24.); c=mix(c,vec3(1.,.93,.70),.35*smoothstep(.985,.999,s)); c=mix(c,vec3(1.,.97,.80),smoothstep(.9985,.9988,s));
      vec2 q0=v.xz/(1.+max(y,-.07)); float fw=length(fwidth(q0))*.7; q0=mat2(turn.x,turn.y,-turn.y,turn.x)*q0;
      if(night>.01&&y>-.08){ float nk=night*smoothstep(-.03,.16,y); vec3 sp=texture2D(space,q0/2.24+.5).rgb; c+=mix(vec3(.05,.24,.36),vec3(.16,.26,.44),sp.b)*sp.g*nk*.55;
        c+=(dots(q0,38.,.16,fw,.075)*1.25+dots(q0+3.,74.,.26,fw,.085)+dots(q0+9.,140.,.20+.36*sp.r,fw,.11)*.95+dots(q0+17.,235.,.10+.42*sp.r,fw,.15)*.85+dots(q0+31.,330.,.50*sp.r*sp.r,fw,.2)*.75+dots(q0+47.,291.,.46*sp.r*sp.r,fw,.18)*.7)*nk;
        // falling stars
        for(int i=0;i<2;i++){ float K=3.7+float(i)*2.6, T=t/K+float(i)*.4, n=floor(T), a=fract(T)*K; if(a<.9&&h2(vec2(n,float(i)+3.))>.35){ float w=h2(vec2(n,1.))*6.28; vec2 s0=vec2(h2(vec2(n,5.)),h2(vec2(n,8.)))*1.1-.55, dir=vec2(cos(w),sin(w)), p=v.xz/(1.+y)-s0-dir*a*.62; float L=dot(p,dir), W=abs(dot(p,vec2(-dir.y,dir.x))); c+=vec3(.80,.94,1.)*smoothstep(-.24,0.,L)*step(L,0.)*smoothstep(.0032,.0,W)*sin(a/.9*3.14)*nk*1.3; } } }
      // the great planet. By day it is pale and hazy like a daytime moon, by night it glows
      { const vec3 P=vec3(.9036,.3290,-.2743); float pd=dot(v,P); if(pd>.2){ vec3 pa=normalize(cross(P,vec3(0.,1.,0.))), pb=cross(pa,P); vec2 q=vec2(dot(v,pa),dot(v,pb))/pd/.40/2.35; if(abs(q.x)<1.&&abs(q.y)<1.){ vec4 o=texture2D(orb,q*.5+.5); float haze=smoothstep(-.05,.34,y), day=1.-night; vec3 oc=mix(o.rgb,mix(low,top,.35)+o.rgb*.62*(1.-.25*dusk),day*.62); oc=mix(oc,oc*vec3(1.12,.86,.88),dusk*.6); c=mix(c,oc,o.a*mix(.18,1.,haze)*mix(1.,.80,day)); } } }
      if(night>.01&&m>.5){ vec3 mx=normalize(cross(moonD,vec3(0.,1.,.01))), my=cross(mx,moonD); vec2 q=vec2(dot(v,mx),dot(v,my))/m/.078; float ql=length(q); c+=(vec3(.62,.82,.95)*.30*exp(-max(ql-1.,0.)*1.5)+vec3(.30,.55,.75)*.16*exp(-max(ql-1.,0.)*.42))*night*step(.985,ql); if(ql<1.05){ vec4 o=texture2D(moon,q/2.16+.5); c=mix(c,o.rgb*1.04,o.a*night); } }
      if(y>.01){ vec2 p=v.xz/(y+.16)*1.25+vec2(t*.011,t*.0045); float n=puffs(p), th=.485-.012*night; vec3 L=night>.5?moonD:sunD; vec2 ld=normalize(L.xz+vec2(.001)); float e1=puffs(p+ld*.10), e2=puffs(p+ld*.34);
        float k=smoothstep(th,th+.055+.02*night,n)*smoothstep(.012,.15,y), thick=smoothstep(th,th+.26,n), lit=clamp(.60+(n-e1)*6.4+(n-e2)*2.4-thick*.46,0.,1.); lit=mix(lit,floor(lit*5.+.5)/5.,.35);
        vec3 cc=mix(shade,cloud,lit); cc+=cloud*.12*(1.-thick)*k; float ls=max(night>.5?m:s,0.); cc+=(night>.5?vec3(.40,.62,.76):vec3(1.,.72,.42)*(.3+dusk))*pow(ls,12.)*(1.-thick)*.45; c=mix(c,mix(low,cc,smoothstep(0.,.28,y)*.8+.2),k*mix(.90,.80,night)); }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` })); dome.frustumCulled = false; dome.renderOrder = 5; scene.add(dome);
  const api = { u, dome, phase: .16, light: new THREE.Vector3(0, 1, 0), tick(dt, at) {
    api.phase = (api.phase + dt / LENGTH) % 1; u.t.value += dt; const p = api.phase, a = p < NOON ? p / NOON * Math.PI : Math.PI + (p - NOON) / (1 - NOON) * Math.PI, h = Math.sin(a), day = sm(-.16, .3, h), dusk = Math.exp(-(((h - .04) / .2) ** 2)), night = 1 - sm(-.3, .04, h);
    const at3 = k => mix(mix(NIGHT[k], DAY[k], day), DUSK[k], dusk * .85); for (const k of ['top', 'low', 'cloud', 'shade']) u[k].value.copy(at3(k)); u.night.value = night; u.dusk.value = dusk;
    u.sunD.value.set(-Math.cos(a) * .95, h * .85, .42).normalize(); u.moonD.value.set(Math.cos(a) * .9, -h * .8, -.5).normalize();
    scene.fog.color.copy(u.low.value); // far away things fade into the edge of the sky
    // one lamp plays both sun and moon. It is dimmed to nothing while it swaps over, and never gets so low that shadows go on forever
    const up = h >= 0, src = up ? u.sunD.value : u.moonD.value; api.light.set(src.x, Math.max(.5, Math.abs(src.y)), up ? Math.max(.35, src.z) : src.z).normalize(); const s = up ? sm(0, .22, h) : sm(0, .22, -h);
    sun.color.copy(up ? mix(C('#ffa868'), C('#fff4df'), sm(.05, .55, h)) : C('#9fd2ff')); sun.intensity = (up ? 2.35 : 1.15) * s; hemi.color.copy(mix(mix(C('#7fb4e4'), C('#edf4ff'), day), C('#ffc9c4'), dusk * .55)); hemi.groundColor.copy(mix(C('#3f6a92'), C('#d9cdb4'), day)); hemi.intensity = 1.0 + .56 * day + .3 * dusk; { const w = u.t.value * .004; u.turn.value.set(Math.cos(w), Math.sin(w)); } api.day = day;
    dome.position.copy(at); } };
  return api;
}
