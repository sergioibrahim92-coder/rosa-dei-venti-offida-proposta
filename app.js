(() => {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const it = document.documentElement.lang === 'it', t = (a, b) => (it ? a : b);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pick = (els, k) => els.forEach(e => e.classList.toggle('on', e.dataset.for === k));
  // il percorso più breve verso un angolo
  const near = (from, to) => from + ((((to - from) % 360) + 540) % 360 - 180);

  const root = document.documentElement;
  const lenis = window.Lenis && !calm.matches ? new Lenis({ autoRaf: true, anchors: true, stopInertiaOnNavigate: true }) : null;

  /* ---------- Il bucato ---------- */
  const hero = $('.hero'); let blow = () => {};
  if (hero) {
    const radios = $$('.cloth input'), order = radios.map(r => r.value), sky = $('.sky'), lines = $$('.ln', hero), says = $$('.say', hero), stars = $('.pulley svg');
    const ropeY = f => 4 + 120 * f * (1 - f);
    let worker = null, cur = order[0], skyT = 0, spin = 0, spun = 0;
    // le mollette stanno sulla corda, il panno segue le mollette
    const measure = () => { const h = hero.getBoundingClientRect(); return $$('.cloth').map(c => { const row = c.parentNode.getBoundingClientRect(), b = c.getBoundingClientRect(), pegs = $$('.peg', c);
      const ys = pegs.map(g => ropeY((b.left - row.left + parseFloat(g.style.left) / 100 * b.width) / row.width)), top = b.top - row.top;
      pegs.forEach((g, i) => { g.style.top = ys[i] - top - (innerWidth < 921 ? 8 : 11) + 'px'; });
      return { x: b.left - h.left, y: b.top - h.top, w: b.width, h: b.height, pegs: pegs.map(g => +g.dataset.f), dy: ys.map(y => y - top), url: new URL($('img', c).currentSrc || $('img', c).src, location.href).href }; }); };
    const size = () => ({ W: hero.clientWidth, H: hero.clientHeight + 60, dpr: Math.min(devicePixelRatio || 1, 2), shadow: innerWidth < 921 ? [12, 16] : [26, 32], cloths: measure() });
    blow = (x, z) => { spin += x * .012; worker?.postMessage({ t: 'wind', x, z }); };

    const go = k => {
      if (k === cur) return;
      const i = order.indexOf(k), old = cur; cur = k;
      lines.forEach(l => { l.classList.toggle('out', l.dataset.for === old); l.classList.toggle('on', l.dataset.for === k); });
      setTimeout(() => lines.forEach(l => l.classList.contains('out') && l.dataset.for !== cur && l.classList.remove('out')), 520);
      $(`.ln[data-for=${k}]`).classList.remove('out'); pick(says, k);
      worker?.postMessage({ t: 'pick', i }); spin += 22;
      clearTimeout(skyT);
      if (calm.matches) { hero.dataset.dir = k; return; }
      // il vento porta il colore nuovo da sinistra
      const probe = document.createElement('i'); probe.dataset.dir = k; hero.append(probe); const col = getComputedStyle(probe).getPropertyValue('--sky'); probe.remove();
      sky.classList.remove('blow'); sky.style.setProperty('--next', col); void sky.offsetWidth; sky.classList.add('blow');
      skyT = setTimeout(() => { hero.dataset.dir = k; sky.classList.remove('blow'); }, 820);
    };
    radios.forEach(r => r.addEventListener('change', () => go(r.value)));

    const canvas = $('.wind'); canvas.style.height = 'calc(100% + 60px)';
    const boot = async () => {
      if (!canvas.transferControlToOffscreen || !window.Worker) return;
      await Promise.all($$('.cloth img').map(i => i.decode().catch(() => {})));
      try {
        const w = new Worker(document.body.dataset.root + 'wind.js'), off = canvas.transferControlToOffscreen();
        w.onmessage = ({ data }) => { if (data === 'ready') { worker = w; hero.classList.add('sim'); } else { w.terminate(); worker = null; hero.classList.remove('sim'); canvas.remove(); } };
        w.postMessage({ t: 'init', canvas: off, calm: calm.matches, ...size() }, [off]);
        let ww = innerWidth, wh = innerHeight; addEventListener('resize', () => { if (innerWidth === ww && Math.abs(innerHeight - wh) < 120) return; ww = innerWidth; wh = innerHeight; w.postMessage({ t: 'size', ...size() }); });
        new IntersectionObserver(([e]) => w.postMessage({ t: 'show', on: e.isIntersecting && !document.hidden })).observe(hero);
        document.addEventListener('visibilitychange', () => w.postMessage({ t: 'show', on: !document.hidden && hero.getBoundingClientRect().bottom > 0 }));
      } catch { hero.classList.remove('sim'); }
    };
    measure(); (document.fonts?.ready || Promise.resolve()).then(() => { root.classList.add('go'); return boot(); });

    if (!calm.matches) {
      let px = null, pt = 0;
      hero.addEventListener('pointermove', e => { if (px !== null && e.timeStamp - pt < 80) { const dx = e.clientX - px; if (dx) blow(Math.max(-420, Math.min(420, dx * 16)), Math.min(260, Math.abs(dx) * 9)); } px = e.clientX; pt = e.timeStamp; });
      // la carrucola gira con il vento
      const turn = () => { if (Math.abs(spin) > .02) { spun += spin; spin *= .94; stars.style.transform = `rotate(${spun.toFixed(1)}deg)`; } requestAnimationFrame(turn); };
      spin = 16; turn();
    }
  }

  /* ---------- Scorrere fa vento: orli, foto appese, corda dei piatti ---------- */
  const top = $('.top'), bar = $('.bar'), run = $('.run'), track = $('.track');
  let lastY = scrollY, span = 0, runTop = 0, runLen = 1;
  const wide = matchMedia('(min-width:921px)');
  const lay = () => { if (!run) return; track.style.transform = ''; span = wide.matches && !calm.matches ? track.scrollWidth - innerWidth : 0; runTop = run.getBoundingClientRect().top + scrollY; runLen = Math.max(1, run.offsetHeight - innerHeight); onScroll(); };
  const onScroll = () => {
    const y = scrollY; top.classList.toggle('solid', y > innerHeight * .7 || document.body.classList.contains('menu') && y > 200);
    if (Math.abs(y - lastY) > 6) { top.classList.toggle('away', y > lastY && y > 300); lastY = y; }
    bar.classList.toggle('on', !hero || y > innerHeight * .75);
    if (span > 0) track.style.transform = `translate3d(${(-span * Math.max(0, Math.min(1, (y - runTop) / runLen))).toFixed(1)}px,0,0)`;
  };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', lay); addEventListener('load', lay); lay();

  if (!calm.matches) {
    const seen = new Set(), io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)), { rootMargin: '80px' });
    const hems = $$('.hem'), hung = $$('.hung'); [...hems, ...hung].forEach(e => io.observe(e));
    const parts = new Map(hems.map(h => [h, [$('.h', h), $('.st', h)]]));
    let v = 0, vel = 0, sy = scrollY, wx = 0, ph = 0, ang = 0, av = 0, lt = 0;
    const side = $$('.pin,.line3'); side.forEach(s => { let x = 0; s.addEventListener('scroll', () => { wx += (s.scrollLeft - x) * .5; x = s.scrollLeft; }, { passive: true }); });
    const loop = now => {
      requestAnimationFrame(loop); const dt = Math.min(2, (now - lt) / 16.7); lt = now;
      const y = scrollY, d = y - sy; sy = y; vel += (Math.max(-60, Math.min(60, d)) - vel) * .12; v = Math.abs(vel);
      if (d && y < innerHeight) blow(d * 5, Math.abs(d) * 9);
      if (!seen.size) return;
      ph += (.012 + v * .0035) * dt; wx *= .86;
      // le foto dondolano come un pendolo spinto dallo scorrimento
      av += (-ang * .035 - av * .07 + (vel + wx) * .012) * dt; ang += av * dt; ang = Math.max(-9, Math.min(9, ang));
      const A = 9 + v * .55;
      for (const e of seen) {
        const p = parts.get(e);
        if (p) { let a = '', b = ''; for (let i = 0; i <= 36; i++) { const x = i * 40, w = Math.sin(i * .42 + ph * 3) * A * .62 + Math.sin(i * .9 - ph * 2.1) * A * .38, q = 40 + w; a += `L${x} ${q.toFixed(1)}`; b = `L${x} ${(q - 13).toFixed(1)}` + b; }
          p[0].setAttribute('d', `M0 0${a}L1440 0Z`); p[1].setAttribute('d', 'M' + b.slice(1)); }
        else e.style.transform = `rotate(${(ang * (e.offsetWidth > 420 ? .7 : 1)).toFixed(2)}deg)`;
      }
    };
    requestAnimationFrame(loop);
  }
  /* ---------- Oggi ---------- */
  const seasonal = (m, d) => (m === 12 && d >= 21) || (m === 1 && d <= 14);
  const status = $('#stato span');
  if (status) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', month: 'numeric', day: 'numeric', weekday: 'short' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    if (seasonal(+p.month, +p.day)) status.textContent = t('Oggi siamo in chiusura stagionale. Riapriamo dopo il 14 gennaio.', 'We are closed for the season today and reopen after 14 January.');
    else if (p.weekday === 'Tue') status.textContent = t('Oggi è martedì, giorno di chiusura. Puoi prenotare per i prossimi giorni.', 'Today is Tuesday, our closing day. You can book for the coming days.');
  }

  /* ---------- Dove siamo ---------- */
  const w = $('.where');
  if (w) {
    let a = 0; const nd = $('.needle', w), bs = $$('.picks button', w), aim = b => { a = near(a, +b); nd.style.setProperty('--rot', a + 'deg'); };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); aim($('[aria-pressed=true]', w).dataset.b); } }, { threshold: .35 }); io.observe(nd);
    bs.forEach(b => b.addEventListener('click', () => { io.disconnect(); aim(b.dataset.b);
      bs.forEach(x => x.setAttribute('aria-pressed', x === b)); pick($$('.dot,.view', w), b.dataset.for); }));
  }
  /* ---------- Richiesta (dimostrativa: nessun invio) ---------- */
  const form = $('#form'); if (!form) return;
  const v = id => $('#' + id).value.trim(), day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const nice = s => day(s).toLocaleDateString(it ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const today = iso(new Date()); ['data', 'arrivo', 'partenza'].forEach(i => { $('#' + i).min = today; });
  const kind = () => $('input[name=kind]:checked').value;
  const RATES = { singola: { bb: 30, mezza: 50, completa: 60 }, doppia: { bb: 60, mezza: 100, completa: 120 } };
  const nights = () => (v('arrivo') && v('partenza') ? Math.round((day(v('partenza')) - day(v('arrivo'))) / 864e5) : 0);
  const estimate = () => { const n = nights(), r = RATES[v('sist')]; if (n < 1 || !r) return '';
    const p = r[v('tratt')] * n; return t(`${n} ${n === 1 ? 'notte' : 'notti'}: ${p} € secondo le tariffe 2026 pubblicate, da confermare.`, `${n} ${n === 1 ? 'night' : 'nights'}: €${p} at the published 2026 rates, to be confirmed.`); };
  const err = $('#err'), result = $('#result');
  const clear = () => { err.textContent = ''; $$('[aria-invalid]', form).forEach(e => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); }); result.hidden = true; };
  const sync = () => { $$('[data-kinds]', form).forEach(g => { g.hidden = !g.dataset.kinds.split(' ').includes(kind()); }); clear(); };
  form.addEventListener('input', () => { clear(); $('#stima').textContent = v('sist') === 'letti' ? t('Per i letti aggiunti il prezzo si chiede al telefono.', 'Please call for the price with extra beds.') : estimate(); });
  $$('input[name=kind]').forEach(r => r.addEventListener('change', sync));
  $$('[data-kind]').forEach(a => a.addEventListener('click', () => { $(`input[name=kind][value=${a.dataset.kind}]`).checked = true; sync(); }));
  sync();

  const closed = s => { const d = day(s); return seasonal(d.getMonth() + 1, d.getDate()) ? t('In quella data il ristorante è in chiusura stagionale (21 dicembre - 14 gennaio).', 'The restaurant is closed for the season on that date (21 December to 14 January).') : ''; };
  const check = () => {
    const k = kind();
    if (k === 'camera') {
      if (!v('arrivo')) return ['arrivo', t('Scegli il giorno di arrivo.', 'Choose your arrival date.')];
      if (v('arrivo') < today) return ['arrivo', t('La data di arrivo è già passata.', 'The arrival date is in the past.')];
      if (nights() < 1) return ['partenza', t('La partenza deve essere dopo l’arrivo.', 'Departure must be after arrival.')];
      for (const i of ['arrivo', 'partenza']) if (closed(v(i))) return [i, closed(v(i))];
    } else {
      if (!v('data')) return ['data', t('Scegli un giorno.', 'Choose a date.')];
      if (v('data') < today) return ['data', t('Quella data è già passata.', 'That date is in the past.')];
      if (closed(v('data'))) return ['data', closed(v('data'))];
      if (day(v('data')).getDay() === 2) return ['data', t('Il martedì il ristorante è chiuso. Scegli un altro giorno.', 'The restaurant is closed on Tuesdays. Choose another day.')];
      const n = Number(v('persone')); if (!Number.isInteger(n) || n < 1) return ['persone', t('Indica quante persone siete.', 'Tell us how many people.')];
      if (n > 50) return ['persone', t('La sala ospita 50 persone. Per gruppi più grandi è meglio telefonare.', 'The dining room seats 50. For larger groups please call.')];
    }
    if (!v('nome')) return ['nome', t('Scrivi il tuo nome.', 'Enter your name.')];
    if (v('tel').replace(/\D/g, '').length < 6) return ['tel', t('Scrivi un numero di telefono valido.', 'Enter a valid phone number.')];
  };
  form.addEventListener('submit', e => {
    e.preventDefault(); clear();
    const bad = check();
    if (bad) { err.textContent = bad[1]; const el = $('#' + bad[0]); el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'err'); el.focus(); return; }
    const sel = id => $('#' + id).selectedOptions[0].text, k = kind();
    const lines = k === 'camera'
      ? [sel('sist') + ', ' + sel('tratt').toLowerCase(), t('Arrivo ', 'Arrival ') + nice(v('arrivo')), t('Partenza ', 'Departure ') + nice(v('partenza')), estimate()]
      : [k === 'festa' ? t('Una festa', 'A party') : t('Un tavolo', 'A table'), `${nice(v('data'))}, ${sel('pasto').toLowerCase()}`, `${v('persone')} ${+v('persone') === 1 ? t('persona', 'person') : t('persone', 'people')}`];
    lines.push(`${v('nome')}, ${v('tel')}`, v('note'));
    result.replaceChildren();
    const add = (tag, text, p = result) => { const n = document.createElement(tag); n.textContent = text; p.append(n); return n; };
    add('h3', t('Dimostrazione: non è stato inviato nulla', 'Demonstration: nothing has been sent'));
    const ul = add('ul', ''); lines.filter(Boolean).forEach(l => add('li', l, ul));
    add('p', t('Nel sito definitivo questa richiesta arriverebbe al ristorante. Per prenotare davvero, chiama.', 'On the finished site this request would reach the restaurant. To really book, please call.'));
    const a = add('a', t('Chiama 0736 889201', 'Call 0736 889201')); a.href = 'tel:+390736889201'; a.className = 'btn ghost';
    result.hidden = false; result.focus();
  });
})();
