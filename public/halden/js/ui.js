// Page behaviour that works without the 3D scene: smooth scroll, headings, membership card, booking sheet.
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = window.gsap;
  if (G && window.ScrollTrigger) G.registerPlugin(ScrollTrigger);

  // Lenis: weighty scrolling, driven by the GSAP clock so everything moves on the same frame
  if (G && window.Lenis && !calm) {
    const lenis = window.lenis = new Lenis({ lerp: 0.1, anchors: { offset: -70 } });
    lenis.on('scroll', ScrollTrigger.update);
    G.ticker.add((t) => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0);
  }

  // SplitText: headings rise line by line
  if (G && window.SplitText && !calm) document.fonts.ready.then(() => $$('[data-split]').forEach((h) => {
    SplitText.create(h, { type: 'lines,chars', mask: 'lines', linesClass: 'ln', autoSplit: true, onSplit: (s) => G.from(s.chars, { yPercent: 110, duration: 0.9, ease: 'power4.out', stagger: 0.018, scrollTrigger: { trigger: h, start: 'top 88%' } }) });
  }));

  // Buttons lean toward the cursor
  if (G && !calm && matchMedia('(hover: hover)').matches) $$('[data-pull]').forEach((b) => {
    const x = G.quickTo(b, 'x', { duration: 0.45, ease: 'power3' }), y = G.quickTo(b, 'y', { duration: 0.45, ease: 'power3' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.22); y((e.clientY - r.top - r.height / 2) * 0.32); });
    b.addEventListener('pointerleave', () => { x(0); y(0); });
  });

  // Membership card
  const pass = $('[data-pass]'), scene = $('[data-scene]'), who = $('[data-who]'), pl = $('[data-pl]'), price = $('[data-price]'), per = $('[data-per]'), thumb = $('[data-thumb]'), name = $('#cardname');
  const T = [['Monthly', 2499, 'each month, stop any time'], ['Quarterly', 6499, 'every 3 months'], ['Yearly', 21999, 'each year']];
  const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  name.addEventListener('input', () => { who.textContent = name.value.trim() || 'Your name'; });
  let term = 0, turn = 0; const cost = { n: T[0][1] };
  $$('[data-term]').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.term; if (i === term) return; const dir = i > term ? 1 : -1; term = i;
    $$('[data-term]').forEach((o) => o.setAttribute('aria-pressed', o === b));
    per.textContent = T[i][2];
    if (!G || calm) { thumb.style.transform = `translateX(${i * 100}%)`; pl.textContent = T[i][0] + ' member'; price.textContent = rupees(cost.n = T[i][1]); return; }
    G.to(thumb, { xPercent: i * 100, duration: 0.45, ease: 'power3.out' });
    turn += 360 * dir;
    G.to(pass, { rotationY: turn, duration: 1.1, ease: 'power3.inOut', overwrite: 'auto' });
    G.delayedCall(0.55, () => { pl.textContent = T[term][0] + ' member'; });
    G.to(cost, { n: T[i][1], duration: 0.9, ease: 'power2.out', overwrite: true, onUpdate: () => { price.textContent = rupees(cost.n); } });
  }));
  if (G && !calm) {
    const lean = (fx, fy) => {
      G.to(pass, { rotationY: turn + fx * 30, rotationX: -fy * 22, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
      pass.style.setProperty('--x', 50 + fx * 90 + '%'); pass.style.setProperty('--y', 50 + fy * 90 + '%');
    };
    scene.addEventListener('pointermove', (e) => { const r = scene.getBoundingClientRect(); lean((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5); });
    scene.addEventListener('pointerleave', () => lean(-0.28, 0.1));
    if (window.ScrollTrigger) G.fromTo(pass, { rotationY: -70, rotationX: 24, y: 90 }, { rotationY: -9, rotationX: -3, y: 0, duration: 1.5, ease: 'power3.out', scrollTrigger: { trigger: scene, start: 'top 80%' } });
  }

  // Booking sheet: a spring that starts from the live position and keeps the finger's speed
  class Spring {
    constructor(paint) { this.x = this.v = this.t = 0; this.paint = paint; this.id = 0; }
    hold() { cancelAnimationFrame(this.id); this.id = 0; }
    set(x) { this.hold(); this.v = 0; this.x = this.t = x; this.paint(x); }
    to(t, { v, damping = 1, response = 0.4, end } = {}) {
      this.t = t; this.z = damping; this.r = response; this.end = end; if (v != null) this.v = v;
      if (calm) { this.set(t); if (end) end(); return; }
      if (this.id) return; let last = performance.now();
      const step = (now) => {
        let dt = Math.min(0.034, (now - last) / 1000); last = now; const w = 2 * Math.PI / this.r;
        for (; dt > 0; dt -= 0.004) { const h = Math.min(dt, 0.004); this.v += (-w * w * (this.x - this.t) - 2 * this.z * w * this.v) * h; this.x += this.v * h; }
        if (Math.abs(this.v) < 2 && Math.abs(this.x - this.t) < 0.3) { this.id = 0; this.x = this.t; this.v = 0; this.paint(this.x); if (this.end) this.end(); return; }
        this.paint(this.x); this.id = requestAnimationFrame(step);
      };
      this.id = requestAnimationFrame(step);
    }
  }
  const sheet = $('.sheet'), panel = $('.panel'), grab = $('.grab'), form = $('form', sheet), ok = $('.ok'), title = $('[data-st]');
  const lift = new Spring((y) => { panel.style.transform = `translate3d(0,${y}px,0)`; sheet.style.setProperty('--dim', 0.62 * Math.max(0, Math.min(1, 1 - y / (panel.offsetHeight || 600)))); });
  const away = () => panel.offsetHeight + 40;
  const open = () => { form.hidden = false; ok.hidden = true; form.style.display = ''; title.textContent = 'Your first visit is free'; if (!$('#bn').value && name.value) $('#bn').value = name.value.trim(); if (!sheet.open) { sheet.showModal(); lift.set(away()); if (window.lenis) window.lenis.stop(); } lift.to(0, { response: 0.42 }); };
  const close = (v = 0) => lift.to(away(), { v, response: 0.34, end: () => { if (lift.t > 0 && sheet.open) { sheet.close(); if (window.lenis) window.lenis.start(); } } });
  $$('[data-book]').forEach((b) => b.addEventListener('click', open)); $('[data-close]').addEventListener('click', () => close());
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });
  let g = null; const speed = (h) => { const a = h[0], b = h.at(-1); return h.length > 1 && b.t > a.t && performance.now() - b.t < 80 ? (b.p - a.p) / (b.t - a.t) * 1000 : 0; };
  grab.addEventListener('pointerdown', (e) => { grab.setPointerCapture(e.pointerId); lift.hold(); g = { s: e.clientY, y: lift.x, h: [] }; });
  grab.addEventListener('pointermove', (e) => { if (!g) return; let y = g.y + e.clientY - g.s; if (y < 0) y = (y * 90 * 0.55) / (90 + 0.55 * -y); lift.x = y; lift.paint(y); g.h.push({ p: e.clientY, t: performance.now() }); if (g.h.length > 5) g.h.shift(); });
  const drop = () => { if (!g) return; const v = speed(g.h); g = null; if (lift.x + v / 1000 * 99 > panel.offsetHeight * 0.4) close(v); else lift.to(0, { v, damping: 0.8, response: 0.3 }); };
  grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const n = $('#bn').value.trim().split(' ')[0];
    title.textContent = 'See you soon, ' + n; ok.textContent = `You asked for ${$('#bw').value.toLowerCase()}. This is a design preview, so nothing was sent.`;
    form.style.display = 'none'; ok.hidden = false; form.reset();
  });
}
