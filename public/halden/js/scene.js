// Three.js scene. Each photo has an AI depth map, so the page can light it and move it as if it were solid.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s), root = document.documentElement, G = window.gsap;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 861;

const load = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `img/${n}.webp`; });
const tex = (img, color) => { const t = new THREE.Texture(img); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

const VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
// Relights a flat photo: normals come from its depth map plus the photo's own shading
const FRAG = `
uniform sampler2D map, depth; uniform vec2 light, lean, px; uniform float power, gone, aspect, base; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float luma(vec2 p){ return dot(texture2D(map,p).rgb,vec3(.3,.59,.11)); }
void main(){
  float d0=texture2D(depth,vUv).r; vec2 uv=vUv-lean*(d0-.55);
  vec4 t=texture2D(map,uv); vec3 c=t.rgb; float d=texture2D(depth,uv).r;
  vec2 a=vec2(.011,.011*aspect), b=px*1.6;
  vec2 g=vec2(texture2D(depth,uv+vec2(a.x,0.)).r-texture2D(depth,uv-vec2(a.x,0.)).r, texture2D(depth,uv+vec2(0.,a.y)).r-texture2D(depth,uv-vec2(0.,a.y)).r)*5.;
  g+=vec2(luma(uv+vec2(b.x,0.))-luma(uv-vec2(b.x,0.)), luma(uv+vec2(0.,b.y))-luma(uv-vec2(0.,b.y)))*2.2;
  vec3 n=normalize(vec3(-g,1.));
  vec2 to=(light-uv)*vec2(aspect,1.); vec3 L=normalize(vec3(to,.42)); float far=1./(1.+dot(to,to)*5.);
  float key=max(dot(n,L),0.)*far; vec3 H=normalize(L+vec3(0.,0.,1.)); float wet=pow(max(dot(n,H),0.),26.)*far;
  vec2 back=(vec2(1.-light.x,.62)-uv)*vec2(aspect,1.); vec3 R=normalize(vec3(back,.05)); float rim=pow(max(dot(n,R),0.),1.6);
  float m=dot(c,vec3(.3,.59,.11));
  vec3 lit=c*(base+key*2.3*power)+c*wet*vec3(1.,.95,.9)*1.5*power+vec3(1.,.07,.07)*rim*smoothstep(.0,.3,m)*(.25+m)*.62*power;
  float a2=1.;
  if(gone>0.){ float k=noise(vUv*vec2(70.*aspect,70.))*.55+noise(vUv*vec2(16.*aspect,16.))*.45; a2=1.-smoothstep(k-.1,k,gone*1.15); }
  gl_FragColor=vec4(lit*a2,1.);
  #include <colorspace_fragment>
}`;
const relief = (img, dep, base = 0.72) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { map: { value: tex(img, true) }, depth: { value: tex(dep) }, light: { value: new THREE.Vector2(0.5, 0.6) }, lean: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2(1 / img.width, 1 / img.height) }, power: { value: 0 }, gone: { value: 0 }, aspect: { value: img.width / img.height }, base: { value: base } }
});

// Picks bright pixels of a photo, so dust only sits on the body
function dust(img, dep, count) {
  const w = 420, h = Math.round(w * img.height / img.width), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const p = x.getImageData(0, 0, w, h).data;
  x.drawImage(dep, 0, 0, w, h); const z = x.getImageData(0, 0, w, h).data, on = [];
  for (let i = 0; i < w * h; i++) if (p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11 > 14) on.push(i);
  const list = Array.from({ length: count }, () => { const i = on[Math.random() * on.length | 0]; return [i % w + Math.random(), (i / w | 0) + Math.random(), i]; });
  list.sort((a, b) => (a[1] + Math.random() * 90) - (b[1] + Math.random() * 90));
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), k = new THREE.Color();
  list.forEach(([a, b, i], n) => { pos.set([a / w - 0.5, 0.5 - b / h, z[i * 4] / 255 - 0.5], n * 3); k.setRGB(p[i * 4] / 255, p[i * 4 + 1] / 255, p[i * 4 + 2] / 255, THREE.SRGBColorSpace); col.set([k.r, k.g, k.b], n * 3); });
  return { pos, col };
}

