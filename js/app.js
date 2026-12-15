/* KnitWit UI. Vanilla JS, no build step. Data stays in this browser (localStorage). */
(function () {
  'use strict';
  const K = window.KnitWit;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STORE = 'knitwit.patterns.v1';
  const PREF = 'knitwit.prefs.v1';

  const prefs = Object.assign({ unit: 'in' }, safeJSON(localStorage.getItem(PREF)) || {});
  function safeJSON(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  const toIn = (v) => (prefs.unit === 'cm' ? v / 2.54 : v);
  const fromIn = (v) => (prefs.unit === 'cm' ? Math.round(v * 2.54 * 10) / 10 : Math.round(v * 10) / 10);

  // ---------- Toast ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2200);
  }

  // ---------- Storage ----------
  const loadAll = () => safeJSON(localStorage.getItem(STORE)) || [];
  function saveAll(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list)); return true; }
    catch (e) { toast('Browser storage is full. Delete or export some patterns.'); return false; }
  }
  function updateCount() { const n = loadAll().length; $('#savedCount').textContent = n ? n : ''; }

  // ---------- Tabs ----------
  function route() {
    const tab = (location.hash.replace('#', '') || 'create').split('/')[0];
    const valid = ['create', 'calc', 'saved'].includes(tab) ? tab : 'create';
    document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== 'view-' + valid));
    document.querySelectorAll('.tabs a').forEach((a) => a.setAttribute('aria-selected', a.dataset.tab === valid));
    if (valid === 'saved') renderSaved();
    if (valid === 'calc') calcRender();
  }
  window.addEventListener('hashchange', route);

  // ---------- Units ----------
  function applyUnits() {
    $('#unitToggle').textContent = prefs.unit;
    document.querySelectorAll('.u').forEach((e) => (e.textContent = prefs.unit));
    document.querySelectorAll('.u4').forEach((e) => (e.textContent = prefs.unit === 'cm' ? '10 cm' : '4 in'));
    document.querySelectorAll('.uy').forEach((e) => (e.textContent = prefs.unit === 'cm' ? 'm' : 'yd'));
  }
  $('#unitToggle').addEventListener('click', () => {
    const f = $('#calcForm');
    const conv = (name) => { const el = f.elements[name]; if (el.value) el.value = prefs.unit === 'in' ? Math.round(el.value * 2.54 * 10) / 10 : Math.round(el.value / 2.54 * 10) / 10; };
    ['width', 'height', 'swW', 'swH'].forEach(conv);
    ['swY', 'skeinYds'].forEach((nm) => { const y = f.elements[nm]; if (y.value) y.value = prefs.unit === 'in' ? Math.round(y.value * 0.9144 * 10) / 10 : Math.round(y.value / 0.9144 * 10) / 10; });
    prefs.unit = prefs.unit === 'in' ? 'cm' : 'in';
    localStorage.setItem(PREF, JSON.stringify(prefs));
    applyUnits(); calcRender();
    toast(prefs.unit === 'cm' ? 'Using centimetres' : 'Using inches');
  });

  // =====================================================================
  // CREATE: chat + guided questions
  // =====================================================================
  const chat = $('#chat');
  let S; // session
  function freshSession() {
    return { spec: {}, asked: new Set(), askAll: false, photo: null, palette: [], link: null, pending: null, savedId: null, progress: {}, name: '' };
  }

  function bubble(who, html) {
    const d = document.createElement('div');
    d.className = 'bubble ' + who; d.innerHTML = html; chat.appendChild(d);
    requestAnimationFrame(() => d.scrollIntoView({ behavior: 'smooth', block: 'end' }));
    return d;
  }
  const bot = (html) => bubble('bot', html);
  const me = (html) => bubble('me', html);

  function chips(container, options, onPick) {
    const wrap = document.createElement('div'); wrap.className = 'chips';
    options.forEach((o) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'chip' + (o.primary ? ' primary' : '');
      b.innerHTML = esc(o.label) + (o.sub ? `<small>${esc(o.sub)}</small>` : '');
      b.addEventListener('click', () => { if (wrap.dataset.used) return; wrap.dataset.used = '1'; wrap.querySelectorAll('.chip').forEach((c) => (c.disabled = true)); onPick(o); });
      wrap.appendChild(b);
    });
    container.appendChild(wrap);
    return wrap;
  }

  function greet() {
    chat.innerHTML = ''; $('#patternOut').innerHTML = '';
    S = freshSession();
    const b = bot(`<p><b>Hi! What would you like to knit?</b></p><p>Describe your idea below, paste a link to something you like, or add a photo. I’ll ask a few questions and write the pattern.</p>`);
    chips(b, [
      { label: 'A chunky purple ribbed hat', ex: 'A chunky purple ribbed hat' },
      { label: 'Baby blanket in DK cotton', ex: 'Baby blanket in DK cotton' },
      { label: 'Show me what I can make', ex: '' },
    ], (o) => { if (o.ex) handleInput(o.ex, null, null); else { me('Show me what I can make'); nextQuestion(); } });
  }

  // ---- Parsing user input ----
  function mergeParsed(p) {
    const s = S.spec;
    if (p.type && !s.type) s.type = p.type;
    if (p.weight != null && s.weight == null) s.weight = p.weight;
    if (p.stitch && !s.stitch) s.stitch = p.stitch;
    if (p.colors && p.colors.length) s.colors = [...new Set([...(s.colors || []), ...p.colors])];
    if (p.fiber && !s.fiber) s.fiber = p.fiber;
    if (p.slouch) s.slouch = true;
    if (p.sizeHint && !s.size) {
      const t = s.type;
      if (t === 'hat') s.size = p.sizeHint;
      else if (t === 'blanket' && p.sizeHint === 'baby') s.size = 'stroller';
      else if (t === 'scarf' && p.sizeHint === 'child') s.size = 'child';
    }
    if (p.cardiganAsked) S.cardigan = true;
    if (p.number && (p.type || s.type) === 'pillow' && !s.size) { s.size = '__custom'; s.custom = { w: p.number }; }
    if (p.fingerless) s.fingerless = true;
    ['neck', 'sleeve', 'length', 'construction', 'direction', 'skirtLen'].forEach((k) => { if (p[k] && !s[k]) s[k] = p[k]; });
    if (p.cardigan != null && s.cardigan == null) s.cardigan = p.cardigan;
    if (p.unsupported) S.unsupported = [...(S.unsupported || []), ...p.unsupported.filter((u) => !(S.unsupported || []).some((x) => x.asked === u.asked))];
  }

  // Ask the KnitWit AI server (if configured) to read the idea, link and photo.
  async function askAI(text, link, photo) {
    const base = (window.KNITWIT_AI_URL || '').replace(/\/$/, '');
    if (!base) return null;
    const body = { text };
    if (link) body.url = link;
    if (photo && photo.ai) body.image = { media_type: 'image/jpeg', data: photo.ai };
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 45000);
    try {
      const r = await fetch(base + '/interpret', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; } finally { clearTimeout(t); }
  }
  function fromAI(a) {
    const SW = window.KnitWitSweater;
    const p = { found: [] };
    const keys = ['type', 'weight', 'stitch', 'fiber', 'sizeHint', 'neck', 'construction', 'direction', 'cardigan', 'sleeve', 'length', 'skirtLen', 'fingerless'];
    keys.forEach((k) => { if (a[k] != null && a[k] !== '') p[k] = a[k]; });
    p.colors = (a.colors || []).map((c) => String(c).toLowerCase()).slice(0, 4);
    if (p.type) p.found.push(K.TYPES[p.type].name.toLowerCase());
    if (p.weight != null) p.found.push(`${K.WEIGHTS[p.weight].name.toLowerCase()} yarn`);
    if (p.stitch) p.found.push(K.STITCHES[p.stitch].name.toLowerCase());
    if (p.colors.length) p.found.push(p.colors.join(', '));
    if (p.fiber) p.found.push(p.fiber);
    if (p.construction) p.found.push(SW.CONSTRUCTIONS[p.construction].label.toLowerCase());
    if (p.neck) p.found.push(SW.NECKS[p.neck]);
    if (p.direction) p.found.push(p.direction === 'top' ? 'top-down' : 'bottom-up');
    if (p.cardigan) p.found.push('cardigan');
    if (p.sleeve) p.found.push(p.sleeve === 'long' ? 'long sleeves' : p.sleeve === 'short' ? 'short sleeves' : '3/4 sleeves');
    if (a.gaugeSts > 0) p.gauge = { sts: +a.gaugeSts, rows: +a.gaugeRows || 0 };
    if (a.notKnitting) p.unsupported = [{ asked: 'crochet', instead: 'a knitted version (KnitWit writes knitting patterns)' }];
    return p;
  }

  async function handleInput(text, link, photo) {
    text = (text || '').trim();
    let html = '';
    if (photo) html += `<img class="thumb" src="${photo.thumb}" alt="Your photo">`;
    if (link) html += `<p><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></p>`;
    if (text) html += `<p>${esc(text)}</p>`;
    if (!html) return;
    me(html);
    if (text) S.spec.idea = S.spec.idea ? S.spec.idea + ' · ' + text : text;
    if (photo) { S.photo = photo.thumb; S.palette = photo.palette; }
    if (link && K.parseLink(link)) { S.link = link; S.spec.reference = link; }

    const found = [];
    let linkNote = '', photoNote = '', aiNote = '';
    const ai = (window.KNITWIT_AI_URL && (link || photo || text.split(/\s+/).length > 3)) ? (() => { const b = bot('<p class="muted">Reading that…</p>'); return askAI(text, link, photo).then((r) => { b.remove(); return r; }); })() : null;
    const res = ai ? await ai : null;
    if (res && res.answers) {
      const p = fromAI(res.answers);
      if (p.gauge && !S.spec.gauge) S.spec.gauge = p.gauge;
      mergeParsed(p); found.push(...p.found);
      if (res.answers.summary) aiNote = `<p>${esc(res.answers.summary)}</p>`;
      if (link) linkNote = res.linkRead ? '' : `<p class="small muted">That page wouldn’t open for me, so I went by the link’s words. I’ve saved the link on your pattern.</p>`;
      if (photo) photoNote = `<p>Colours from your photo:</p><div class="palette">${photo.palette.map((c) => `<span style="background:${c}" title="${c}"></span>`).join('')}</div>`;
    } else {
      if (text) { const p = K.parseIdea(text); mergeParsed(p); found.push(...p.found); }
      if (link) {
        const lp = K.parseLink(link);
        if (lp) {
          mergeParsed(lp); found.push(...lp.found.filter((f) => !found.includes(f)));
          linkNote = `<p class="small muted">${window.KNITWIT_AI_URL ? 'My reader is offline right now, so' : 'I can’t open other websites from here, so'} I read the words in the link itself${lp.found.length ? '' : ' (nothing useful there)'}. I’ve saved the link on your pattern for reference.</p>`;
        } else linkNote = `<p class="small muted">That doesn’t look like a web address, so I skipped it.</p>`;
      }
      if (photo) photoNote = `<p>I pulled these colours from your photo:</p><div class="palette">${photo.palette.map((c) => `<span style="background:${c}" title="${c}"></span>`).join('')}</div>
        <p class="small muted">${window.KNITWIT_AI_URL ? 'My reader is offline right now' : 'Picture reading isn’t switched on'}, so tell me what it is if I ask.</p>`;
    }
    const summary = found.length ? `${aiNote}<p>Got it. I picked up:</p><div class="found">${found.map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>` : (aiNote || (text && !link && !photo ? `<p>Thanks! I’ll ask a few questions to fill in the details.</p>` : ''));
    const before = (S.warned || 0);
    const newUns = (S.unsupported || []).slice(before);
    S.warned = (S.unsupported || []).length;
    const unsNote = newUns.length ? `<p><b>Straight answer: I can’t make all of that yet.</b></p><ul>${newUns.map((u) => `<li>You asked for ${esc(u.asked)}; I’d give you ${esc(u.instead)}.</li>`).join('')}</ul><p class="small muted">The rest of your pattern will still match what you asked for. Stop here if that’s a dealbreaker.</p>` : '';
    if (summary || linkNote || photoNote || unsNote) bot(summary + photoNote + linkNote + unsNote);
    if (S.pending) S.pending = null;
    setTimeout(nextQuestion, 250);
  }

  // ---- Questions ----
  const W = K.WEIGHTS;
  const typeOpts = () => Object.entries(K.TYPES).map(([k, t]) => ({ label: t.name, sub: `${K.SKILL[t.skill]} · ${t.blurb}`, value: k }));
  const PJ = window.KnitWitProjects.TYPES;
  const sizeSets = { hat: K.HAT_SIZES, scarf: K.SCARF_SIZES, cowl: K.COWL_SIZES, blanket: K.BLANKET_SIZES, shawl: K.SHAWL_SIZES, sweater: K.SWEATER_SIZES, vest: K.SWEATER_SIZES, tank: K.SWEATER_SIZES, dress: K.SWEATER_SIZES };
  Object.entries(PJ).forEach(([k, v]) => { if (v.sizes) sizeSets[k] = v.sizes; });
  const garment = (t) => ['sweater', 'vest', 'tank', 'dress'].includes(t);
  const ALL_FLAT = ['garter', 'seed', 'stockinette', 'rib1', 'rib2', 'cable', 'lace', 'eyelet', 'bobble', 'twisted', 'brioche', 'stripes', 'fairisle'];
  const WEAR = ['stockinette', 'seed', 'cable', 'lace', 'twisted', 'bobble', 'stripes', 'fairisle'];
  const HANDS_FEET = ['stockinette', 'twisted', 'cable', 'stripes', 'fairisle'];
  const stitchSets = {
    washcloth: ['garter', 'seed'], scarf: ALL_FLAT, cowl: ['rib2', 'rib1', 'seed', 'garter', 'stockinette', 'cable', 'lace', 'twisted', 'brioche', 'stripes', 'fairisle'],
    hat: ['stockinette', 'rib2', 'rib1', 'seed', 'cable', 'twisted', 'bobble', 'lace', 'stripes', 'fairisle'], blanket: ['garter', 'seed', 'stockinette', 'rib2', 'cable', 'lace', 'eyelet', 'bobble', 'stripes'],
    shawl: ['garter', 'stockinette', 'eyelet'], pillow: ['stockinette', 'seed', 'garter', 'rib2', 'cable', 'bobble', 'stripes', 'fairisle'], bag: ['garter', 'seed', 'stockinette', 'stripes'],
    sweater: WEAR, vest: WEAR, tank: ['stockinette', 'seed', 'lace', 'eyelet', 'stripes'], dress: ['stockinette', 'seed', 'lace', 'cable', 'stripes', 'fairisle'], skirt: ['stockinette', 'seed', 'lace', 'cable', 'stripes'],
    mittens: HANDS_FEET, gloves: ['stockinette', 'twisted', 'stripes'], socks: HANDS_FEET, slippers: ['stockinette', 'stripes', 'fairisle'], tam: ['stockinette', 'fairisle', 'stripes', 'twisted'],
  };
  const stitchSub = { garter: 'Bumpy, squishy, lies flat', seed: 'Pebbly texture, lies flat', rib1: 'Stretchy columns', rib2: 'Stretchy, bold columns', stockinette: 'Smooth V’s',
    cable: 'Twisted ropes; uses a cable needle', lace: 'Wavy scallops with holes (feather and fan)', eyelet: 'Rows of little holes', bobble: 'Raised dots', twisted: 'Crisp rib, twisted stitches',
    brioche: 'Thick, squishy, reversible', stripes: 'Two colours, 4-row stripes', fairisle: 'Two-colour diamond motif' };
  // Pick the nearest allowed stitch when an idea asks for one this item doesn't offer.
  function fitStitch() {
    const s = S.spec, set = stitchSets[s.type];
    if (!s.stitch || !set || set.includes(s.stitch)) return;
    const near = { lace: 'eyelet', eyelet: 'lace', brioche: 'rib2', twisted: 'rib1', bobble: 'seed', fairisle: 'stripes', rib1: 'rib2', rib2: 'rib1' }[s.stitch];
    s.stitch = set.includes(near) ? near : undefined;
  }

  const customFields = {
    hat: [['head', 'Head around']], scarf: [['w', 'Width'], ['l', 'Length']], cowl: [['c', 'Around'], ['h', 'Height']],
    blanket: [['w', 'Width'], ['l', 'Length']], washcloth: [['w', 'Side']], shawl: [['wing', 'Wingspan']], sweater: [['chest', 'Chest (body)']],
    vest: [['chest', 'Chest (body)']], tank: [['chest', 'Chest (body)']], dress: [['chest', 'Chest (body)']],
  };
  Object.entries(PJ).forEach(([k, v]) => { if (v.custom) customFields[k] = v.custom; });

  function questions() {
    const s = S.spec;
    const q = [];
    q.push({ key: 'type', ask: 'What are you making?', opts: typeOpts });
    if (s.type && s.type !== 'washcloth') q.push({ key: 'size', ask: garment(s.type) ? 'What size? Pick by the chest measurement of the person who will wear it (sizes run from a 2-year-old to adult 3XL).' : 'What size?',
      opts: () => [...Object.entries(sizeSets[s.type] || {}).map(([k, v]) => ({ label: v.label, sub: sizeSub(s.type, v), value: k })), ...(customFields[s.type] ? [{ label: 'Custom measurements', value: '__custom' }] : [])] });
    if (s.type === 'skirt' || s.type === 'dress') q.push({ key: 'skirtLen', ask: 'How long?', opts: () => [{ label: 'Mini', value: 'mini' }, { label: 'Knee', value: 'knee' }, { label: 'Midi', value: 'midi' }, { label: 'Maxi', value: 'maxi' }] });
    if (s.type === 'dress') q.push({ key: 'sleeve', ask: 'Sleeves?', opts: () => [{ label: 'Short', value: 'short' }, { label: '3/4', value: 'three' }, { label: 'Long', value: 'long' }] });
    if (s.type === 'vest' || s.type === 'dress') q.push({ key: 'neck', ask: 'Which neckline?', opts: () => [{ label: 'Crew neck', value: 'crew' }, { label: 'V-neck', value: 'v' }, { label: 'Scoop neck', value: 'scoop' }] });
    if (s.type === 'washcloth') q.push({ key: 'size', ask: 'How big?', opts: () => [{ label: 'Washcloth', sub: '8 in / 20 cm square', value: 'std' }, { label: 'Dishcloth', sub: '9 in / 23 cm square', value: 'dish', custom: { w: 9 } }, { label: 'Custom measurements', value: '__custom' }] });
    if (s.type === 'sweater') {
      const SW = window.KnitWitSweater;
      q.push({ key: 'construction', ask: 'How should the shoulders be built?', opts: () => Object.entries(SW.CONSTRUCTIONS).map(([k, v]) => ({ label: v.label, sub: v.sub, value: k })) });
      if (s.construction && SW.CONSTRUCTIONS[s.construction].dirs.length > 1) q.push({ key: 'direction', ask: 'Which direction do you want to knit?', opts: () => [{ label: 'Top-down', sub: 'Seamless; try it on as you go', value: 'top' }, { label: 'Bottom-up', sub: s.construction === 'raglan' || s.construction === 'yoke' ? 'In the round, joined at the yoke' : 'In pieces, then seamed', value: 'bottom' }] });
      q.push({ key: 'cardigan', ask: 'Pullover or cardigan?', opts: () => [{ label: 'Pullover', value: false }, { label: 'Cardigan', sub: 'Open front with button bands', value: true }] });
      q.push({ key: 'neck', ask: 'Which neckline?', opts: () => Object.entries(SW.NECKS).map(([k, v]) => ({ label: v, value: k })) });
      q.push({ key: 'fit', ask: 'How should it fit? (Ease is extra room added to the chest.)', opts: () => Object.entries(K.FITS).map(([k, v]) => ({ label: v.label, value: k })) });
      q.push({ key: 'length', ask: 'Body length?', opts: () => Object.entries(K.LENGTHS).map(([k, v]) => ({ label: v.label, sub: `${v.under} in / ${K.cm(v.under)} cm from underarm`, value: k })) });
      q.push({ key: 'sleeve', ask: 'Sleeve length?', opts: () => Object.entries(K.SLEEVES).map(([k, v]) => ({ label: v.label, value: k })) });
    }
    q.push({ key: 'weight', ask: 'What yarn weight? It’s the number in the little skein symbol on the label.', opts: () => W.map((w) => ({ label: `${w.id} · ${w.name}`, sub: w.aka, value: w.id })).concat([{ label: 'Not sure', sub: 'Use worsted (4), the most common', value: 4 }, { label: 'I know my gauge', sub: 'Enter stitches and rows; I’ll work out the weight', value: '__custom', primary: true }]) });
    if (s.type && stitchSets[s.type]) q.push({ key: 'stitch', ask: s.type === 'hat' ? 'Stitch for the body of the hat? (The brim is always ribbed.)' : garment(s.type) || stitchSets[s.type] === HANDS_FEET ? 'Stitch pattern for the main fabric? (Ribbing and edges stay as they are.)' : 'Which stitch pattern?', opts: () => stitchSets[s.type].map((k) => ({ label: K.STITCHES[k].name, sub: stitchSub[k], value: k })) });
    q.push({ key: 'gauge', ask: 'Have you knit a gauge swatch with this yarn?', opts: () => { const w = K.weightBy(s.weight ?? 4); return [{ label: 'No, use the standard', sub: `${w.sts} sts × ${w.rows} rows per 4 in / 10 cm`, value: '__std', primary: true }, { label: 'Yes, enter my gauge', value: '__custom' }]; } });
    q.push({ key: 'skeinYds', ask: 'How much yarn is in one ball? (It’s on the label.) I’ll use it to count balls.', opts: () => { const w = K.weightBy(s.weight ?? 4); return [{ label: `Not sure (use ${w.skein} yd)`, value: w.skein, primary: true }, { label: 'Enter amount', value: '__custom' }]; } });
    return q;
  }
  function sizeSub(type, v) {
    const u = (x) => `${x} in / ${K.cm(x)} cm`;
    if (type === 'hat' || v.head) return `Head ${u(v.head)}`;
    if (type === 'cowl') return `${u(v.c)} around`;
    if (type === 'shawl') return `${u(v.wing)} wingspan`;
    if (garment(type)) return '';
    if (v.hand) return `Hand ${u(v.hand)} around`;
    if (v.foot) return `Foot ${u(v.foot)} around, ${u(v.len)} long`;
    if (v.waist || v.h || v.w == null) return '';
    if (v.l == null) return `${u(v.w)}${v.h ? ' × ' + v.h + ' in' : ''}`;
    return `${v.w} × ${v.l} in`;
  }

  function nextQuestion() {
    fitStitch();
    const qs = questions();
    const q = qs.find((x) => S.askAll ? !S.asked.has(x.key) : (S.spec[x.key] == null && !S.asked.has(x.key)));
    if (!q) return finish();
    S.pending = q;
    const b = bot(`<p>${esc(q.ask)}</p>`);
    const opts = q.opts();
    chips(b, opts, (o) => answer(q, o, b));
  }

  function answer(q, o, b) {
    if (o.value === '__custom') return askCustom(q, b, o);
    S.asked.add(q.key);
    me(esc(o.label));
    if (q.key === 'gauge') { S.spec.gauge = null; }
    else if (q.key === 'size') { S.spec.size = o.value; S.spec.custom = o.custom || null; }
    else if (q.key === 'type') { if (S.spec.type !== o.value) { S.spec.size = undefined; S.spec.custom = null;  } S.spec.type = o.value; }
    else S.spec[q.key] = o.value;
    S.pending = null;
    setTimeout(nextQuestion, 200);
  }

  function askCustom(q, b, o) {
    const form = document.createElement('form'); form.className = 'inline-form';
    let fields;
    if (q.key === 'size') fields = customFields[S.spec.type].map(([k, l]) => [k, `${l} (${prefs.unit})`]);
    else if (q.key === 'gauge' || q.key === 'weight') fields = [['sts', `Stitches per ${prefs.unit === 'cm' ? '10 cm' : '4 in'}`], ['rows', `Rows per ${prefs.unit === 'cm' ? '10 cm' : '4 in'}`]];
    else fields = [['yds', prefs.unit === 'cm' ? 'Metres per ball' : 'Yards per ball']];
    form.innerHTML = fields.map(([k, l]) => `<label>${esc(l)}<input name="${k}" type="number" inputmode="decimal" step="0.1" min="0.1" required></label>`).join('') + '<button class="chip primary" type="submit">OK</button>';
    b.appendChild(form);
    form.elements[0].focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(fields.map(([k]) => [k, parseFloat(form.elements[k].value)]));
      form.querySelectorAll('input,button').forEach((x) => (x.disabled = true));
      S.asked.add(q.key);
      if (q.key === 'size') {
        const c = {}; Object.entries(v).forEach(([k, x]) => (c[k] = toIn(x)));
        if (S.spec.type === 'hat') c.height = Math.min(10, Math.max(6, c.head * 0.4));
        S.spec.size = '__custom'; S.spec.custom = c;
        me(fields.map(([k, l]) => `${esc(l.split(' (')[0])}: ${v[k]} ${prefs.unit}`).join('<br>'));
      } else if (q.key === 'gauge' || q.key === 'weight') {
        S.spec.gauge = { sts: v.sts, rows: v.rows };
        if (q.key === 'weight') { S.spec.weight = K.weightForGauge(v.sts); S.asked.add('gauge'); }
        me(`${v.sts} sts × ${v.rows} rows per ${prefs.unit === 'cm' ? '10 cm' : '4 in'}`);
        if (q.key === 'weight') { const w = K.weightBy(S.spec.weight); bot(`<p>That’s ${esc(w.name)} weight (CYC ${w.id}, ${esc(w.aka)}). I’ll use your exact gauge for every number.</p>`); }
      } else {
        S.spec.skeinYds = prefs.unit === 'cm' ? Math.round(v.yds / 0.9144) : v.yds;
        me(`${v.yds} ${prefs.unit === 'cm' ? 'm' : 'yd'} per ball`);
      }
      S.pending = null; setTimeout(nextQuestion, 200);
    });
  }

  function finish() {
    S.askAll = false;
    if (S.spec.weight == null) S.spec.weight = 4;
    bot('<p><b>Your pattern is ready.</b> Give it a name and tap Save to keep it. Tick steps off as you knit.</p>');
    renderPattern($('#patternOut'), S);
  }

  // ---- Composer ----
  const msg = $('#msg');
  let draftLink = null, draftPhoto = null;
  function autoGrow() { msg.style.height = 'auto'; msg.style.height = Math.min(140, msg.scrollHeight) + 'px'; }
  msg.addEventListener('input', autoGrow);
  msg.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#sendBtn').addEventListener('click', send);
  function send() {
    let text = msg.value.trim();
    // A bare URL typed in the box counts as a link.
    const m = text.match(/https?:\/\/\S+/);
    if (m && !draftLink) { draftLink = m[0]; text = text.replace(m[0], '').trim(); }
    if (!text && !draftLink && !draftPhoto) { msg.focus(); return; }
    if (!S || $('#patternOut').innerHTML) { // start a new idea after a finished pattern
      if ($('#patternOut').innerHTML) { const keep = { text, draftLink, draftPhoto }; greet(); text = keep.text; draftLink = keep.draftLink; draftPhoto = keep.draftPhoto; }
    }
    handleInput(text, draftLink, draftPhoto);
    msg.value = ''; msg.placeholder = 'Describe your idea…'; autoGrow(); draftLink = null; draftPhoto = null; renderAttach();
  }
  $('#linkBtn').addEventListener('click', () => {
    // No pop-up: put https:// in the box; send() picks up any URL typed there.
    if (!/https?:\/\//.test(msg.value)) msg.value = (msg.value ? msg.value.trim() + ' ' : '') + 'https://';
    msg.placeholder = 'Paste a link…';
    msg.focus(); msg.setSelectionRange(msg.value.length, msg.value.length); autoGrow();
  });
  $('#photoInput').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { draftPhoto = await readPhoto(f); renderAttach(); msg.focus(); }
    catch (err) { toast('Couldn’t read that image.'); }
  });
  function renderAttach() {
    const el = $('#attachPreview');
    if (!draftLink && !draftPhoto) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = (draftPhoto ? `<img src="${draftPhoto.thumb}" alt="">` : '') + `<span>${draftPhoto ? 'Photo added' : ''}${draftPhoto && draftLink ? ' · ' : ''}${draftLink ? esc(draftLink) : ''}</span><button type="button" aria-label="Remove">×</button>`;
    el.querySelector('button').onclick = () => { draftLink = null; draftPhoto = null; renderAttach(); };
    if (!msg.value) msg.placeholder = 'Add a few words (optional)';
  }

  // Photo: thumbnail + dominant colours in the browser. A 1024px copy goes to the AI server only if one is configured.
  function readPhoto(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 240, r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, c.width, c.height);
        const thumb = c.toDataURL('image/jpeg', 0.72);
        const big = document.createElement('canvas'); const rb = Math.min(1, 1024 / Math.max(img.width, img.height));
        big.width = Math.round(img.width * rb); big.height = Math.round(img.height * rb); big.getContext('2d').drawImage(img, 0, 0, big.width, big.height);
        const ai = big.toDataURL('image/jpeg', 0.82).split(',')[1];
        const s = document.createElement('canvas'); s.width = 48; s.height = 48;
        const sx = s.getContext('2d'); sx.drawImage(img, 0, 0, 48, 48);
        const d = sx.getImageData(0, 0, 48, 48).data;
        const buckets = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
          const b = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; buckets.set(key, b);
        }
        const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map((b) => [b.r / b.n, b.g / b.n, b.b / b.n]);
        const picks = [];
        for (const c1 of sorted) { if (picks.every((p) => Math.hypot(p[0] - c1[0], p[1] - c1[1], p[2] - c1[2]) > 60)) picks.push(c1); if (picks.length === 5) break; }
        const hex = picks.map((p) => '#' + p.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''));
        URL.revokeObjectURL(url);
        resolve({ thumb, palette: hex, ai });
      };
      img.onerror = reject; img.src = url;
    });
  }

  // =====================================================================
  // Pattern view
  // =====================================================================
  const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
  function defaultName(p) {
    const col = (p.colors || []).find((c) => !['striped', 'stripes', 'rainbow'].includes(c));
    return titleCase([col, p.stitchName && p.type !== 'sweater' ? p.stitchName.replace(/ \(.*\)/, '') : '', p.typeName].filter(Boolean).join(' '));
  }

  function renderPattern(host, sess) {
    const p = K.generate(sess.spec);
    const name = sess.name || defaultName(p);
    const metric = prefs.unit === 'cm';
    const yarnLine = metric ? `${p.yarn.meters} m (${p.yarn.yards} yd)` : `${p.yarn.yards} yd (${p.yarn.meters} m)`;
    const notions = ['Stitch markers', 'Tapestry needle for weaving in ends', ...(p.type === 'sweater' ? ['Waste yarn for holding stitches', '16 in (40 cm) and 32 in (80 cm) circular needles plus DPNs or a long circular for magic loop'] : []),
      ...(p.type === 'hat' ? ['16 in (40 cm) circular needle and double-pointed needles (or magic loop)'] : [])];
    let n = 0;
    const sections = p.sections.map((sec) => `<h3>${esc(sec.h)}</h3><ul class="steps">${sec.steps.map((st) => {
      const id = 's' + (n++); const done = sess.progress[id];
      const sub = /^\s{2}/.test(st);
      return `<li class="${sub ? 'sub' : ''}${done ? ' done' : ''}"><input type="checkbox" data-step="${id}" ${done ? 'checked' : ''} aria-label="Mark step done"><span>${esc(st.trim())}</span></li>`;
    }).join('')}</ul>`).join('');

    host.innerHTML = `<article class="card pattern">
      <div class="title-row"><input id="pName" value="${esc(name)}" aria-label="Pattern name" maxlength="80"></div>
      <div class="meta"><span class="tag">${esc(p.typeName)}</span><span class="tag">Skill: ${esc(p.skill)}</span><span class="tag">${esc(p.weight.name)} yarn</span>${p.stitchName ? `<span class="tag">${esc(p.stitchName)}</span>` : ''}${p.fiber ? `<span class="tag">${esc(p.fiber)}</span>` : ''}</div>
      ${p.idea ? `<p class="muted">“${esc(p.idea)}”</p>` : ''}
      ${sess.photo || sess.palette.length ? `<div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">${sess.photo ? `<img src="${sess.photo}" alt="Reference photo" style="width:84px;height:84px;object-fit:cover;border-radius:12px">` : ''}${sess.palette.length ? `<div><div class="small muted">Colours from your photo</div><div class="palette">${sess.palette.map((c) => `<span style="background:${c}" title="${c}"></span>`).join('')}</div></div>` : ''}</div>` : ''}
      ${p.reference ? `<p class="small">Reference: <a href="${esc(p.reference)}" target="_blank" rel="noopener">${esc(p.reference)}</a></p>` : ''}
      <div class="facts">
        <dl>
          <dt>Finished size</dt><dd>${esc(p.finished)}</dd>
          <dt>Yarn</dt><dd><b>${yarnLine}</b> of ${esc(p.yarnLine)}${p.colors.length ? ` in ${esc(p.colors.join(', '))}` : ''}. About <b>${p.yarn.skeins} ball${p.yarn.skeins > 1 ? 's' : ''}</b> of ${p.yarn.skeinYds} yd. Includes about 12% extra.</dd>
          <dt>Needles</dt><dd>${esc(p.needles)}</dd>
          <dt>Gauge</dt><dd>${esc(p.gauge)}</dd>
          <dt>Notions</dt><dd>${notions.map(esc).join('; ')}</dd>
        </dl>
        <div class="schematic" aria-label="Schematic drawing">${schematic(p.schematic)}</div>
      </div>
      ${sections}
      ${charts(p, sess)}
      ${p.notes.length ? `<h3>Notes</h3><ul class="notes">${p.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <h3>Abbreviations</h3>
      <ul class="abbr">${p.abbreviations.map((a) => `<li><b>${esc(a.k)}</b> ${esc(a.v)}</li>`).join('')}</ul>
      <div class="row-actions no-print">
        <button class="btn" id="pSave" type="button">${sess.savedId ? 'Save changes' : 'Save pattern'}</button>
        <button class="btn ghost" id="pPrint" type="button">Print / PDF</button>
        <button class="btn ghost" id="pEdit" type="button">Change answers</button>
        <button class="btn ghost" id="pNew" type="button">New pattern</button>
      </div>
    </article>`;
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });

    host.querySelectorAll('[data-step]').forEach((cb) => cb.addEventListener('change', () => {
      sess.progress[cb.dataset.step] = cb.checked; cb.closest('li').classList.toggle('done', cb.checked);
      if (sess.savedId) persist(sess, true);
    }));
    $('#pName').addEventListener('input', (e) => (sess.name = e.target.value));
    $('#pSave').onclick = () => { sess.name = $('#pName').value.trim() || defaultName(p); persist(sess); $('#pSave').textContent = 'Saved ✓'; };
    $('#pPrint').onclick = () => window.print();
    $('#pNew').onclick = () => { location.hash = '#create'; greet(); window.scrollTo(0, 0); };
    $('#pEdit').onclick = () => {
      host.innerHTML = ''; S = sess; S.asked = new Set(); S.askAll = true;
      bot('<p>Sure. Let’s go through the answers again; pick the same option to keep it.</p>');
      nextQuestion();
    };
  }

  function persist(sess, quiet) {
    const list = loadAll();
    const now = new Date().toISOString();
    const rec = { id: sess.savedId || 'p' + Date.now().toString(36), name: sess.name, spec: sess.spec, photo: sess.photo, palette: sess.palette, progress: sess.progress, updated: now };
    const i = list.findIndex((x) => x.id === rec.id);
    if (i >= 0) { rec.created = list[i].created; list[i] = rec; } else { rec.created = now; list.unshift(rec); }
    if (saveAll(list)) { sess.savedId = rec.id; updateCount(); if (!quiet) toast('Saved to My patterns'); }
  }

  // ---------- Schematic SVG ----------
  // ---- Knitting charts (CYC-style symbols) ----
  const COLOR_HEX = { red: '#C62828', orange: '#EF6C00', yellow: '#F9C80E', green: '#2E7D32', blue: '#1565C0', purple: '#6D28D9', violet: '#7C3AED', lavender: '#B79CED', lilac: '#C8A2C8', plum: '#7B2D5F',
    pink: '#EC6FA0', magenta: '#C2185B', brown: '#6D4C41', tan: '#C8A27A', beige: '#E3D3B5', cream: '#F5EFE0', ivory: '#FBF7EA', white: '#FFFFFF', black: '#1E1E1E', grey: '#8A8A8A', gray: '#8A8A8A',
    charcoal: '#3A3A3A', navy: '#1A2A5A', teal: '#00796B', turquoise: '#26A69A', mustard: '#D4A017', rust: '#B7472A', burgundy: '#7B1E2B', maroon: '#6A1B24', olive: '#6B7A2A', sage: '#9CAF88',
    mint: '#A8E6CF', coral: '#FF7F6B', gold: '#D4AF37', silver: '#B8BCC2', oatmeal: '#D9CBB0' };
  function chartColours(p, sess) {
    const named = (p.colors || []).map((c) => COLOR_HEX[c]).filter(Boolean);
    const list = [...named, ...(sess.palette || [])];
    return [list[0] || '#6D28D9', list[1] || '#F5EFE0'];
  }
  const INK = '#1E1530';
  function sym(t, x, y, c, w = 1, cols) {
    const cx = x + c / 2, cy = y + c / 2, r = c;
    switch (t) {
      case 'p': return `<circle cx="${cx}" cy="${cy}" r="${c * 0.14}" fill="${INK}"/>`;
      case 'yo': return `<circle cx="${cx}" cy="${cy}" r="${c * 0.28}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
      case 'k2tog': return `<line x1="${x + r * .2}" y1="${y + r * .8}" x2="${x + r * .8}" y2="${y + r * .2}" stroke="${INK}" stroke-width="1.8"/>`;
      case 'ssk': return `<line x1="${x + r * .2}" y1="${y + r * .2}" x2="${x + r * .8}" y2="${y + r * .8}" stroke="${INK}" stroke-width="1.8"/>`;
      case 'cdd': return `<polyline points="${x + r * .2},${y + r * .8} ${cx},${y + r * .2} ${x + r * .8},${y + r * .8}" fill="none" stroke="${INK}" stroke-width="1.6"/><line x1="${cx}" y1="${y + r * .2}" x2="${cx}" y2="${y + r * .85}" stroke="${INK}" stroke-width="1.6"/>`;
      case 'ktbl': return `<path d="M${x + r * .3} ${y + r * .85} L${x + r * .65} ${y + r * .3} A${r * .15} ${r * .15} 0 1 0 ${x + r * .35} ${y + r * .3} L${x + r * .7} ${y + r * .85}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
      case 'mb': return `<ellipse cx="${cx}" cy="${cy}" rx="${c * .34}" ry="${c * .28}" fill="${INK}"/>`;
      case 'sl1yo': return `<polyline points="${x + r * .25},${y + r * .25} ${cx},${y + r * .8} ${x + r * .75},${y + r * .25}" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M${x + r * .2} ${y + r * .25} Q${cx} ${y - r * .05} ${x + r * .8} ${y + r * .25}" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
      case 'brk': return `<polyline points="${x + r * .25},${y + r * .5} ${cx},${y + r * .2} ${x + r * .75},${y + r * .5}" fill="none" stroke="${INK}" stroke-width="1.6"/><line x1="${cx}" y1="${y + r * .2}" x2="${cx}" y2="${y + r * .85}" stroke="${INK}" stroke-width="1.6"/>`;
      case 'brp': return `<polyline points="${x + r * .25},${y + r * .5} ${cx},${y + r * .8} ${x + r * .75},${y + r * .5}" fill="none" stroke="${INK}" stroke-width="1.6"/><line x1="${cx}" y1="${y + r * .15}" x2="${cx}" y2="${y + r * .8}" stroke="${INK}" stroke-width="1.6"/>`;
      case 'c4f': case 'c6f': case 'c4b': case 'c6b': {
        const W = c * w, front = t.endsWith('f');
        const back = front ? [x + W * .2, y + c * .9, x + W * .8, y + c * .1] : [x + W * .8, y + c * .9, x + W * .2, y + c * .1];
        const top = front ? [x + W * .8, y + c * .9, x + W * .2, y + c * .1] : [x + W * .2, y + c * .9, x + W * .8, y + c * .1];
        return `<line x1="${back[0]}" y1="${back[1]}" x2="${back[2]}" y2="${back[3]}" stroke="${INK}" stroke-width="2"/>` +
          `<line x1="${top[0]}" y1="${top[1]}" x2="${top[2]}" y2="${top[3]}" stroke="#fff" stroke-width="6"/><line x1="${top[0]}" y1="${top[1]}" x2="${top[2]}" y2="${top[3]}" stroke="${INK}" stroke-width="2"/>`;
      }
      default: return '';
    }
  }
  function cellFill(t, cols) { return t === 'no' ? '#D9D6DE' : t === 'A' ? cols[0] : t === 'B' ? cols[1] : '#fff'; }
  function chartSVG(ch, cols) {
    const T = K.SL.T;
    const reps = ch.noTile ? 1 : ch.repeatW <= 8 ? Math.max(1, Math.floor(16 / ch.repeatW)) : 1;
    const edgeW = ch.edge ? ch.edge[0].reduce((a, t) => a + T[t].w, 0) : 0;
    const cols_n = edgeW + reps * ch.repeatW, rows_n = ch.rows.length;
    const c = Math.max(12, Math.min(22, Math.floor(420 / cols_n)));
    const L = 26, R = 26, Tp = 6, B = 22;
    const W = L + cols_n * c + R, H = Tp + rows_n * c + B;
    let g = '';
    ch.rows.forEach((row, i) => {
      const y = Tp + (rows_n - 1 - i) * c;
      const toks = [...(ch.edge ? ch.edge[i] : []), ...Array(reps).fill(row).flat()];
      let x = L;
      toks.forEach((t) => {
        const w = T[t].w;
        g += `<rect x="${x}" y="${y}" width="${c * w}" height="${c}" fill="${cellFill(t, cols)}" stroke="#B9B2C6" stroke-width=".8"/>`;
        g += sym(t, x, y, c, w, cols);
        x += c * w;
      });
      const n = i + 1, onLeft = ch.flat && n % 2 === 0;
      g += `<text x="${onLeft ? L - 5 : L + cols_n * c + 5}" y="${y + c * .7}" font-size="10" text-anchor="${onLeft ? 'end' : 'start'}" fill="${INK}">${n}</text>`;
    });
    // repeat box: rightmost repeat (where you start reading)
    const rx = L + edgeW * c + (reps - 1) * ch.repeatW * c;
    g += `<rect x="${rx}" y="${Tp}" width="${ch.repeatW * c}" height="${rows_n * c}" fill="none" stroke="#D32F2F" stroke-width="2.2"/>`;
    for (let k = 1; k <= ch.repeatW; k++) g += `<text x="${rx + (ch.repeatW - k) * c + c / 2}" y="${Tp + rows_n * c + 14}" font-size="9" text-anchor="middle" fill="#645B73">${k}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(ch.title)}" font-family="Atkinson Hyperlegible, sans-serif">${g}</svg>`;
  }
  function keyCell(t, cols) {
    const c = 18;
    return `<svg width="${c}" height="${c}" viewBox="0 0 ${c} ${c}" aria-hidden="true"><rect x=".5" y=".5" width="${c - 1}" height="${c - 1}" fill="${cellFill(t, cols)}" stroke="#B9B2C6"/>${sym(t, 0, 0, c, 1, cols).replace(/stroke-width="6"/g, 'stroke-width="3"')}</svg>`;
  }
  function charts(p, sess) {
    if (!p.charts || !p.charts.length) return '';
    const cols = chartColours(p, sess);
    const names = [p.colors[0] || 'main colour', p.colors[1] || 'contrast colour'];
    return `<h3>Charts</h3><p class="small muted">Read charts from the bottom up. ${p.worked === 'round' ? 'Every round is read right to left.' : 'Read right-side rows (odd numbers, on the right) from right to left, and wrong-side rows (even numbers, on the left) from left to right.'} The red box is one repeat. Each chart is also written out below it.</p>` +
      p.charts.map((ch) => `<figure class="chart">
        <figcaption><b>${esc(ch.title)}</b></figcaption>
        <div class="chart-wrap">${chartSVG(ch, cols)}</div>
        <ul class="chart-key">${ch.legend.map((l) => `<li>${keyCell(l.t, cols)}<span>${esc(l.t === 'A' ? `Colour A (${names[0]})` : l.t === 'B' ? `Colour B (${names[1]})` : l.label)}</span></li>`).join('')}</ul>
        <details open><summary>Chart written out</summary><ol class="chart-text">${ch.written.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></details>
      </figure>`).join('');
  }

  function schematic(sc) {
    const lab = (v) => `${Math.round(v * 10) / 10}″ / ${K.cm(v)} cm`;
    const box = 220, pad = 34;
    const txt = (x, y, t, a = 'middle', rot) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="11" fill="#4C1D95" font-family="Atkinson Hyperlegible, sans-serif"${rot ? ` transform="rotate(-90 ${x} ${y})"` : ''}>${t}</text>`;
    const fill = 'fill="#fff" stroke="#6D28D9" stroke-width="2"';
    if (sc.kind === 'rect' || sc.kind === 'tube') {
      const s = (box - pad) / Math.max(sc.w, sc.h); const w = sc.w * s, h = sc.h * s;
      const x = pad + (box - pad - w) / 2, y = 10 + (box - pad - h) / 2;
      let inner = sc.border ? `<rect x="${x + sc.border * s}" y="${y + sc.border * s}" width="${w - 2 * sc.border * s}" height="${h - 2 * sc.border * s}" fill="none" stroke="#D9CCF3" stroke-dasharray="4 3"/>` : '';
      if (sc.kind === 'tube') inner += `<ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="${Math.min(10, h / 6)}" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>`;
      return `<svg viewBox="0 0 ${box + 10} ${box + 10}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" ${fill}/>${inner}
        ${txt(x + w / 2, y + h + 18, (sc.kind === 'tube' ? 'around ' : '') + lab(sc.w))}${txt(x - 10, y + h / 2, lab(sc.h), 'middle', true)}</svg>`;
    }
    if (sc.kind === 'hat') {
      const s = (box - pad) / Math.max(sc.w / 2, sc.h); const w = (sc.w / 2) * s, h = sc.h * s;
      const x = pad + (box - pad - w) / 2, y = 10 + (box - pad - h) / 2, br = sc.brim * s;
      return `<svg viewBox="0 0 ${box + 10} ${box + 10}"><path d="M${x} ${y + h} V${y + h * 0.35} Q${x} ${y} ${x + w / 2} ${y} Q${x + w} ${y} ${x + w} ${y + h * 0.35} V${y + h} Z" ${fill}/>
        <rect x="${x}" y="${y + h - br}" width="${w}" height="${br}" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>
        ${txt(x + w / 2, y + h + 18, 'around ' + lab(sc.w))}${txt(x - 10, y + h / 2, lab(sc.h), 'middle', true)}</svg>`;
    }
    if (sc.kind === 'triangle') {
      const s = (box - 10) / sc.w; const w = sc.w * s, h = sc.h * s; const x = 10, y = 20;
      return `<svg viewBox="0 0 ${box + 10} ${h + 60}"><path d="M${x} ${y} H${x + w} L${x + w / 2} ${y + h} Z" ${fill}/>
        <line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="#D9CCF3" stroke-dasharray="4 3"/>
        ${txt(x + w / 2, y - 6, 'wingspan ' + lab(sc.w))}${txt(x + w / 2 + 6, y + h / 2, lab(sc.h), 'start')}</svg>`;
    }
    const simple = (w, h, path, labels) => `<svg viewBox="0 0 ${w} ${h}"><path d="${path}" ${fill} stroke-linejoin="round"/>${labels}</svg>`;
    if (sc.kind === 'mitten') {
      const fingers = sc.fingers ? [0, 1, 2, 3].map((i) => `<rect x="${62 + i * 24}" y="${i === 1 || i === 2 ? 14 : 24}" width="20" height="${i === 1 ? 60 : 52}" rx="10" ${fill}/>`).join('') : '';
      const body = sc.fingers ? 'M60 70 H160 V200 H60 Z' : 'M60 200 V60 Q60 15 110 15 Q160 15 160 60 V200 Z';
      return `<svg viewBox="0 0 230 240">${fingers}<path d="${body}" ${fill}/><path d="M60 ${sc.fingers ? 140 : 120} Q25 ${sc.fingers ? 120 : 100} 35 ${sc.fingers ? 95 : 80} Q50 ${sc.fingers ? 85 : 70} 60 ${sc.fingers ? 100 : 85}" ${fill}/><rect x="60" y="170" width="100" height="30" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>${txt(110, 222, 'hand ' + lab(sc.w * 2) + ' around')}</svg>`;
    }
    if (sc.kind === 'sock') return simple(240, 230, 'M70 10 H130 V140 Q130 160 150 165 H205 Q225 165 225 185 Q225 205 205 205 H90 Q70 205 70 180 Z', `<rect x="70" y="10" width="60" height="22" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>${txt(100, 224, 'foot ' + lab(sc.foot) + ' long')}`);
    if (sc.kind === 'tam') return simple(240, 150, 'M20 70 Q120 -10 220 70 Q120 95 20 70 Z', `<path d="M70 90 Q120 100 170 90 V105 Q120 115 70 105 Z" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>${txt(120, 135, 'about ' + lab(sc.w) + ' across')}`);
    if (sc.kind === 'bag') return simple(240, 240, 'M40 90 H200 L190 215 H50 Z', `<path d="M80 90 Q80 20 120 20 Q160 20 160 90" fill="none" stroke="#6D28D9" stroke-width="6"/>${txt(120, 234, lab(sc.w) + ' wide')}`);
    if (sc.kind === 'skirt') return simple(240, 250, 'M80 15 H160 L215 220 H25 Z', `<rect x="80" y="15" width="80" height="18" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>${txt(120, 242, lab(sc.h) + ' long')}`);
    if (sc.kind === 'toy') return `<svg viewBox="0 0 220 240"><circle cx="110" cy="62" r="42" ${fill}/><circle cx="76" cy="26" r="14" ${fill}/><circle cx="144" cy="26" r="14" ${fill}/><ellipse cx="110" cy="150" rx="48" ry="58" ${fill}/><rect x="44" y="110" width="22" height="60" rx="11" ${fill}/><rect x="154" y="110" width="22" height="60" rx="11" ${fill}/><rect x="72" y="190" width="26" height="40" rx="12" ${fill}/><rect x="122" y="190" width="26" height="40" rx="12" ${fill}/><circle cx="96" cy="56" r="3" fill="#1E1530"/><circle cx="124" cy="56" r="3" fill="#1E1530"/></svg>`;
    if (sc.kind === 'vest') {
      const neckD = sc.neck === 'v' ? 'L120 95' : sc.neck === 'scoop' ? 'Q120 85' : 'Q120 50';
      return `<svg viewBox="0 0 240 250"><path d="M${sc.tank ? 95 : 80} 15 L45 30 Q${sc.tank ? 75 : 65} 70 45 105 V225 H195 V105 Q${sc.tank ? 165 : 175} 70 195 30 L${sc.tank ? 145 : 160} 15 ${neckD} ${sc.tank ? 95 : 80} 15 Z" ${fill} stroke-linejoin="round"/>${txt(120, 244, 'chest ' + lab(sc.w))}</svg>`;
    }
    if (sc.kind === 'sweater' || sc.kind === 'dress') {
      // Flat-lay pullover: body rectangle, raglan lines neck→underarm, sleeves angled down 55°.
      const bw = sc.w / 2, bh = sc.h, yk = sc.yoke, sl = sc.kind === 'dress' ? Math.min(sc.sleeve, 6) : sc.sleeve;
      const fl = sc.kind === 'dress' ? 1.6 : 1;
      const neckW = sc.neck === 'boat' ? bw * 0.55 : Math.max(6, bw * 0.34), cuffW = Math.max(3.5, bw * 0.17);
      const dropped = sc.construction === 'drop' || sc.construction === 'moddrop';
      const th = 55 * Math.PI / 180, d = [Math.cos(th), Math.sin(th)];
      const side = (sgn) => {
        const N = [sgn * neckW / 2, 0], U = [sgn * bw / 2, yk];
        const dir = [sgn * d[0], d[1]];
        const C1 = [U[0] + dir[0] * sl, U[1] + dir[1] * sl]; // cuff, underside
        // perpendicular from C1 toward the top edge of the sleeve
        const perp = [dir[1] * sgn, -dir[0] * sgn];
        const C2 = [C1[0] + perp[0] * cuffW, C1[1] + perp[1] * cuffW];
        // shoulder point: where the sleeve top meets the yoke, along the line from N outward
        const S = dropped ? [sgn * bw / 2, yk * 0.08] : [sgn * (neckW / 2 + (bw / 2 - neckW / 2) * 0.55), yk * 0.15];
        return { N, U, C1, C2, S };
      };
      const L = side(-1), R = side(1);
      const vy = sc.neck === 'v' ? Math.min(yk + bh * 0.3, sc.vDepth) : sc.neck === 'boat' ? 0.8 : sc.neck === 'scoop' ? Math.min(5, yk * 0.5) : Math.min(3, yk * 0.3);
      const pts = [L.N, L.S, L.C2, L.C1, L.U, [-bw / 2 * fl, yk + bh], [bw / 2 * fl, yk + bh], R.U, R.C1, R.C2, R.S, R.N];
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys);
      const k = 200 / Math.max(maxX - minX, maxY);
      const P = (q) => `${(q[0] - minX) * k + 15} ${q[1] * k + 12}`;
      const necky = vy * k + 12;
      const neckPath = sc.neck === 'v' ? `L${(0 - minX) * k + 15} ${necky}` : `Q${(0 - minX) * k + 15} ${necky + vy * k * 0.6} ${P(L.N)}`;
      const outline = `M${P(L.N)} L${P(L.S)} L${P(L.C2)} L${P(L.C1)} L${P(L.U)} L${P([-bw / 2 * fl, yk + bh])} L${P([bw / 2 * fl, yk + bh])} L${P(R.U)} L${P(R.C1)} L${P(R.C2)} L${P(R.S)} L${P(R.N)} ${neckPath} Z`;
      const H = maxY * k + 12;
      const X = (q) => (q[0] - minX) * k + 15, Y = (q) => q[1] * k + 12;
      const dash = 'stroke="#B9A5E6" stroke-width="1.5" stroke-dasharray="4 3" fill="none"';
      const c = sc.construction || 'raglan';
      let guides = '';
      for (const sd of [L, R]) {
        if (c === 'raglan') guides += `<line x1="${X(sd.N)}" y1="${Y(sd.N)}" x2="${X(sd.U)}" y2="${Y(sd.U)}" ${dash}/>`;
        else if (c === 'yoke') { /* drawn once below */ }
        else {
          const sx = sd.S[0] * 0.98, SP = [sx, sd.S[1]];
          if (c === 'saddle') {
            const off = 0.9 * Math.sign(sd.S[0]);
            guides += `<polyline points="${X(sd.N)},${Y(sd.N)} ${X(SP)},${Y(SP)}" ${dash}/><polyline points="${X([sd.N[0], sd.N[1] + 1.6])},${Y([0, 1.6])} ${X([SP[0] + off * 0, SP[1] + 1.6])},${Y([0, SP[1] + 1.6])}" ${dash}/>`;
          } else guides += `<line x1="${X(sd.N)}" y1="${Y(sd.N)}" x2="${X(SP)}" y2="${Y(SP)}" ${dash}/>`;
          const top = c === 'saddle' ? [SP[0], SP[1] + 1.6] : SP;
          if (c === 'setin' || c === 'saddle') guides += `<path d="M${X(top)} ${Y(top)} Q${X([sd.U[0] * 1.02, (top[1] + sd.U[1]) * 0.6])} ${Y([0, (top[1] + sd.U[1]) * 0.6])} ${X(sd.U)} ${Y(sd.U)}" ${dash}/>`;
          else guides += `<polyline points="${X(top)},${Y(top)} ${X([sd.U[0], top[1] + (sd.U[1] - top[1]) * (c === 'moddrop' ? 0.75 : 0.5)])},${Y([0, top[1] + (sd.U[1] - top[1]) * (c === 'moddrop' ? 0.75 : 0.5)])} ${X(sd.U)},${Y(sd.U)}" ${dash}/>`;
        }
      }
      if (c === 'yoke') guides += `<path d="M${X(L.U)} ${Y(L.U)} Q${X([0, yk * 1.15])} ${Y([0, yk * 1.15])} ${X(R.U)} ${Y(R.U)}" ${dash}/>`;
      if (sc.cardigan) {
        const top = sc.neck === 'v' ? vy : vy * 0.8, bot = yk + bh;
        guides += `<line x1="${X([0, 0])}" y1="${Y([0, top])}" x2="${X([0, 0])}" y2="${Y([0, bot])}" stroke="#6D28D9" stroke-width="1.5"/>`;
        for (let i = 0; i < 5; i++) { const yy = top + (bot - top) * (0.1 + i * 0.2); guides += `<circle cx="${X([-0.8, 0])}" cy="${Y([0, yy])}" r="2.2" fill="#6D28D9"/>`; }
      }
      if (sc.neck === 'hood') guides += `<path d="M${X(L.N)} ${Y(L.N)} Q${X([0, -yk * 0.9])} ${Y([0, -yk * 0.9])} ${X(R.N)} ${Y(R.N)}" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>`;
      if (['mock', 'turtle', 'cowl'].includes(sc.neck)) { const hh = sc.neck === 'mock' ? 1.2 : 2.6; guides += `<rect x="${X(L.N)}" y="${Y([0, -hh])}" width="${X(R.N) - X(L.N)}" height="${hh * k}" rx="3" fill="#EFE8FB" stroke="#6D28D9" stroke-width="2"/>`; }
      const topPad = sc.neck === 'hood' ? yk * 0.9 * k : ['mock', 'turtle', 'cowl'].includes(sc.neck) ? 2.8 * k : 0;
      return `<svg viewBox="0 ${-topPad} ${(maxX - minX) * k + 30} ${H + 44 + topPad}"><path d="${outline}" ${fill} stroke-linejoin="round"/>${guides}
        ${txt((0 - minX) * k + 15, H + 16, 'chest ' + lab(sc.w))}${txt((0 - minX) * k + 15, H + 32, 'underarm to hem ' + lab(sc.h))}</svg>`;
    }
    return '';
  }

  // =====================================================================
  // Saved patterns
  // =====================================================================
  function renderSaved() {
    const list = loadAll(); const host = $('#savedList');
    if (!list.length) { host.innerHTML = `<div class="empty">No saved patterns yet.<br><a href="#create">Create your first one</a></div>`; return; }
    host.innerHTML = list.map((r) => {
      let p; try { p = K.generate(r.spec); } catch (e) { p = { typeName: '?', weight: { name: '' } }; }
      const steps = Object.values(r.progress || {}).filter(Boolean).length;
      const bg = r.photo ? `background-image:url(${r.photo})` : (r.palette && r.palette[0] ? `background:${r.palette[0]}` : '');
      return `<div class="saved-item"><div class="sw" style="${bg}"></div><div class="info"><b>${esc(r.name)}</b><span class="small muted">${esc(p.typeName)} · ${esc(p.weight.name)} · ${new Date(r.updated).toLocaleDateString()}${steps ? ` · ${steps} step${steps > 1 ? 's' : ''} done` : ''}</span></div>
        <button class="btn ghost" data-open="${r.id}" type="button">Open</button><button class="btn danger" data-del="${r.id}" type="button" aria-label="Delete ${esc(r.name)}">Delete</button></div>`;
    }).join('');
    host.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openSaved(b.dataset.open)));
    host.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      if (b.dataset.confirm) { saveAll(loadAll().filter((x) => x.id !== b.dataset.del)); updateCount(); renderSaved(); toast('Deleted'); }
      else { b.dataset.confirm = '1'; b.textContent = 'Tap again to delete'; setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; b.textContent = 'Delete'; } }, 3000); }
    }));
  }
  function openSaved(id) {
    const r = loadAll().find((x) => x.id === id); if (!r) return;
    location.hash = '#create';
    chat.innerHTML = '';
    S = Object.assign(freshSession(), { spec: r.spec, photo: r.photo, palette: r.palette || [], savedId: r.id, progress: r.progress || {}, name: r.name });
    bot(`<p>Here’s <b>${esc(r.name)}</b>. Pick up where you left off.</p>`);
    renderPattern($('#patternOut'), S);
  }
  $('#exportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(loadAll(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'knitwit-patterns.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#importInput').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const data = safeJSON(await f.text());
    if (!Array.isArray(data)) return toast('That file isn’t a KnitWit export.');
    const list = loadAll(); const ids = new Set(list.map((x) => x.id));
    const add = data.filter((x) => x && x.id && x.spec && !ids.has(x.id));
    if (saveAll([...add, ...list])) { updateCount(); renderSaved(); toast(`Imported ${add.length} pattern${add.length === 1 ? '' : 's'}`); }
  };

  // =====================================================================
  // Calculator
  // =====================================================================
  const cf = $('#calcForm');
  $('#cWeight').innerHTML = K.WEIGHTS.map((w) => `<option value="${w.id}">${w.id} · ${w.name} (${w.aka})</option>`).join('');
  $('#cStitch').innerHTML = Object.entries(K.STITCHES).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
  function fillGauge() { const w = K.weightBy(+cf.elements.weight.value); cf.elements.sts.value = w.sts; cf.elements.rows.value = w.rows; cf.elements.skeinYds.placeholder = `e.g. ${w.skein}`; }
  cf.elements.weight.value = 4; fillGauge();
  cf.elements.weight.addEventListener('change', () => { fillGauge(); calcRender(); });
  cf.addEventListener('input', (e) => { if (e.target.name !== 'weight') calcRender(); });
  cf.addEventListener('submit', (e) => e.preventDefault());

  function calcRender() {
    const v = (n) => parseFloat(cf.elements[n].value);
    const sts = v('sts'), rows = v('rows'), W = v('width'), H = v('height');
    const out = $('#calcOut');
    if (!(sts > 0 && rows > 0 && W > 0 && H > 0)) { out.innerHTML = '<p class="muted">Fill in gauge, width and length to see results.</p>'; return; }
    const metric = prefs.unit === 'cm';
    const sw = { w: toIn(v('swW') || 0), h: toIn(v('swH') || 0), yards: metric ? (v('swY') || 0) / 0.9144 : (v('swY') || 0) };
    const r = K.calculate({ sts, rows, width: toIn(W), height: toIn(H), stitch: cf.elements.stitch.value, weight: +cf.elements.weight.value, skeinYds: v('skeinYds') ? (metric ? v('skeinYds') / 0.9144 : v('skeinYds')) : 0, swatch: sw });
    const amt = metric ? `${r.meters} m` : `${r.yards} yd`, alt = metric ? `${r.yards} yd` : `${r.meters} m`;
    out.innerHTML = `<h2>Results</h2><div class="stats">
      <div class="stat hero"><b>${amt}</b><span>Yarn to buy (${alt}), incl. 10% extra</span></div>
      <div class="stat hero"><b>${r.skeins}</b><span>Balls of ${metric ? Math.round(r.skeinYds * 0.9144) + ' m' : r.skeinYds + ' yd'}</span></div>
      <div class="stat"><b>${r.castOn}</b><span>Stitches to cast on</span></div>
      <div class="stat"><b>${r.rows}</b><span>Rows to knit</span></div>
      <div class="stat"><b>${r.spacing.widthMm} × ${r.spacing.heightMm} mm</b><span>Each stitch, wide × tall</span></div>
      <div class="stat"><b>${metric ? r.perStitchCm + ' cm' : r.perStitchIn + ' in'}</b><span>Yarn per stitch (approx)</span></div>
      <div class="stat"><b>${r.totalSts.toLocaleString()}</b><span>Total stitches</span></div>
    </div>
    <p class="small muted" style="margin-top:12px">${r.method === 'swatch' ? 'Based on the yarn your swatch actually used, so this is the most accurate number.' : 'Estimated from stitch size. Real use varies with tension and fibre by about ±15%. Measure a swatch (above) for a firmer number.'} Row count is for stockinette; garter takes more rows for the same length.</p>`;
  }

  // ---------- Boot ----------
  applyUnits(); updateCount(); greet(); route();
})();
