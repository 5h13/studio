/* 5H13studio — Make: turns the photo into a finished post, story, seasonal banner, specs card, video or GIF.
   The drawing tools are in engine.js, made from the 5h13Shops Studio by Shops\scripts\apps\build.mjs (never edit it).
   Everything is drawn on the person's device; nothing is uploaded. */
(() => {
  'use strict';
  const A = window.Studio5h13, V = new URL(document.currentScript.src).search;   // "?v=…", so the drawing tools are the same version
  const WIDE = matchMedia('(min-width:860px)'), RAIL = matchMedia('(min-width:1100px)');   // RAIL: room for buttons beside the picture (desktop.css)
  const nav = document.querySelector('.nav-tab') && document.querySelector('.nav-tab').parentElement;
  // the old addresses do not have the drawing tools or the music
  if (!A || !nav || /\.(github\.io|netlify\.app|vercel\.app)$/.test(location.hostname)) return;

  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'text') n.textContent = v;
      else if (k in n && k !== 'list') n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...kids.filter(Boolean));
    return n;
  };

  // ---------- state ----------
  let E = null, open = false, playing = 0, sound = null, working = false;
  const saved = A.store.get('5h13.make', {});
  const M = {
    kind: 'post', type: saved.type || 'retail', size: 'post', out: 'picture',
    words: {},                     // each business type keeps its own words while the app is open
    looks: { warm: false, vignette: false, gradient: false, shadow: true },
    season: '', sSize: 'square', sWords: {}, sPhoto: true,
    card: {}, size2: 'portrait',   // Cards: which one is open for each business, and its size
    data: {},                      // the product, listing or work, for each business
    whole: null,                   // Cards: whole photo (true) or fill the picture (false); null = what suits the card
    after: '',                     // the second photo of Before / after
    photos: [], main: 'studio',    // "studio" = the photo being edited; the rest are added here
    music: 'upbeat', own: null, volume: 0.8,
    made: null,
    scene: { three: false, room: { false: 'living', true: 'plinth' }, own: null, wall: 300, size: 'room', frame: 'none', w: '', h: '', sizes: true, off: {},   // Make a scene
      works: [{ pic: null, w: '', h: '', dx: 0, dy: 0 }], now: 0, layout: 'row', gap: 8, one: false },   // flat works on the wall (pic null = the photo chosen in the app), the one being edited
    brands: saved.brands || {}     // colour, contact and tagline for each store (and for "no store")
  };
  const brand = () => (M.brands[A.activeStore()] ??= { name: '', color: '#0e6e63', contact: '', tagline: '' });
  const keep = () => A.store.set('5h13.make', { type: M.type, brands: M.brands });
  const storeName = () => (A.activeStore() < 0 ? brand().name : A.stores()[A.activeStore()].name).trim();

  // ---------- page ----------
  const canvas = el('canvas', { id: 'make-canvas', role: 'img' }); canvas.setAttribute('aria-label', 'Preview of the picture');
  const form = el('div', { className: 'mk-form', id: 'make-form' });
  const rail = el('div', { className: 'mk-rail' });
  const msg = el('p', { className: 'mk-msg' }); msg.setAttribute('role', 'status');
  const kinds = el('div', { className: 'mk-kinds' });
  const foot = el('div', { className: 'mk-foot' });
  const page = el('div', { id: 'make', hidden: true },
    el('div', { className: 'mk-top' }, el('button', { className: 'mk-btn', type: 'button', id: 'make-back', text: '← Photo', onclick: () => history.back() }), el('h2', { text: 'Make a post or video' })),
    kinds, el('div', { className: 'mk-body' }, el('div', { className: 'mk-stage' }, canvas), rail, form), msg, foot);
  page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'Make a post or video');
  document.body.append(page);

  const tab = el('button', { className: 'nav-tab', type: 'button', id: 'make-tab', onclick: start });
  tab.innerHTML = '<span class="dot"><svg aria-hidden="true" class="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16v5M16.5 18.5h5"/></svg></span>Make';
  nav.append(tab); nav.style.gridTemplateColumns = 'repeat(7, minmax(0, 1fr))';

  const say = (t) => { msg.textContent = t || ''; };
  const chip = (label, on, fn) => { const b = el('button', { className: 'mk-chip', type: 'button', text: label, onclick: () => { if (!working) { A.haptic(8); fn(); } } }); b.setAttribute('aria-pressed', on ? 'true' : 'false'); return b; };
  const section = (title, ...kids) => el('section', {}, title && el('h3', { text: title }), ...kids);
  const field = (label, value, set, o = {}) => {
    const i = el(o.rows ? 'textarea' : 'input', { value: value ?? '', placeholder: o.placeholder || '', oninput: () => { set(i.value); changed(); } });
    if (o.rows) i.rows = o.rows; else i.type = 'text';
    if (o.max) i.maxLength = o.max;
    if (o.money) i.inputMode = 'decimal';
    return el('label', { className: 'f' }, label, i);
  };
  const check = (label, on, set, redo) => { const i = el('input', { type: 'checkbox', checked: on, onchange: () => { set(i.checked); changed(); if (redo) build(); } }); return el('label', { className: 'mk-sw' }, i, label); };

  // ---------- opening and closing ----------
  let loading = null;
  function loadEngine() {
    return loading ??= new Promise((res, rej) => {
      const s = el('script', { src: 'engine.js' + V, onload: res, onerror: () => rej(new Error('engine')) });
      document.head.append(s);
    }).then(() => { E = window.Engine5h13; return E.loadStudioFonts(); }).catch((e) => { loading = null; throw e; });
  }
  async function start() {
    if (open || loading && !E) return;
    if (!A.hasPhoto()) return A.toast('Add a photo first');
    A.haptic(8); A.loading('Opening Make…');
    try { await loadEngine(); } catch { A.loading(null); return A.toast('Could not load Make — check your connection'); }
    A.loading(null);
    for (const k of Object.keys(M.words)) if (M.words[k].title === (NAMES[k] || NAMES.retail)) delete M.words[k];   // the photo or its label may be new
    artDone = new WeakMap();                         // the photo may be cut out differently now
    if (!M.season) M.season = E.seasonsInOrder(today()).all[0].key;
    open = true; asking = ''; sampleOk = false; page.hidden = false; document.body.classList.add('making'); tab.classList.add('is-on'); page.setAttribute('aria-modal', String(!WIDE.matches)); history.pushState({ make: 1 }, '');
    changed(); build(); form.scrollTop = 0; page.querySelector('#make-back').focus({ preventScroll: true });
  }
  let leaving = false;                 // another tool was picked on the left, so the focus stays there
  function close() { if (!open) return; open = false; stop(); page.hidden = true; document.body.classList.remove('making'); tab.classList.remove('is-on'); if (!leaving) tab.focus({ preventScroll: true }); leaving = false; }
  nav.addEventListener('click', (e) => {
    if (!open || !e.target.closest('.nav-tab') || tab.contains(e.target)) return;
    if (working) { e.stopPropagation(); return say('Please wait until it is made.'); }
    leaving = true; history.back();
  }, true);
  window.addEventListener('popstate', () => {
    if (open && working) { history.pushState({ make: 1 }, ''); return say('Please wait until it is made.'); }
    close();
  });
  document.addEventListener('keydown', (e) => { if (open && e.key === 'Escape') history.back(); });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  // ---------- what is drawn ----------
  // ---------- cards: each kind of business has its own, with its own questions ----------
  const unit = (one, many) => (v) => (/^[\d.,]+$/.test(v) ? `${v} ${v === '1' ? one : many}` : v);
  const area = (what) => (v) => `${/^[\d.,]+$/.test(v) ? `${v} sqm` : v}${what ? ` ${what}` : ''}`;
  const plain = (v) => v;
  const RENT = (d) => d.deal === 'For rent';
  const homes = [['Bedrooms', unit('bedroom', 'bedrooms')], ['Bathrooms', unit('bathroom', 'bathrooms')], ['Floor area', area('floor')], ['Lot area', area('lot')], ['Parking', unit('parking slot', 'parking slots')]];
  const work = { title: 'Title of the work', facts: [['Medium', plain], ['Size', plain], ['Edition', plain], ['Certificate', plain]], ask: 'Message us about this work',
    hints: { Medium: 'Oil on canvas', Size: '60 × 90 cm', Edition: '3 of 25', Certificate: 'With certificate of authenticity' }, cards: [{ key: 'label', label: 'Artwork label', art: true }] };
  const BIZ = {
    retail: { title: 'Product name', facts: [['Sizes', plain], ['Colours', plain], ['Material', plain]], ask: 'Message us to order', hints: { Sizes: 'S to XL' },
      cards: [{ key: 'sheet', label: 'Product card' }, { key: 'rates', label: 'Menu or price list', head: 'Our menu', kicker: 'PRICES', rowsHint: 'Iced latte | 140' }] },
    property: { title: 'Property name', facts: homes, ask: 'Message us to schedule a viewing', place: true, deal: true, hints: { Bedrooms: '3', 'Floor area': '120', 'Lot area': '150' },
      cards: [{ key: 'listing', label: 'Listing card' }, { key: 'sheet', label: 'Fact sheet' }, { key: 'justlisted', label: 'Just listed', stampColor: '#f59e0b' }, { key: 'sold', label: 'Sold or rented', head: 'More homes available', kicker: 'THANK YOU!', line: 'Message us to see our other listings.' }] },
    resort: { title: 'Room or package', facts: [['Guests', (v) => (/^\d+$/.test(v) ? `Up to ${v} guests` : v)], ['Beds', plain], ['Included', plain], ['Check-in', (v) => `Check-in ${v}`]], ask: 'Message us to book', per: '/ night', hints: { Guests: '4', Beds: '2 queen beds', Included: 'Breakfast for 2', 'Check-in': '2 PM' },
      cards: [{ key: 'room', label: 'Room card', tag: 'ROOM' }, { key: 'package', label: 'Package', tag: 'PACKAGE' }, { key: 'rates', label: 'Rate list', head: 'Rooms and packages', kicker: 'RATES', rowsHint: 'Deluxe room | 3,200 / night' }, { key: 'dates', label: 'Open dates', head: 'Open dates', line: 'Crossed out = booked. Message us to book.' }] },
    service: { title: 'Service', facts: [['Duration', plain], ['Area covered', plain], ['Included', plain]], ask: 'Message us to book', hints: { Duration: '2 hours', 'Area covered': 'Metro Manila', Included: 'Materials and clean-up' },
      cards: [{ key: 'svcpackage', label: 'Service card' }, { key: 'onsite', label: 'Service prices', head: 'Our services', kicker: 'PRICES', rowsHint: 'Aircon cleaning | 800 / unit' }, { key: 'beforeafter', label: 'Before / after', kicker: 'OUR WORK' }, { key: 'booking', label: 'Now booking', head: 'Now booking', kicker: 'SCHEDULE', line: 'Message us for a schedule.' }] },
    industrial: { title: 'Product name', facts: [['Power', plain], ['Voltage', plain], ['Capacity', plain], ['Warranty', plain]], ask: 'Message us for a quote', code: true, hints: { Power: '2.2 kW', Voltage: '230 V', Warranty: '1 year' },
      cards: [{ key: 'sheet', label: 'Specs card' }, { key: 'rates', label: 'Price list', head: 'Price list', kicker: 'PRICES', rowsHint: 'Compressor 1.5 HP | 12,500' }] },
    project: { title: 'Project name', facts: [['Location', plain], ['Space', plain], ['Area', area('')], ['Style', plain], ['Scope', plain]], ask: 'Message us about your project', hints: { Location: 'Makati', Space: '2-bedroom condo', Area: '68', Style: 'Warm minimalist', Scope: 'Design and build' },
      cards: [{ key: 'srentry', label: 'Project card' }, { key: 'beforeafter', label: 'Before / after', kicker: 'OUR WORK' }, { key: 'quote', label: 'Consultation', head: 'Planning a new space?', kicker: 'INTERIOR DESIGN', line: 'Send us your floor plan and photos.', offer: true }] },
    art: work, sculpture: { ...work, hints: { ...work.hints, Medium: 'Bronze', Size: 'H 45 × W 20 × D 18 cm' } }
  };
  const LABEL = { project: 'Interiors & projects' };
  const biz = () => BIZ[M.type] || BIZ.retail;
  const cardNow = () => biz().cards.find((c) => c.key === M.card[M.type]) || biz().cards[0];
  /** What the person typed about the product, listing or work (shared by this business's cards). */
  function info() {
    return M.data[M.type] ??= { title: (M.typed && M.typed.type === M.type && M.typed.title) || (A.isDemo() ? '' : A.title()), price: (M.typed && M.typed.type === M.type && M.typed.price) || '', per: biz().per || '', place: '', deal: 'For sale', artist: '', year: '', status: 'available',
      facts: {}, extra: '', code: '', ask: false, available: true, saleOn: false, salePrice: '', saleNote: '', ribbon: '', strip: '', own: {} };
  }
  /** The words that belong to one card only. */
  function own() { const c = cardNow(); return info().own[c.key] ??= { head: c.head || '', kicker: c.kicker || '', line: c.line || '', tag: c.tag || '', rows: [['', ''], ['', ''], ['', '']], chips: '', from: today(), booked: [] }; }
  const extras = (d) => d.extra.split('\n').map((l) => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l.trim()]; }).filter((x) => x[1]);
  const facts = (d, say) => biz().facts.map(([k, f]) => [k, (d.facts[k] || '').trim(), f]).filter((x) => x[1]).map(([k, v, f]) => [k, say ? f(v) : (/area/i.test(k) ? area('')(v) : v)]);
  /** Names and prices as typed: "800 / unit" is written as ₱800 / unit. */
  const priceRows = (rows) => rows.filter((r) => r[0].trim() || r[1].trim()).map(([n, p]) => { const v = p.trim(); return [n.trim(), v.replace(/^([\d,]+(?:\.\d+)?)(?=\s|\/|$)/, (n) => money(n))]; });
  const byId = (id) => (id === 'studio' ? studioPhoto() : (M.photos.find((p) => p.id === id) || {}).pic) || null;
  const afterId = () => (M.after && M.after !== M.main && byId(M.after) ? M.after : (M.photos.find((p) => p.id !== M.main) || {}).id || '');
  const tagOf = (d) => (d.deal === 'For sale' ? '#2563eb' : d.deal === 'For rent' ? '#0e9f6e' : '#f59e0b');
  function photoCard(d, o, c) {
    const showsFacts = E.TOOL_PARTS[c.key].chips, price = c.head || ['srentry', 'beforeafter'].includes(c.key) ? '' : money(d.price), loc = d.place.trim();
    return { tool: c.key, size: M.size2, photo: pics()[0], photo2: c.key === 'beforeafter' ? byId(afterId()) : null, thumbs: [],
      tag: biz().deal ? (c.key === 'listing' ? d.deal.toUpperCase() : '') : o.tag, tagColor: biz().deal ? tagOf(d) : '#f59e0b',
      kicker: c.key === 'listing' ? (loc && `📍 ${loc}`) : c.key === 'justlisted' ? [loc, d.deal].filter(Boolean).join(' · ') : o.kicker,
      title: c.head ? o.head : d.title || biz().title, chips: c.offer ? o.chips.split('\n') : showsFacts ? [...facts(d, true), ...extras(d)].map((x) => x[1]).slice(0, 6) : [],
      price, unit: price ? (biz().deal ? (RENT(d) ? '/ month' : '') : d.per) : '', line: o.line,
      rows: c.rowsHint ? priceRows(o.rows) : c.key === 'srentry' ? [...facts(d), ...extras(d)].slice(0, 5) : [],
      calendar: { from: o.from, booked: o.booked }, stamp: c.key === 'justlisted' ? 'Just listed' : c.key === 'sold' ? (RENT(d) ? 'Rented' : 'Sold') : '', stampColor: c.stampColor || '#dc2626', fit: M.whole ? 'fit' : M.whole === false || c.key === 'beforeafter' ? 'fill' : 'auto' };
  }

  const money = (t) => { const s = String(t || '').trim(), n = Number(s.replace(/,/g, '')); return s && Number.isFinite(n) ? E.peso(n) : s; };
  const number = (t) => { const s = String(t || '').replace(/[^\d.]/g, ''), n = Number(s); return s && Number.isFinite(n) ? n : null; };
  const profile = () => E.profileByKey(M.type);
  const START = { kicker: '', title: '', line: '', price: '', details: '', cta: '' };
  const NAMES = { retail: 'Your product', property: 'Your property', resort: 'Your room or package', service: 'Your service', industrial: 'Your product', project: 'Your project', art: 'Title of the work', sculpture: 'Title of the work' };
  const nameless = () => NAMES[M.type] || NAMES.retail;
  function words() {
    if (!M.words[M.type]) {
      const demo = A.isDemo(), item = { id: '', src: 'p', code: '', title: demo ? nameless() : A.title() || nameless(), sub: demo ? '' : A.subtitle(), cat: '', price: null, unit: '', photos: [], details: [], inclusions: [], guests: null, hours: null, schedule: '', stay: null };
      const w = { ...START, ...profile().words(item, storeName()) };
      // Shops fills these from the shop's records; here nothing is promised that the person did not type
      if (M.type === 'resort' || M.type === 'retail') w.details = '';
      w.price = '';
      if (M.typed) { w.title = M.typed.title; w.price = M.typed.price; }   // another kind of business, same product
      M.words[M.type] = w;
    }
    return M.words[M.type];
  }
  const seasonNow = () => E.SEASONS.find((s) => s.key === M.season) || E.SEASONS[0];
  function seasonWords() { const s = seasonNow(); return M.sWords[s.key] ??= { kicker: s.kicker, headline: s.headline, sub: s.sub, button: 'Message us' }; }

  // Until the person adds a photo, each kind of business shows a sample that suits it (samples/, credits in samples/credits.html)
  const SAMPLES = { property: 'house', resort: 'resort', service: 'aircon', industrial: 'machine', project: 'living', art: 'painting', sculpture: 'sculpture' };
  const samples = {};
  function sample() {
    if (!A.isDemo() || M.kind === 'season') return null;
    const k = M.kind === 'scene' ? (M.scene.three ? 'sculpture-cut' : 'painting') : M.type === 'retail' ? (M.kind === 'specs' && cardNow().key === 'rates' ? 'coffee' : '') : SAMPLES[M.type];
    if (!k) return null;
    if (!samples[k]) {
      const s = samples[k] = { pic: null }, img = new Image();
      img.onload = () => { s.pic = img; if (open && !working) { changed(); build(); } };
      img.onerror = () => { delete samples[k]; };      // offline: the photo from the Photo tab stays
      img.src = `samples/${k}.${k === 'sculpture-cut' ? 'webp' : 'jpg'}`;
    }
    return samples[k].pic;
  }
  let clean = null;
  const studioPhoto = () => sample() || (clean ??= A.cleanPhoto());
  function pics() {
    const all = [{ id: 'studio', pic: studioPhoto() }, ...M.photos];
    const main = all.find((p) => p.id === M.main) || all[0];
    return [main, ...all.filter((p) => p !== main && p.id !== 'studio')].map((p) => p.pic).slice(0, 3);
  }
  // a tile with the store's first letters, where a layout keeps a place for the logo
  function tile() {
    const c = document.createElement('canvas'); c.width = c.height = 200;
    const g = c.getContext('2d'); g.fillStyle = brand().color; g.fillRect(0, 0, 200, 200);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 92px "Bricolage Grotesque"';
    g.fillText(storeName().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toUpperCase()).join(''), 100, 106);
    return c;
  }

  // ---------- Make a scene: a work of art in a room, at its real size (the drawing and the rooms are from Shops) ----------
  const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const SCENE_SIZES = { room: { w: 1600, h: 1200 }, square: { w: 1080, h: 1080 }, post: { w: 1080, h: 1350 } };
  const corners = new WeakMap(), masks = new WeakMap(), roomPics = {};
  let artDone = new WeakMap(), hung = null, sceneNote = null, setNote = null;
  const isSample = (pic) => !!pic && pic === sample();
  const MOST = 20;                             // works in one room: more than this is heavy for a phone
  const isSet = () => !M.scene.three && M.scene.works.length > 1;
  const workNow = () => M.scene.works[M.scene.now] || M.scene.works[M.scene.now = 0];
  const picOf = (w) => w.pic || scenePic();
  const scenePic = () => (M.main === 'studio' ? sample() || A.photo() : byId(M.main));
  function cornersOf(pic) { if (!corners.has(pic)) corners.set(pic, isSample(pic) ? FULL : E.findCorners(pic)); return corners.get(pic); }
  /** The work's own shape: width over height. */
  function shapeOf(pic) {
    if (M.scene.three) return 1;
    const p = cornersOf(pic).map(([x, y]) => [x * pic.width, y * pic.height]), d = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
    return Math.min(8, Math.max(1 / 8, (d(0, 1) + d(3, 2)) / Math.max(1, d(0, 3) + d(1, 2))));
  }
  /** Its size in cm. Until it is typed, a usual size is used (side: its long side) and no size is written on the picture. */
  function sceneCm(pic, own = workNow(), side = 90) {
    const s = M.scene, r = shapeOf(pic), w = s.three ? null : number(own.w) || null, h = number(s.three ? s.h : own.h) || null;
    if (s.three) return { w: h || 45, h: h || 45, typed: !!h, r };
    if (w && h) return { w, h, typed: true, r };
    if (w || h) return { w: w || h * r, h: h || w / r, typed: false, r };
    return { w: r >= 1 ? side : side * r, h: r >= 1 ? side / r : side, typed: false, r };
  }
  /** The sizes of a whole set: works with no size typed are as big as the typed ones, or smaller when that is what fits the wall. */
  function setCm() {
    const s = M.scene, all = (side) => s.works.map((w) => sceneCm(picOf(w), w, side)), first = all(60), known = first.filter((c) => c.typed);
    if (known.length === first.length) return first;
    const high = roomKey() === 'gallery' ? 160 : 105;   // free wall above the bench, or above a sofa, in cm
    let side = known.length ? Math.round(known.reduce((t, c) => t + Math.max(c.w, c.h), 0) / known.length) : 60;
    for (; side > 20; side -= 5) { const c = all(side), p = E.arrangeSet(c, s.layout, s.gap); if (p.w <= 300 && p.h <= high) return c; }
    return all(20);
  }
  /** The work alone: straightened (flat), or cut out (sculpture). null while the cut-out is being made. */
  function workOf(pic, cm) {
    const s = M.scene, n = s.works.length, long = n < 3 ? 1400 : n < 7 ? 900 : 600, key = s.three ? '3d' : JSON.stringify([cornersOf(pic), cm.w / cm.h, long]), done = artDone.get(pic);
    if (done && done.key === key) return done.art;
    let art;
    if (!s.three) art = E.straighten(pic, cornersOf(pic), cm.w, cm.h, long);
    else if (isSample(pic)) art = pic;            // this sample is already cut out
    else {
      const mask = (M.main === 'studio' && A.cutMask()) || masks.get(pic);
      if (mask === 'wait') return null;
      if (!mask) {
        masks.set(pic, 'wait');
        A.mask(pic).catch(() => 'none').then((m) => { masks.set(pic, m); if (open && M.kind === 'scene') { changed(); if (m === 'none') say('The background could not be removed. Remove it in Cutout first.'); } });
        return null;
      }
      art = mask === 'none' ? pic : E.cutOut(pic, mask, 50);
    }
    artDone.set(pic, { key, art }); return art;
  }
  const roomKey = () => M.scene.room[M.scene.three];
  function roomNow() {
    const s = M.scene, k = roomKey();
    if (k === 'own') return { b: { id: 'own', scene: s.three ? 'plinth' : 'living', w: s.own.width, h: s.own.height, ppcm: s.own.width / s.wall, cx: 0.5, cy: s.three ? 0.75 : 0.55, light: 0 }, pic: s.own };
    if (!roomPics[k]) {
      const r = roomPics[k] = { pic: null }, img = new Image();
      img.onload = () => { r.pic = img; if (open && M.kind === 'scene') changed(); };
      img.onerror = () => { delete roomPics[k]; if (open && M.kind === 'scene') say('This room could not be loaded. Check your connection, then tap it again.'); };
      img.src = `../rooms/${k}.jpg`;
    }
    return { b: E.DEFAULT_ROOMS.find((x) => x.id === k), pic: roomPics[k].pic };
  }
  const offset = () => M.scene.off[`${M.scene.three}${roomKey()}`] ??= { x: 0, y: 0 };
  function sceneJob() {
    const s = M.scene, z = SCENE_SIZES[s.size], set = isSet() && setCm(), pic = s.three ? scenePic() : picOf(workNow()), cm = set ? set[s.now] : sceneCm(pic), r = roomNow(), art = workOf(pic, cm), o = offset();
    const name = `artwork-${roomKey() === 'own' ? 'in-my-room' : (E.SCENES.find((x) => x.key === roomKey()) || {}).label}`;
    if (sceneNote) sceneNote.textContent = !s.three && cm.typed && Math.abs(Math.log(cm.w / cm.h / cm.r)) > 0.2 ? 'This size has a different shape from the photo, so the work looks stretched. Check the numbers, or straighten the photo below.'
      : cm.typed ? 'The work is shown at its real size next to the furniture.' : set ? 'Type the real size of each one, so the set is not shown too big or too small.' : 'Type the real size, so the work is not shown too big or too small.';
    if (!r.pic || !art) return { w: z.w, h: z.h, name, still: (g) => { g.fillStyle = '#1e293b'; g.fillRect(0, 0, z.w, z.h); g.fillStyle = '#e2e8f0'; g.textAlign = 'center'; g.font = '600 42px Inter, sans-serif'; g.fillText(r.pic ? 'Cutting out the work…' : 'Opening the room…', z.w / 2, z.h / 2); }, wait: true };
    const k = Math.max(z.w / r.pic.width, z.h / r.pic.height), half = z.w / (r.pic.width * k) / 2, cut = r.b.rx0 != null && r.b.rx0 < 0.5 - half;   // the sofa's size is left out when the sofa is cut off
    const b = { ...r.b, cx: r.b.cx + o.x, cy: r.b.cy + o.y, ...(cut ? { rx0: null } : {}) };
    if (set) {
      const works = s.works.map((w, i) => ({ art: workOf(picOf(w), set[i]), w: set[i].w, h: set[i].h, dx: w.dx, dy: w.dy, typed: set[i].typed }));
      return { w: z.w, h: z.h, name: `${name}-set-of-${works.length}`, still: (g) => {
        hung = E.drawSetOnBackdrop(r.pic, b, works, { frame: s.frame, layout: s.layout, gap: s.gap, sizes: s.sizes, sizeText: s.size === 'room' ? 1.3 : 1.9 }, g.canvas);
        if (setNote) setNote.textContent = hung.k < 0.99 ? 'The set is too big for this picture, so all of it is drawn smaller than real. Try another arrangement or room.' : hung.over ? 'The set comes down over the furniture. Try another arrangement, drag it, or use the Gallery wall.' : 'Everything is drawn at the same scale as the room.';
      }, mark: (g) => {   // on the screen only: which one the arrows and the finger move
        if (!s.one || !hung || !hung.rects[s.now]) return;
        const q = hung.rects[s.now]; g.save(); g.setLineDash([14, 9]); g.lineWidth = 5; g.strokeStyle = '#f59e0b'; g.strokeRect(q.x - 5, q.y - 5, q.w + 10, q.h + 10); g.restore();
      } };
    }
    return { w: z.w, h: z.h, name, still: (g) => E.drawOnBackdrop(r.pic, b, art, cm.w, cm.h, { scenes: [], wall: null, frame: s.frame, dx: 0, dy: 0, sizes: s.sizes && cm.typed, sizeText: s.size === 'room' ? 1.3 : 1.9 }, !s.three, g.canvas) };
  }
  /** Move the work by a part of the picture: one of a set, or everything together. */
  function nudge(dx, dy) {
    const { b, pic } = roomNow(); if (!pic) return;
    if (isSet() && M.scene.one) {
      const q = hung && hung.rects[M.scene.now], w = workNow(), Z = SCENE_SIZES[M.scene.size]; if (!q) return;
      const inside = (v, at, len, full) => Math.max(-at - len / 2, Math.min(full - at - len / 2, v)), mx = inside(dx * Z.w, q.x, q.w, Z.w), my = inside(dy * Z.h, q.y, q.h, Z.h);   // its middle stays in the picture
      w.dx += mx / hung.u; w.dy += my / hung.u; q.x += mx; q.y += my; changed(); return;
    }
    const z = SCENE_SIZES[M.scene.size], k = Math.max(z.w / pic.width, z.h / pic.height), o = offset(), keepIn = (v, c, half) => Math.min(0.5 + half - c, Math.max(0.5 - half - c, v));
    o.x = keepIn(o.x + dx * z.w / (pic.width * k), b.cx, z.w / (pic.width * k) / 2); o.y = keepIn(o.y + dy * z.h / (pic.height * k), b.cy, z.h / (pic.height * k) / 2);
    changed();
  }
  let grab = null;
  canvas.addEventListener('pointerdown', (e) => { if (M.kind !== 'scene' || working) return;
    grab = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId);
    if (isSet() && M.scene.one && hung) {   // the one under the finger
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * canvas.width, y = (e.clientY - r.top) / r.height * canvas.height;
      for (let i = hung.rects.length - 1; i >= 0; i--) { const q = hung.rects[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { if (i !== M.scene.now) { M.scene.now = i; changed(); build(); } break; } }
    }
  });
  canvas.addEventListener('pointermove', (e) => { if (!grab) return; const r = canvas.getBoundingClientRect(); nudge((e.clientX - grab[0]) / r.width, (e.clientY - grab[1]) / r.height); grab = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { grab = null; });

  /** Hang more paintings: several photos can be picked at once. The first one takes the place of the sample. */
  async function addWorks(input) {
    const files = [...input.files], s = M.scene; input.value = ''; let bad = 0, left = 0;
    for (const f of files) {
      const first = A.isDemo() && M.main === 'studio' && s.works.find((w) => !w.pic);
      if (!first && s.works.length >= MOST) { left++; continue; }
      try {
        const c = await opened(f, s.works.length + files.length > 4 ? 1000 : 1600);
        if (!first) { s.works.push({ pic: c, w: '', h: '', dx: 0, dy: 0 }); s.now = s.works.length - 1; }
        else if (M.photos.length < 2) { const id = `p${Date.now()}`; M.photos.push({ id, pic: c }); M.main = id; }   // also there for the cards and posts
        else first.pic = c;
      } catch { bad++; }
    }
    if (!files.length) return;
    changed(); build();
    if (bad) say(bad === 1 ? 'One photo could not be opened. Use JPG or PNG.' : `${bad} photos could not be opened. Use JPG or PNG.`);
    else if (left) say(`One room holds up to ${MOST} paintings, so ${left} ${left === 1 ? 'photo was' : 'photos were'} left out.`);
  }
  function removeWork() {
    const s = M.scene, w = workNow();
    if (!w.pic && M.main !== 'studio') { M.photos = M.photos.filter((p) => p.id !== M.main); M.main = 'studio'; }
    s.works = s.works.filter((x) => x !== w); if (!s.works.length) s.works = [{ pic: null, w: '', h: '', dx: 0, dy: 0 }];
    s.now = Math.min(s.now, s.works.length - 1); if (s.works.length < 2) s.one = false;
    changed(); build();
  }
  const unmove = () => M.scene.works.forEach((w) => { w.dx = w.dy = 0; });   // back to the arrangement
  function worksSection() {
    const s = M.scene, n = s.works.length, input = el('input', { type: 'file', accept: 'image/*', multiple: true, className: 'mk-hide', id: 'make-photo', onchange: () => addWorks(input) });
    const swap = (d) => { const i = s.now, j = i + d; if (j < 0 || j >= n) return; [s.works[i], s.works[j]] = [s.works[j], s.works[i]]; s.now = j; unmove(); changed(); build(); };
    const b = (text, fn, off) => el('button', { className: 'mk-btn', type: 'button', text, onclick: fn, disabled: !!off });
    return section(n > 1 ? `Paintings (${n})` : 'Painting',
      el('div', { className: 'mk-photos' }, ...s.works.map((w, i) => thumbOf(picOf(w), `Painting ${i + 1}`, i === s.now, () => { s.now = i; }, n > 1 && i + 1)),
        n < MOST && el('label', { className: 'mk-add' }, '+ Add paintings', input)),
      el('div', { className: 'mk-row', style: 'margin-top:8px' }, n > 1 && b('← Earlier', () => swap(-1), !s.now), n > 1 && b('Later →', () => swap(1), s.now === n - 1), (n > 1 || workNow().pic || M.main !== 'studio') && b('Remove', removeWork)),
      el('p', { className: 'mk-note', text: showsSample() ? 'This is a sample painting. Add your own: one, or a set of 2, 3, 4 or more at once.' : n > 1 ? 'Tap a painting to change its size, order or corners.' : 'For a set, add 2, 3, 4 or more. You can pick several photos at once.' }));
  }
  function arrangeSection() {
    const s = M.scene, n = s.works.length, gapText = () => `Space between: ${s.gap} cm`, t = el('span', { text: gapText() }), slide = el('input', { type: 'range', min: 0, max: 40, step: 1, value: s.gap, oninput: () => { s.gap = +slide.value; t.textContent = gapText(); changed(); } });
    setNote = el('p', { className: 'mk-note' });
    return section('Arrange the set', el('div', { className: 'mk-row' }, ...E.SET_LAYOUTS.filter(([k]) => n > 2 || k === 'row' || k === 'stack').map(([k, l]) => chip(l, s.layout === k || (n < 3 && k === 'row' && s.layout !== 'stack'), () => { s.layout = k; unmove(); changed(); build(); }))),
      el('label', { className: 'f', style: 'margin-top:12px' }, t, slide),
      el('p', { className: 'mk-note', style: 'margin-bottom:7px', text: 'Drag on the picture to move:' }), el('div', { className: 'mk-row' }, chip('The whole set', !s.one, () => { s.one = false; changed(); build(); }), chip('One painting', s.one, () => { s.one = true; changed(); build(); })), setNote);
  }
  async function addRoom(input) {
    const f = input.files[0]; input.value = ''; if (!f) return;
    try { const s = M.scene; s.own = await opened(f, 2000); s.room[s.three] = 'own'; s.off = { ...s.off, trueown: undefined, falseown: undefined }; s.size = s.own.height > s.own.width ? 'post' : 'room'; changed(); build(); }
    catch { say('That photo could not be opened. Use a JPG or PNG.'); }
  }
  function roomSection() {
    const s = M.scene, set = (k) => { s.room[s.three] = k; changed(); build(); };
    const tileOf = (k, label, pic) => { const b = el('button', { className: 'mk-room', type: 'button', onclick: () => { if (!working) { A.haptic(8); set(k); } } }, pic, label); b.setAttribute('aria-pressed', String(roomKey() === k)); return b; };
    const input = el('input', { type: 'file', accept: 'image/*', className: 'mk-hide', id: 'make-room', onchange: () => addRoom(input) });
    let mine = null;
    if (s.own) { mine = document.createElement('canvas'); mine.width = 168; mine.height = 126; const k = Math.max(168 / s.own.width, 126 / s.own.height); mine.getContext('2d').drawImage(s.own, (168 - s.own.width * k) / 2, (126 - s.own.height * k) / 2, s.own.width * k, s.own.height * k); }
    const slide = el('input', { type: 'range', min: 100, max: 1000, step: 10, value: s.wall, oninput: () => { s.wall = +slide.value; wide.textContent = wallText(); changed(); } }), wallText = () => `The wall in the photo is about ${s.wall} cm wide`, wide = el('span', { text: wallText() });
    return section('Room', el('div', { className: 'mk-row' },
      ...E.SCENES.filter((x) => (s.three ? x.key === 'plinth' : x.flat)).map((x) => tileOf(x.key, x.key === 'plinth' ? 'Plinth' : x.label, el('img', { src: `samples/rooms/${x.key}.jpg`, alt: '' }))),
      mine && tileOf('own', 'My photo', mine), el('label', { className: 'mk-room' }, el('span', { text: '+' }), s.own ? 'Change photo' : 'Add my photo', input)),
      roomKey() === 'own' ? el('label', { className: 'f', style: 'margin-top:12px' }, wide, slide) : null,
      el('p', { className: 'mk-note', text: roomKey() === 'own' ? 'Slide until the work looks the right size next to the things in the photo. The photo stays on this device.' : 'You can add a photo of your own wall, gallery or shop. A photo taken straight from the front looks best.' }));
  }
  /** The photo with four dots to drag onto the corners of the work. */
  function straightenSection(pic) {
    const c = el('canvas', { className: 'mk-corners' }), k = Math.min(1, 800 / pic.width); c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Corners of the work');
    const paint = () => {
      const g = c.getContext('2d'), p = cornersOf(pic).map(([x, y]) => [x * c.width, y * c.height]), line = () => { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
      g.drawImage(pic, 0, 0, c.width, c.height); g.fillStyle = 'rgba(2,6,23,.6)'; g.beginPath(); g.rect(0, 0, c.width, c.height); line(); g.fill('evenodd');
      g.strokeStyle = '#f59e0b'; g.lineWidth = 4; g.beginPath(); line(); g.stroke();
      for (const [x, y] of p) { g.beginPath(); g.arc(x, y, c.width / 28, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.stroke(); }
    };
    let held = -1;
    const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((v) => Math.max(0, Math.min(1, v))); };
    const put = (v) => { corners.set(pic, v); paint(); changed(); };
    c.addEventListener('pointerdown', (e) => { const p = at(e), d = cornersOf(pic).map(([x, y]) => Math.hypot(x - p[0], y - p[1])); held = d.indexOf(Math.min(...d)); c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => { if (held >= 0) { const p = at(e); put(cornersOf(pic).map((x, i) => (i === held ? p : x))); } });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { held = -1; });
    paint();
    const box = el('details', { open: !!M.scene.fix, ontoggle: () => { M.scene.fix = box.open; } }, el('summary', { text: 'Straighten the photo' }), el('p', { className: 'mk-note', style: 'margin:0 0 8px', text: 'Drag the four dots onto the corners of the work.' }), c,
      el('div', { className: 'mk-row', style: 'margin-top:8px' }, el('button', { className: 'mk-btn', type: 'button', text: 'Find the edges', onclick: () => put(E.findCorners(pic)) }), el('button', { className: 'mk-btn', type: 'button', text: 'Use the whole photo', onclick: () => put(FULL) })));
    return box;
  }
  function sceneSections() {
    const s = M.scene, w = workNow(), pic = s.three ? scenePic() : picOf(w), many = isSet(), pick = (o) => () => { Object.assign(s, o); changed(); build(); }, move = (t, label, x, y) => { const b = el('button', { className: 'mk-btn', type: 'button', text: t, onclick: () => nudge(x, y) }); b.setAttribute('aria-label', label); return b; };
    sceneNote = el('p', { className: 'mk-note' }); setNote = null;
    return [section('The work is a', el('div', { className: 'mk-row' }, chip('🖼 Paintings, prints or photos', !s.three, pick({ three: false })), chip('🗿 Sculpture', s.three, pick({ three: true })))),
      s.three ? photoSection() : worksSection(), many && arrangeSection(), roomSection(),
      section(many ? `Real size of painting ${s.now + 1}` : 'Real size of the work', el('div', { className: 'mk-two' }, !s.three && field('Width in cm', w.w, (v) => { w.w = v; }, { money: true, placeholder: 'e.g. 90' }), field('Height in cm', s.three ? s.h : w.h, (v) => { (s.three ? s : w).h = v; }, { money: true, placeholder: 'e.g. 60' })), sceneNote,
        many && el('button', { className: 'mk-btn', type: 'button', text: 'Use this size for all', style: 'margin:8px 0', onclick: () => { s.works.forEach((x) => { x.w = w.w; x.h = w.h; }); changed(); build(); } }),
        check('Show the size on the picture', s.sizes, (v) => { s.sizes = v; })),
      !s.three && pickPart('frame', 'Frame', E.FRAMES, s.frame, (k) => { s.frame = k; }),
      part('place', 'Place', many ? s.one ? `Move painting ${s.now + 1}` : 'Move the set' : 'Move the work', () => [el('div', { className: 'mk-row mk-arrows' }, move('←', 'Move left', -0.02, 0), move('→', 'Move right', 0.02, 0), move('↑', 'Move up', 0, -0.02), move('↓', 'Move down', 0, 0.02), el('button', { className: 'mk-btn', type: 'button', text: 'Reset', onclick: () => { Object.assign(offset(), { x: 0, y: 0 }); unmove(); changed(); } })), el('p', { className: 'mk-note', text: many ? 'Or drag on the picture.' : 'Or drag the work on the picture.' })]),
      pickPart('size', 'Size', [['room', 'Wide 4:3'], ['square', 'Square'], ['post', 'Post 4:5']], s.size, (k) => { s.size = k; }),
      !s.three && !isSample(pic) && straightenSection(pic)];
  }

  const moving = () => (M.kind === 'post' || M.kind === 'season') && M.out !== 'picture';
  /** Everything needed to draw what is on the screen: its size, the still, and the moving version. */
  function job() {
    if (M.kind === 'scene') return sceneJob();
    const b = brand(), logo = A.logo();
    if (M.kind === 'post') {
      const pr = profile(), w = { ...words() }; w.price = money(w.price);
      const card = { grow: true, w, pics: pics(), looks: M.looks, b: { name: storeName(), color: b.color, logo, link: '', contact: b.contact.trim(), font: E.DEFAULT_FONT } };
      const s = moving() ? E.SIZE.story : E.SIZE[M.size];
      return { w: s.w, h: s.h, still: (g) => E.drawCard(pr, g, card, s.w, s.h), vw: E.VIDEO.w, vh: E.VIDEO.h, secs: E.VIDEO.seconds, frame: (g, t) => E.videoFrame(pr, card, g, t, E.VIDEO.w), name: `${pr.key}-${w.title}` };
    }
    const B = { name: storeName(), tagline: b.tagline, contacts: b.contact, logo: logo || (storeName() ? tile() : null), theme: E.themeFor('brand', b.color), font: E.DEFAULT_FONT, link: '' };
    if (M.kind === 'season') {
      const s = E.SEASON_SIZES[M.sSize], card = { season: seasonNow(), size: M.sSize, ...seasonWords(), photo: M.sPhoto ? pics()[0] : null, showPhoto: M.sPhoto };
      return { w: s.w, h: s.h, still: (g) => E.drawSeason(g, B, card), vw: s.w, vh: s.h, secs: 10, frame: (g, t) => E.drawSeason(g, B, { ...card, t }), name: `${card.season.key}-${M.sSize}` };
    }
    const c = cardNow(), p = info(), nm = `${M.type}-${c.key}-${c.head ? '' : p.title}`;
    if (c.art) {
      const s = E.PHOTO_SIZES[M.size2];
      return { w: s.w, h: s.h, name: nm, still: (g) => E.drawArtLabel(g, { ...B, logo }, { size: M.size2, photo: pics()[0], artist: p.artist, title: p.title || 'Title of the work', year: p.year, lines: [...facts(p), ...extras(p)].map((x) => x[1]), price: money(p.price), status: p.status }) };
    }
    if (c.key !== 'sheet') { const s = E.PHOTO_SIZES[M.size2]; return { w: s.w, h: s.h, name: nm, still: (g) => E.drawPhotoCard(g, B, photoCard(p, own(), c)) }; }
    const s = E.SPECS_LAYOUTS[M.size2] || E.SPECS_LAYOUTS.portrait, price = p.ask ? null : number(p.price), sale = number(p.salePrice), on = p.saleOn && !p.ask && sale != null;
    const specs = [...(p.place.trim() && biz().place ? [['Location', p.place.trim()]] : []), ...facts(p), ...extras(p)].filter((x) => x[0]).map(([label, value]) => ({ label, value }));
    const card = { layout: E.SPECS_LAYOUTS[M.size2] ? M.size2 : 'portrait', item: { code: biz().deal ? `${p.deal}${RENT(p) ? ' · price per month' : ''}` : p.code, name: p.title || biz().title, price, specs, available: p.available, photo: pics()[0] }, price, ask: p.ask || price == null,
      sale: { on, price: sale, badge: price && sale < price ? `−${Math.round((1 - sale / price) * 100)}%` : '', note: p.saleNote }, ribbon: { on: !!p.ribbon.trim(), text: p.ribbon }, strip: { on: !!p.strip.trim(), text: p.strip } };
    return { w: s.w, h: s.h, still: (g) => E.drawSpecsCard(g, B, card), name: nm };
  }
  let raf = 0;
  function draw() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!open || playing || working) return;
      const j = job(); canvas.width = j.w; canvas.height = j.h; j.still(canvas.getContext('2d')); if (j.mark) j.mark(canvas.getContext('2d'));
      canvas.dataset.ready = '1';
    });
  }
  /** The picture is different now: an earlier video no longer matches it. */
  function changed() { stop(); asking = ''; M.made = null; clean = null; say(''); draw(); footer(); }

  // ---------- preview with music ----------
  function stop() {
    cancelAnimationFrame(playing); playing = 0;
    if (sound) { sound.pause(); URL.revokeObjectURL(sound.src); sound = null; }
  }
  const track = async () => (M.music === 'none' ? null : M.music === 'own' ? M.own : (await fetch(E.trackUrl(M.music))).blob());
  let turn = 0;
  async function preview() {
    if (working) return;
    if (playing) { stop(); draw(); footer(); return; }
    const j = job(), mine = ++turn; playing = -1; footer();
    if (M.out === 'video') {
      const a = new Audio(); sound = a;
      try { const f = await track(); if (sound !== a || mine !== turn) return; if (f) { a.src = URL.createObjectURL(f); a.volume = M.volume; await a.play(); } } catch { if (sound === a) say('The music could not be played.'); }
      if (sound !== a || mine !== turn) return;
    }
    canvas.width = j.vw; canvas.height = j.vh;
    const g = canvas.getContext('2d'), t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= j.secs) { stop(); draw(); footer(); return; }
      j.frame(g, t);
      if (sound) sound.volume = M.volume * Math.max(0, Math.min(1, (j.secs - t) / 0.8));
      playing = requestAnimationFrame(step);
    };
    playing = requestAnimationFrame(step); footer();
  }

  // ---------- making, saving, sharing ----------
  async function make() {
    if (working) return;
    stop(); say(''); const j = job(), what = M.out; working = true; M.made = null; footer(0);
    form.inert = true; kinds.inert = true; rail.inert = true;
    try {
      const at = (p) => footer(p);
      if (what === 'gif') M.made = await E.makeGif(j.frame, j.vw, j.vh, j.secs, at, 540);
      else {
        if (!await E.canMakeVideo(j.vw, j.vh)) throw new Error('video');
        const f = await track().catch(() => null), codec = await E.musicSupport();
        M.made = await E.makeVideo(j.frame, j.vw, j.vh, j.secs, at, f ? { file: f, volume: M.volume } : null);
        if (M.music !== 'none' && (!f || !codec)) say(codec ? 'The music could not be loaded, so this video is silent.' : 'This browser cannot add music, so this video is silent.');
      }
      if (!msg.textContent) say(`Ready: ${(M.made.size / 1e6).toFixed(1)} MB. Save or share it.`);
    } catch (e) {
      say(what === 'video' ? 'This browser could not make the video. Try Chrome, or choose GIF.' : 'The GIF could not be made on this device.');
    }
    working = false; form.inert = false; kinds.inert = false; rail.inert = false; draw(); footer();
  }
  function file(j) {
    const slug = (j.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picture').slice(0, 50);
    if (moving()) return Promise.resolve(M.made && new File([M.made], `${slug}.${M.out === 'gif' ? 'gif' : 'mp4'}`, { type: M.made.type }));
    const c = document.createElement('canvas'); c.width = j.w; c.height = j.h; j.still(c.getContext('2d'));
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(new File([b], `${slug}.png`, { type: 'image/png' })) : rej(new Error('blob'))), 'image/png'));
  }
  function download(f) {
    const a = el('a', { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    say('Saved to your downloads.');
  }
  async function save() { A.haptic(20); if (held('save')) return; try { const j = job(); if (j.wait) return say('One moment, the picture is not ready yet.'); const f = await file(j); if (f) download(f); } catch { say('It could not be saved. Try again.'); } }
  async function share() {
    A.haptic(20); if (held('share')) return;
    try {
      const j = job(); if (j.wait) return say('One moment, the picture is not ready yet.');
      const f = await file(j); if (!f) return;
      if (!navigator.canShare || !navigator.canShare({ files: [f] })) return download(f);
      await navigator.share({ files: [f] });
    } catch (e) { if (e.name !== 'AbortError') say('Share did not work. Use Save instead.'); }
  }
  function caption() {
    const c = brand().contact.trim(), end = (cta) => [cta, c].filter((x) => x && x.trim()).join(': ');
    let lines;
    if (M.kind === 'post') { const w = { ...words() }; w.price = money(w.price); lines = E.captionOf(w, c).split('\n').slice(0, -1).concat(end(w.cta)); }
    else if (M.kind === 'season') { const w = seasonWords(); lines = [w.headline, w.sub, '', end(w.button)]; }
    else {
      const c = cardNow(), p = info(), o = own(), pr = money(p.price), sl = c.key === 'sheet' && p.saleOn && !p.ask && E.peso(number(p.salePrice)), per = biz().deal ? (RENT(p) ? ' / month' : '') : p.per ? ` ${p.per}` : '';
      const about = c.head ? [] : [...facts(p, true), ...extras(p)].map(([k, v]) => `• ${biz().facts.some(([f, say]) => f === k && say !== plain) || !k || c.art ? v : `${k}: ${v}`}`);
      const price = c.head || ['srentry', 'beforeafter'].includes(c.key) || (c.art && p.status === 'sold') ? '' : c.key === 'sheet' && p.ask ? 'Ask for the price' : sl ? `${sl} (was ${pr})` : pr && pr + per;
      const status = c.key === 'justlisted' ? 'Just listed' : c.key === 'sold' ? (RENT(p) ? 'Rented!' : 'Sold!') : c.art && p.status !== 'available' ? p.status[0].toUpperCase() + p.status.slice(1) : biz().deal && !c.head ? p.deal : '';
      lines = [status, c.head ? o.head : c.art ? [p.title, p.year].filter(Boolean).join(', ') : p.title, c.art ? p.artist && `by ${p.artist}` : '', !c.head && biz().place && p.place ? `📍 ${p.place}` : '', price, sl ? p.saleNote : '', ...about,
        ...(c.rowsHint ? priceRows(o.rows).map(([a, v]) => `• ${a}${v ? `: ${v}` : ''}`) : []), ...(c.offer ? o.chips.split('\n').filter((x) => x.trim()).map((x) => `• ${x.trim()}`) : []), c.head || c.key === 'beforeafter' || c.key === 'srentry' ? o.line : '', '', end(c.key === 'sold' ? 'Message us' : biz().ask)];
    }
    return lines.filter((x, i, a) => (x && x.trim()) || (i && a[i - 1] && a[i - 1].trim())).join('\n').trim();
  }
  async function copy() { try { await navigator.clipboard.writeText(caption()); say('Caption copied. Paste it with your post.'); } catch { say('The caption could not be copied.'); } }

  /** The picture still shows the sample photo: said once more when it is about to be saved or shared. */
  const showsSample = () => A.isDemo() && M.main === 'studio' && !(M.kind === 'season' && !M.sPhoto) && !(M.kind === 'scene' && !M.scene.three && M.scene.works.every((w) => w.pic));
  let asking = '', sampleOk = false;
  function held(what) {
    if (M.kind === 'specs' && cardNow().key === 'beforeafter' && !byId(afterId())) { say('Add the after photo first.'); return true; }
    if (sampleOk || !showsSample()) return false;
    stop(); draw(); asking = what; say('This still shows the sample photo, not yours.'); footer(); return true;
  }
  const anyway = () => { const go = asking === 'share' ? share : save; asking = ''; sampleOk = true; say(''); footer(); go(); };
  function footer(p) {
    const mv = moving(), ready = !mv || !!M.made, b = (text, fn, cls, off) => el('button', { className: `mk-btn ${cls || ''}`, type: 'button', text, onclick: fn, disabled: !!off });
    if (asking && !working) return void foot.replaceChildren(b(asking === 'share' ? 'Share anyway' : 'Save anyway', anyway), b('Add my photo', () => form.querySelector('#make-photo').click(), 'mk-go'));
    foot.replaceChildren(...(working ? [b(`Making… ${Math.round((p || 0) * 100)}%`, null, 'mk-go', true)] : [
      mv && b(playing ? '■ Stop' : '▶ Preview', preview),
      mv && !ready && b(M.out === 'gif' ? 'Make the GIF' : 'Make the video', make, 'mk-go'),
      !mv && M.kind !== 'scene' && b('Copy caption', copy), ready && b('Share', share), ready && b('Save', save, 'mk-go')].filter(Boolean)));
  }

  // ---------- the form ----------
  async function opened(f, max) {
    const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close(); return c;
  }
  async function addPhoto(input, after) {
    const f = input.files[0]; input.value = ''; if (!f) return;
    try {
      const c = await opened(f, 1600), id = `p${Date.now()}`; M.photos.push({ id, pic: c }); if (after) M.after = id; else if (A.isDemo() && M.main === 'studio') M.main = id;
      changed(); build();
    } catch { say('That photo could not be opened. Use a JPG or PNG.'); }
  }
  /** A small picture to tap. */
  function thumbOf(pic, label, on, pick, n) {
    const c = document.createElement('canvas'); c.width = c.height = 124; const k = Math.max(124 / pic.width, 124 / pic.height), g = c.getContext('2d');
    g.drawImage(pic, (124 - pic.width * k) / 2, (124 - pic.height * k) / 2, pic.width * k, pic.height * k);
    const b = el('button', { className: 'mk-ph', type: 'button', onclick: () => { pick(); changed(); build(); } }, c, n && el('b', { text: String(n) }));
    b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', String(!!on)); return b;
  }
  function photoSection(pair) {
    const thumb = (p, label, now = M.main, pick = (id) => { M.main = id; }) => thumbOf(p.pic, label, now === p.id, () => pick(p.id));
    const input = el('input', { type: 'file', accept: 'image/*', className: 'mk-hide', id: 'make-photo', onchange: () => addPhoto(input) });
    const all = [{ id: 'studio', pic: studioPhoto() }, ...M.photos];
    const add2 = el('input', { type: 'file', accept: 'image/*', className: 'mk-hide', id: 'make-photo-after', onchange: () => addPhoto(add2, true) });
    const others = all.filter((p) => p.id !== M.main && !(p.id === 'studio' && A.isDemo()));
    return section(pair ? '1. Before photo (left)' : 'Photo',
      el('div', { className: 'mk-photos' }, thumb({ id: 'studio', pic: studioPhoto() }, 'Photo from Studio'), ...M.photos.map((p, i) => thumb(p, `Added photo ${i + 1}`)),
        M.photos.length < 2 && el('label', { className: 'mk-add' }, pair ? '+ Add the before photo' : '+ Add photo', input)),
      pair && el('h3', { text: '2. After photo (right)', style: 'margin-top:14px' }),
      pair && el('div', { className: 'mk-photos' }, ...others.map((p, i) => thumb(p, `After photo ${i + 1}`, afterId(), (id) => { M.after = id; })), M.photos.length < 2 && el('label', { className: afterId() ? 'mk-add' : 'mk-add is-next' }, '+ Add the after photo', add2)),
      M.main !== 'studio' && el('button', { className: 'mk-btn', type: 'button', text: 'Remove this photo', style: 'margin-top:8px', onclick: () => { M.photos = M.photos.filter((p) => p.id !== M.main); M.main = 'studio'; changed(); build(); } }),
      el('p', { className: 'mk-note', text: A.isDemo() && M.main === 'studio' ? 'This is a sample photo. Add your own before you post.' : pair ? 'Tap a photo to use it.' : M.kind === 'post' ? 'Tap the main photo. Extra photos appear in videos and some layouts.' : 'Tap the photo to use.' }));
  }
  /** The price list: a name and a price side by side, up to five lines (as many as the card draws). */
  function pricesEditor(o, eg) {
    const cell = (r, i, k) => { const b = el('input', { type: 'text', value: r[k], maxLength: k ? 24 : 40, placeholder: i ? '' : k ? eg[1] : `e.g. ${eg[0]}`, oninput: () => { r[k] = b.value; changed(); } }); b.setAttribute('aria-label', `${k ? 'Price' : 'Name'} ${i + 1}`); return b; };
    const off = (r, i) => { const b = el('button', { className: 'mk-btn', type: 'button', text: '×', onclick: () => { o.rows = o.rows.filter((x) => x !== r); changed(); build(); } }); b.setAttribute('aria-label', `Remove line ${i + 1}`); return b; };
    return el('div', { className: 'mk-prices' }, el('div', { className: 'mk-price' }, el('span', { text: 'Name' }), el('span', { text: 'Price' })),
      ...o.rows.map((r, i) => el('div', { className: 'mk-price' }, cell(r, i, 0), cell(r, i, 1), o.rows.length > 1 && off(r, i))),
      o.rows.length < 5 ? el('button', { className: 'mk-btn', type: 'button', text: '+ Add a line', onclick: () => { o.rows.push(['', '']); changed(); build(); const all = form.querySelectorAll('.mk-prices input'); all[all.length - 2].focus(); } }) : el('p', { className: 'mk-note', text: 'Five lines fit on the card.' }));
  }
  function musicKids() {
    const pick = (k) => { M.music = k; changed(); build(); };
    const input = el('input', { type: 'file', accept: 'audio/*', className: 'mk-hide', onchange: () => { if (input.files[0]) { M.own = input.files[0]; pick('own'); } } });
    const vol = el('input', { type: 'range', min: 0.1, max: 1, step: 0.1, value: M.volume, oninput: () => { M.volume = +vol.value; if (M.made) changed(); } });
    return [el('div', { className: 'mk-row' }, chip('None', M.music === 'none', () => pick('none')), ...E.TRACKS.map((t) => chip(t.label, M.music === t.key, () => pick(t.key))),
      el('label', { className: 'mk-add', style: 'height:40px' }, M.own ? 'Change my music' : 'My music', input), M.own && chip(M.own.name.slice(0, 22), M.music === 'own', () => pick('own'))),
      M.music !== 'none' && el('label', { className: 'f', style: 'margin-top:9px' }, 'Volume', vol),
      el('p', { className: 'mk-note', text: 'Tap Preview to hear it. Use your own music only if you have the right to.' })];
  }
  const LOOKS = [['warm', 'Warm tone'], ['vignette', 'Vignette'], ['gradient', 'Gradient'], ['shadow', 'Shadow']];
  const lookKids = () => [el('div', { className: 'mk-row mk-many' }, ...LOOKS.map(([k, l]) => chip(l, M.looks[k], () => { M.looks[k] = !M.looks[k]; changed(); build(); })))];
  /** A setting that is chosen once. On a wide screen it is a button beside the picture that opens and closes (one at a
      time) and shows what is chosen; elsewhere it stays in the form. */
  let folds = [];
  function part(key, title, now, kids) {
    if (!RAIL.matches) return section(title, ...kids());
    const on = M.fold === key, b = el('button', { className: 'mk-fold', type: 'button', onclick: () => { M.fold = on ? '' : key; build(); rail.querySelector(`[data-fold=${key}]`).focus(); } }, el('span', {}, el('small', { text: title }), now), el('i', { text: on ? '−' : '+' }));
    b.dataset.fold = key; b.setAttribute('aria-expanded', String(on));
    folds.push(el('div', { className: on ? 'mk-folder is-open' : 'mk-folder' }, b, on && el('div', { className: 'mk-fold-in' }, ...kids().filter(Boolean))));
    return null;
  }
  const chips = (list, now, set) => () => [el('div', { className: 'mk-row' }, ...list.map(([k, l]) => chip(l, now === k, () => { set(k); changed(); build(); })))];
  const nameOf = (list, k) => (list.find((x) => x[0] === k) || ['', ''])[1];
  const pickPart = (key, title, list, now, set) => part(key, title, nameOf(list, now), chips(list, now, set));
  const songName = () => (M.music === 'none' ? 'None' : M.music === 'own' ? 'My music' : (E.TRACKS.find((t) => t.key === M.music) || {}).label);
  RAIL.addEventListener('change', () => { if (open && !working) build(); });
  function movingSection() {
    const set = (k) => { M.out = k; changed(); build(); };
    const kids = [el('div', { className: 'mk-row' }, chip('Picture', M.out === 'picture', () => set('picture')), chip('Video · 10 s', M.out === 'video', () => set('video')), chip('GIF', M.out === 'gif', () => set('gif')))];
    if (M.out === 'gif') kids.push(el('p', { className: 'mk-note', text: 'A GIF has no sound. For Facebook, a video looks sharper.' }));
    const first = section('What to make', ...kids);
    return [first, M.out === 'video' && part('music', 'Music', songName(), musicKids)];
  }
  function brandSection() {
    const b = brand(), i = A.activeStore();
    const color = el('input', { type: 'color', className: 'mk-color', value: b.color, oninput: () => { b.color = color.value; keep(); changed(); } }); color.setAttribute('aria-label', 'Brand colour');
    return part('brand', 'Your brand', storeName() || 'Store name, contact, colour', () => [
      el('div', { className: 'mk-row', style: 'margin-bottom:10px' }, chip('No store', i < 0, () => { A.pickStore(-1); changed(); build(); }), ...A.stores().map((s, n) => chip(s.name || `Store ${n + 1}`, i === n, () => { A.pickStore(n); changed(); build(); }))),
      field('Store name', i < 0 ? b.name : A.stores()[i].name, (v) => { if (i < 0) { b.name = v; keep(); } else A.nameStore(v); }, { max: 24, placeholder: 'Your store' }),
      field('Contact shown on the picture', b.contact, (v) => { b.contact = v; keep(); }, { max: 60, placeholder: '0917 000 0000 or fb.com/yourstore' }),
      M.kind === 'specs' && !cardNow().art && field('Tagline', b.tagline, (v) => { b.tagline = v; keep(); }, { max: 60 }),
      (M.kind !== 'season') && el('label', { className: 'mk-sw' }, color, 'Brand colour'),
      el('p', { className: 'mk-note', text: i < 0 ? 'Pick a store to use its logo.' : A.logo() ? 'The logo comes from the Logo tab.' : 'This store has no logo yet. Add it in the Logo tab.' })]);
  }
  const kindKids = (note) => [el('div', { className: 'mk-row' }, ...E.PROFILES.map((p) => chip(`${p.icon} ${LABEL[p.key] || p.label}`, p.key === M.type, () => { M.type = p.key; keep(); changed(); build(); }))), note && el('p', { className: 'mk-note', text: note })];
  const kindSection = (note) => part('kind', 'Kind of business', `${profile().icon} ${LABEL[M.type] || profile().label}`, () => kindKids(note));
  function daysSection(o) {
    const days = E.calendarDays(o.from), from = el('input', { type: 'date', value: o.from, min: today(), onchange: () => { o.from = from.value || today(); changed(); build(); } });
    return section('Dates', el('label', { className: 'f' }, 'Start from', from), el('div', { className: 'mk-days' }, ...days.map((d) => {
      const past = d < o.from, on = o.booked.includes(d), b = chip(String(Number(d.slice(8))), on, () => { o.booked = on ? o.booked.filter((x) => x !== d) : [...o.booked, d]; changed(); build(); });
      b.disabled = past; b.setAttribute('aria-label', `${d}${on ? ', booked' : ''}`); return b; })), el('p', { className: 'mk-note', text: 'Tap the days that are booked. They are crossed out on the picture.' }));
  }
  function build() {
    kinds.replaceChildren(...[['post', 'Post & video'], ['season', 'Seasonal'], ['specs', 'Cards'], ['scene', 'Make a scene']].map(([k, l]) => chip(l, M.kind === k, () => {
      if (k === 'scene' && M.kind !== k && ['art', 'sculpture'].includes(M.type)) M.scene.three = M.type === 'sculpture';
      M.kind = k;
      changed(); build(); form.scrollTop = 0;
    })));
    const top = form.scrollTop, railTop = rail.scrollTop, out = [];
    folds = [];
    canvas.classList.toggle('mk-drag', M.kind === 'scene');
    if (M.kind === 'post') {
      const pr = profile(), w = words();
      out.push(kindSection(pr.note),
        photoSection(), ...movingSection(),
        M.out === 'picture' && pickPart('size', 'Size', [['post', 'Post 4:5'], ['story', 'Story 9:16']], M.size, (k) => { M.size = k; }),
        section('Words', ...['kicker', 'title', 'line', 'price', 'details', 'cta'].filter((k) => pr.labels[k]).map((k) => field(pr.labels[k], w[k], (v) => { w[k] = v; M.typed = { type: M.type, title: w.title, price: w.price }; }, k === 'details' ? { rows: 4 } : {}))),
        part('look', 'Look', LOOKS.filter(([k]) => M.looks[k]).map((x) => x[1]).join(', ') || 'Plain', lookKids));
    } else if (M.kind === 'season') {
      const w = seasonWords(), list = E.seasonsInOrder(today()).all;
      const pick = el('select', { onchange: () => { M.season = pick.value; changed(); build(); } }, ...list.map((s) => el('option', { value: s.key, text: s.label }))); pick.value = seasonNow().key;
      out.push(section('Occasion', el('label', { className: 'f' }, 'The next ones are on top', pick)),
        pickPart('size', 'Size', [['square', 'Square'], ['wide', 'Wide']], M.sSize, (k) => { M.sSize = k; }),
        ...movingSection(),
        section('Words', field('Small line on top', w.kicker, (v) => { w.kicker = v; }), field('Headline', w.headline, (v) => { w.headline = v; }), field('Line under it', w.sub, (v) => { w.sub = v; }), field('Button (blank = none)', w.button, (v) => { w.button = v; }),
          el('p', { className: 'mk-note', text: 'The words are examples. Check the discount and dates before you post.' })),
        section('', check('Show a photo', M.sPhoto, (v) => { M.sPhoto = v; }, true)), M.sPhoto && photoSection());
    } else if (M.kind === 'scene') {
      out.push(...sceneSections());
    } else {
      const p = info(), o = own(), c = cardNow(), b = biz(), sheet = c.key === 'sheet', sizes = sheet ? [['portrait', 'Portrait'], ['square', 'Square'], ['landscape', 'Landscape'], ['story', 'Story']] : [['portrait', 'Portrait'], ['square', 'Square'], ['story', 'Story']];
      if (!sizes.some(([k]) => k === M.size2)) M.size2 = 'portrait';
      const typed = () => { M.typed = { type: M.type, title: p.title, price: p.price }; };
      const about = !c.head && !c.rowsHint, priced = about && !['srentry', 'beforeafter'].includes(c.key), detailed = about && !['justlisted', 'beforeafter'].includes(c.key);
      out.push(kindSection(), section('Card', el('div', { className: 'mk-row' }, ...b.cards.map((x) => chip(x.label, x === c, () => { M.card[M.type] = x.key; changed(); build(); })), c.art && chip('Show it in a room', false, () => { M.scene.three = M.type === 'sculpture'; M.kind = 'scene'; changed(); build(); form.scrollTop = 0; }))),
        pickPart('size', 'Size', sizes, M.size2, (k) => { M.size2 = k; }),
        photoSection(c.key === 'beforeafter'),
        !sheet && !c.art && pickPart('shape', 'Photo shape', [[true, 'Show the whole photo'], [false, 'Fill the picture']], M.whole ?? c.key !== 'beforeafter', (k) => { M.whole = k; }),
        b.deal && section('This property is', el('div', { className: 'mk-row' }, ...['For sale', 'For rent', 'Pre-selling'].map((x) => chip(x, p.deal === x, () => { p.deal = x; changed(); build(); })))),
        section(c.art ? 'The work' : 'Words',
          c.head && field('Headline', o.head, (v) => { o.head = v; }), about && field(b.title, p.title, (v) => { p.title = v; typed(); }),
          c.art && el('div', { className: 'mk-two' }, field('Artist', p.artist, (v) => { p.artist = v; }), field('Year', p.year, (v) => { p.year = v; }, { max: 12 })),
          b.place && about && field('Location', p.place, (v) => { p.place = v; }, { placeholder: 'Santa Rosa, Laguna' }), sheet && b.code && field('Model or code', p.code, (v) => { p.code = v; }),
          !b.deal && !sheet && !c.art && field('Small heading (optional)', o.kicker, (v) => { o.kicker = v; }), ['room', 'package', 'svcpackage', 'srentry'].includes(c.key) && field('Label at the top right (optional)', o.tag, (v) => { o.tag = v; }, { max: 24 }),
          c.rowsHint && pricesEditor(o, c.rowsHint.split(' | ')),
          c.offer && field('What you offer, one per line', o.chips, (v) => { o.chips = v; }, { rows: 3, placeholder: 'Space planning\nFurniture and styling' }),
          E.TOOL_PARTS[c.key] && E.TOOL_PARTS[c.key].line && field('Line under it (optional)', o.line, (v) => { o.line = v; })),
        ['dates', 'booking'].includes(c.key) && daysSection(o),
        detailed && section('Details', el('p', { className: 'mk-note', style: 'margin:0 0 8px', text: 'Fill only what applies. Blank ones are not shown.' }), el('div', { className: 'mk-two' }, ...b.facts.map(([k]) => field(k, p.facts[k], (v) => { p.facts[k] = v; }, { placeholder: b.hints[k] ? `e.g. ${b.hints[k]}` : '' }))),
          field(c.art || E.TOOL_PARTS[c.key]?.chips ? 'More, one per line' : 'More, one per line (Label: value)', p.extra, (v) => { p.extra = v; }, { rows: 2 }), sheet && check('Show “Available”', p.available, (v) => { p.available = v; })),
        priced && section('Price', c.art && el('div', { className: 'mk-row', style: 'margin-bottom:9px' }, ...[['available', 'Available'], ['reserved', 'Reserved'], ['sold', 'Sold']].map(([k, l]) => chip(l, p.status === k, () => { p.status = k; changed(); build(); }))),
          !(sheet && p.ask) && !(c.art && p.status === 'sold') && field(RENT(p) && b.deal ? 'Rent per month' : c.art ? 'Price (or “Price on request”)' : 'Price', p.price, (v) => { p.price = v; typed(); }, sheet ? { money: true } : {}),
          !sheet && !b.deal && !c.art && field('Per (optional)', p.per, (v) => { p.per = v; }, { max: 20, placeholder: '/ night' }),
          sheet && check('Show “Ask for price” instead', p.ask, (v) => { p.ask = v; }, true),
          sheet && !p.ask && !b.deal && check('On sale', p.saleOn, (v) => { p.saleOn = v; }, true),
          sheet && !p.ask && !b.deal && p.saleOn && el('div', { className: 'mk-two' }, field('Sale price', p.salePrice, (v) => { p.salePrice = v; }, { money: true }), field('Note', p.saleNote, (v) => { p.saleNote = v; }, { max: 40, placeholder: 'Until Jan 15' }))),
        sheet && section('Extras (optional)', field('Promo ribbon', p.ribbon, (v) => { p.ribbon = v; }, { max: 50, placeholder: b.deal ? 'Bank financing accepted' : 'Buy 10, save 5%' }), field('Announcement strip', p.strip, (v) => { p.strip = v; }, { max: 70, placeholder: b.deal ? 'Open house this Saturday' : 'Free delivery within Bulacan' })));
    }
    if (M.kind !== 'scene') out.push(brandSection());
    if (moving()) out.push(section('', el('button', { className: 'mk-btn', type: 'button', text: 'Copy caption', onclick: copy })));
    form.replaceChildren(...out.filter(Boolean)); form.scrollTop = top; rail.replaceChildren(...folds); rail.scrollTop = railTop; page.classList.toggle('has-rail', !!folds.length);
  }
})();