async function stage() {
  const [hi, hd, bi, bd] = await Promise.all(['hero', 'hero-depth', 'athlete', 'athlete-depth'].map(load));
  const cv = $('.gl'), gl = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  gl.setClearColor(0, 1); const world = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 10, 4000), D = 1200; cam.position.z = D;
  const quad = new THREE.PlaneGeometry(1, 1), A = new THREE.Mesh(quad, relief(hi, hd)), B = new THREE.Mesh(quad, relief(bi, bd, 0.7));
  A.material.uniforms.gone.value = 0; B.material.uniforms.gone.value = 1.1; world.add(A, B);

  const N = small ? 42000 : 110000, a = dust(hi, hd, N), b = dust(bi, bd, N), geo = new THREE.BufferGeometry(), r = new Float32Array(N * 3).map(Math.random);
  geo.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); geo.setAttribute('to', new THREE.BufferAttribute(b.pos, 3)); geo.setAttribute('ca', new THREE.BufferAttribute(a.col, 3)); geo.setAttribute('cb', new THREE.BufferAttribute(b.col, 3)); geo.setAttribute('r', new THREE.BufferAttribute(r, 3));
  const U = { t: { value: 0 }, show: { value: 0 }, time: { value: 0 }, size: { value: 2 }, ra: { value: new THREE.Vector4() }, rb: { value: new THREE.Vector4() }, mouse: { value: new THREE.Vector2(9999, 9999) }, view: { value: new THREE.Vector2(1, 1) } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t,time,size,show; uniform vec4 ra,rb; uniform vec2 mouse,view; attribute vec3 to,ca,cb,r; varying vec3 c; varying float o;
    void main(){
      float k=clamp(t*1.55-r.x*.4-(position.x+.5)*.15,0.,1.); k=k*k*(3.-2.*k); float s=sin(k*3.14159);
      vec3 p=mix(vec3(position.xy*ra.zw+ra.xy,position.z*150.),vec3(to.xy*rb.zw+rb.xy,to.z*150.),k);
      float w=time*.35; vec3 q=p*.0032;
      vec3 f=vec3(sin(q.y*2.1+w+r.y*2.)+cos(q.z*3.-w),sin(q.x*1.9-w*1.1+r.z*2.)+cos(q.y*2.4+w),sin(q.x*2.3+q.y*1.7+w));
      p+=f*s*vec3(view.x*.17,view.y*.17,300.)+(r-.5)*s*vec3(view.x*.42,view.y*.5,620.);
      float an=s*1.1; p.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*p.xz;
      vec2 m=p.xy-mouse; float l=length(m); p.xy+=m/max(l,1.)*exp(-l*l/7000.)*20.*(.5+s);
      vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=size*(.7+r.y*.7)*(1.+s*.5)*${D}./-v.z;
      c=mix(ca,cb*.62,k)*(1.-s*.5)+vec3(.62,.02,.03)*s*step(.8,r.z); o=show;
    }`,
    fragmentShader: `varying vec3 c; varying float o; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c*smoothstep(.5,.15,d)*o,1.);
    #include <colorspace_fragment>
    }`
  })); pts.frustumCulled = false; world.add(pts);

  root.classList.add('live');
  // The coaching link should land where the second man has formed
  $('.b').removeAttribute('id'); const mark = document.createElement('span'); mark.id = 'coaching'; mark.style.cssText = 'position:absolute;bottom:100svh'; $('.stage').append(mark);
  const S = { gone: 0, show: 0, t: 0, in: 1.1, power: 0 }, mouse = { x: 0.3, y: 0.68, tx: 0.3, ty: 0.68, on: false };
  let W = 1, H = 1, seen = true;
  const box = (el, m, u) => { const p = $('.pin').getBoundingClientRect(), q = el.getBoundingClientRect(), x = q.left - p.left + q.width / 2 - W / 2, y = H / 2 - (q.top - p.top + q.height / 2); m.position.set(x, y, 0); m.scale.set(q.width, q.height, 1); u.value.set(x, y, q.width, q.height); };
  const size = () => {
    const p = $('.pin'); W = p.clientWidth; H = p.clientHeight; const dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);
    gl.setPixelRatio(dpr); gl.setSize(W, H, false); cam.aspect = W / H; cam.fov = 2 * Math.atan(H / 2 / D) * 180 / Math.PI; cam.updateProjectionMatrix(); U.view.value.set(W, H);
    box($('.ia'), A, U.ra); box($('.ib'), B, U.rb); U.size.value = (small ? 2.1 : 2.5) * dpr * Math.min(1.3, Math.max(0.75, W / 1440));
  };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mouse.on = true; mouse.tx = e.clientX / innerWidth; mouse.ty = 1 - e.clientY / innerHeight; }, { passive: true });

  // One scroll timeline: man, dust, words, second man
  const mid = [...document.querySelectorAll('.mid p')], heroText = $('.a .t'), go = $('.go'), end = $('.b .c');
  const tl = G.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (s) => { $('.a').classList.toggle('on', s.progress < 0.1); $('.b').classList.toggle('on', s.progress > 0.85); } } });
  tl.to(heroText, { yPercent: -60, opacity: 0, duration: 1.1 }, 0.1).to(go, { y: 40, autoAlpha: 0, duration: 0.7 }, 0.1)
    .to(S, { show: 1, duration: 0.5 }, 0.7).to(S, { gone: 1, duration: 1.4 }, 0.8)
    .to(S, { t: 1, duration: 5.4 }, 1.5)
    .to(S, { in: 0, duration: 1.2 }, 6.6).to(S, { show: 0, duration: 0.8 }, 7.4);
  mid.forEach((p, i) => { const at = 2.1 + i * 1.35; tl.fromTo(p, { opacity: 0, scale: 0.86, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.3 }, at).to(p, { opacity: 0, scale: 1.12, filter: 'blur(14px)', duration: 0.35 }, at + 1.05); });
  tl.fromTo(end, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.9 }, 7.1).to({}, { duration: 1.4 }, 8.2);

  // Lights come up on arrival, sweeping across the back
  G.to(S, { power: 1, duration: 1.6, ease: 'power2.out' });
  G.fromTo(mouse, { x: -0.25 }, { x: 0.3, duration: 2, ease: 'power3.out' });

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe($('.stage'));
  const start = performance.now();
  const frame = () => {
    if (!seen || document.hidden) return; const now = (performance.now() - start) / 1000;
    if (!mouse.on) { mouse.tx = 0.5 + Math.sin(now * 0.55) * 0.36; mouse.ty = 0.66 + Math.cos(now * 0.4) * 0.12; }
    if (now > 2) { mouse.x += (mouse.tx - mouse.x) * 0.08; mouse.y += (mouse.ty - mouse.y) * 0.08; }
    const mx = (mouse.x - 0.5) * W, my = (mouse.y - 0.5) * H; U.mouse.value.set(mouse.on ? mx : 9999, my);
    [[A, S.gone, U.ra], [B, S.in, U.rb]].forEach(([m, off, q]) => { const u = m.material.uniforms, v = q.value; m.visible = off < 1; u.gone.value = off; u.power.value = S.power * (m === B ? 0.5 : 1); u.light.value.set((mx - v.x) / v.z + 0.5, (my - v.y) / v.w + 0.5); u.lean.value.set((mouse.x - 0.5) * 0.034, (mouse.y - 0.5) * 0.024); });
    U.t.value = S.t; U.show.value = S.show; U.time.value = now; pts.visible = S.show > 0.001; gl.render(world, cam);
  };
  G.ticker.add(frame);
}

// Training photos: one shared renderer paints each card, lit by the cursor or by where the card is on screen
async function cards() {
  const list = await Promise.all([...document.querySelectorAll('.card')].map(async (el) => { const [i, d] = await Promise.all([load(el.dataset.img), load(el.dataset.img + '-depth')]); return { el, i, d }; }));
  const w = small ? 540 : 760, h = Math.round(w * 1.3), gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); gl.setSize(w, h, false);
  const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)); sc.add(q); gl.setClearColor(0, 1);
  list.forEach((c) => {
    c.m = relief(c.i, c.d, 0.62); c.m.uniforms.power.value = 1; c.cv = document.createElement('canvas'); c.cv.width = w; c.cv.height = h; c.cv.setAttribute('aria-hidden', 'true'); c.x = c.cv.getContext('2d'); c.el.querySelector('img').after(c.cv); c.lx = 0.5; c.ly = 0.7;
    c.el.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = c.el.getBoundingClientRect(); c.hx = (e.clientX - r.left) / r.width; c.hy = 1 - (e.clientY - r.top) / r.height; }); c.el.addEventListener('pointerleave', () => { c.hx = null; });
  });
  let seen = false; new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { rootMargin: '10%' }).observe($('.rail'));
  G.ticker.add(() => {
    if (!seen || document.hidden) return;
    list.forEach((c) => {
      const r = c.el.getBoundingClientRect(); if (r.right < 0 || r.left > innerWidth) return;
      const p = (r.left + r.width / 2) / innerWidth, tx = c.hx ?? 1.15 - p * 1.3, ty = c.hy ?? 0.72;
      c.lx += (tx - c.lx) * 0.12; c.ly += (ty - c.ly) * 0.12; const key = c.lx.toFixed(3) + c.ly.toFixed(3) + p.toFixed(3); if (key === c.key) return; c.key = key;
      c.m.uniforms.light.value.set(c.lx, c.ly); c.m.uniforms.lean.value.set((c.lx - 0.5) * 0.05, (c.ly - 0.6) * 0.03); q.material = c.m; gl.render(sc, cam); c.x.drawImage(gl.domElement, 0, 0, w, h);
    });
  });
}

// The gallery travels sideways while you scroll down (wide screens)
function rail() {
  if (small) return; root.classList.add('wide');
  const row = $('.cards'), far = () => Math.max(0, row.scrollWidth + 2 * parseFloat(getComputedStyle($('.scroller')).paddingLeft) - innerWidth);
  G.to(row, { x: () => -far(), ease: 'none', scrollTrigger: { trigger: '.rail', start: 'top top', end: () => '+=' + (far() + innerHeight * 0.35), pin: true, scrub: true, invalidateOnRefresh: true } });
}

if (G && window.ScrollTrigger && !calm) {
  try { await stage(); } catch (e) { root.classList.remove('live'); console.warn('3D stage off:', e.message); }
  rail();
  try { await cards(); } catch (e) { console.warn('3D cards off:', e.message); }
  ScrollTrigger.sort(); ScrollTrigger.refresh();
}
