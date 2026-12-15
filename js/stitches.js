/* KnitWit stitch library + charts.
 * Every stitch pattern is stored once, as a chart seen from the right side (row 1 at the bottom,
 * cells listed left to right as drawn). Written instructions are generated from the chart, so the
 * chart and the words can never disagree. Symbols follow Craft Yarn Council chart conventions.
 * Motifs are KnitWit originals or traditional public-domain stitches.
 */
(function (root) {
  'use strict';

  // token: { w: cells, rs: right-side text, ws: wrong-side text, sym: how to draw, label: legend }
  const T = {
    k:     { w: 1, rs: 'k', ws: 'p', label: 'Knit on RS, purl on WS' },
    p:     { w: 1, rs: 'p', ws: 'k', label: 'Purl on RS, knit on WS' },
    yo:    { w: 1, rs: 'yo', ws: 'yo', label: 'Yarn over' },
    k2tog: { w: 1, rs: 'k2tog', ws: 'p2tog', label: 'K2tog (right-leaning decrease)' },
    ssk:   { w: 1, rs: 'ssk', ws: 'ssp', label: 'Ssk (left-leaning decrease)' },
    cdd:   { w: 1, rs: 'cdd', ws: 'cdd', label: 'Centred double decrease: slip 2 together knitwise, k1, pass 2 slipped sts over' },
    ktbl:  { w: 1, rs: 'k1tbl', ws: 'p1tbl', label: 'Knit through the back loop (twisted)' },
    mb:    { w: 1, rs: 'MB', ws: 'MB', label: 'Make bobble: (k1, yo, k1, yo, k1) into 1 st, turn, p5, turn, k5, pass 4 sts over the first' },
    sl1yo: { w: 1, rs: 'sl1yo', ws: 'sl1yo', label: 'Brioche slip: bring yarn to front, slip 1 purlwise, yarn over the needle' },
    brk:   { w: 1, rs: 'brk', ws: 'brk', label: 'Brioche knit: knit the slipped st together with its yarn over' },
    brp:   { w: 1, rs: 'brp', ws: 'brp', label: 'Brioche purl: purl the slipped st together with its yarn over' },
    no:    { w: 1, rs: '', ws: '', label: 'No stitch (ignore this square)' },
    A:     { w: 1, rs: 'k A', ws: 'p A', label: 'Colour A (main)' },
    B:     { w: 1, rs: 'k B', ws: 'p B', label: 'Colour B (contrast)' },
    c4f:   { w: 4, rs: 'C4F', ws: 'C4F', label: 'C4F: slip 2 to cable needle, hold in front, k2, k2 from cable needle' },
    c4b:   { w: 4, rs: 'C4B', ws: 'C4B', label: 'C4B: slip 2 to cable needle, hold in back, k2, k2 from cable needle' },
    c6f:   { w: 6, rs: 'C6F', ws: 'C6F', label: 'C6F: slip 3 to cable needle, hold in front, k3, k3 from cable needle' },
    c6b:   { w: 6, rs: 'C6B', ws: 'C6B', label: 'C6B: slip 3 to cable needle, hold in back, k3, k3 from cable needle' },
  };

  const R = (s) => s.trim().split(/\s+/); // row helper: 'p p k k' -> tokens
  const rep = (str, n) => Array(n).fill(str).join(' ');

  // rows: bottom (row 1) first. Each row lists tokens left->right as drawn. edge = extra sts at the left end of flat rows.
  const LIB = {
    stockinette: { name: 'Stockinette', yarn: 1.0, gauge: 1, curls: true, rows: [R('k'), R('k')], edge: null },
    garter:      { name: 'Garter', yarn: 1.08, gauge: 1, rows: [R('k'), R('p')], edge: null, rowsFactor: 1.6 },
    seed:        { name: 'Seed (moss)', yarn: 1.08, gauge: 1, rows: [R('p k'), R('k p')], edge: [R('k'), R('p')] },
    rib1:        { name: '1x1 Rib', yarn: 1.1, gauge: 1.1, pullsIn: true, rows: [R('p k'), R('p k')], edge: [R('k'), R('k')] },
    rib2:        { name: '2x2 Rib', yarn: 1.1, gauge: 1.1, pullsIn: true, rows: [R('p p k k'), R('p p k k')], edge: [R('k k'), R('k k')] },
    twisted:     { name: 'Twisted rib', yarn: 1.1, gauge: 1.1, pullsIn: true, rows: [R('p ktbl'), R('p ktbl')], edge: [R('ktbl'), R('ktbl')], level: 1 },
    cable:       { name: 'Rope cables', yarn: 1.3, gauge: 1.22, level: 2,
      rows: [R('k k k k k k p p'), R('k k k k k k p p'), R('c6f p p'), R('k k k k k k p p'), R('k k k k k k p p'), R('k k k k k k p p'), R('k k k k k k p p'), R('k k k k k k p p')],
      edge: [R('p p'), R('p p'), R('p p'), R('p p'), R('p p'), R('p p'), R('p p'), R('p p')] },
    lace:        { name: 'Feather and fan lace', yarn: 0.9, gauge: 0.95, level: 2,
      rows: [R(rep('k', 18)), R(rep('k', 18)), R('ssk ssk ssk ' + rep('k yo', 6) + ' k2tog k2tog k2tog'), R(rep('p', 18))], edge: null },
    eyelet:      { name: 'Eyelet rows', yarn: 0.97, gauge: 1, level: 1,
      rows: [R('k k'), R('k k'), R('k k'), R('k k'), R('k2tog yo'), R('k k')], edge: [R('k'), R('k'), R('k'), R('k'), R('k'), R('k')] },
    bobble:      { name: 'Bobbles', yarn: 1.15, gauge: 1, level: 2,
      rows: [R('k k k k k k'), R('k k k k k k'), R('k k mb k k k'), R('k k k k k k'), R('k k k k k k'), R('k k k k k k'), R('k k k k k mb'), R('k k k k k k')], edge: null },
    brioche:     { name: 'Brioche rib', yarn: 1.9, gauge: 0.85, level: 2, rowsFactor: 2,
      setup: 'Set-up row (WS): *Sl1yo, k1; rep from * to end. (Cast on an even number of sts.)',
      setupRnd: 'Set-up round: *Sl1yo, p1; rep from * to end.',
      rows: [R('brk sl1yo'), R('sl1yo brk')], rndRows: [R('brp sl1yo'), R('sl1yo brk')], edge: null,
      note: 'Brioche makes a thick, squishy double-layer fabric. Work 2 set-up rows, then repeat the chart rows. Each brk knits the slipped st with its yarn over.' },
    stripes:     { name: 'Two-colour stripes', yarn: 1.0, gauge: 1, colours: 2, level: 0,
      rows: [R('A'), R('A'), R('A'), R('A'), R('B'), R('B'), R('B'), R('B')], edge: null, note: 'Carry the unused colour up the side (flat) or at the start of the round; no need to cut.' },
    fairisle:    { name: 'Fair Isle diamonds', yarn: 1.35, gauge: 1.05, colours: 2, level: 2, roundOnly: true,
      rows: [R('A A A B A A A B'), R('A A B A B A A B'), R('A B A A A B A B'), R('B A A A A A B B'), R('A B A A A B A B'), R('A A B A B A A B'), R('A A A B A A A B'), R('A A A A A A A A')], edge: null,
      note: 'Strand the colour not in use loosely across the back. Never carry it more than 5 sts without catching it. Fair Isle is easiest in the round.' },
  };

  // ---------- Chart -> words ----------
  // Charts are read right to left on RS rows and every round; left to right on WS rows.
  const word = (tok, side) => (side === 'ws' ? T[tok].ws : T[tok].rs);
  const one = (w) => (/^(k|p)$/.test(w) ? w + '1' : /^(k|p) (A|B)$/.test(w) ? `${w[0]}1 with ${w.slice(2)}` : w);
  function compress(tokens, side) { // tokens in worked order
    const words = tokens.filter((t) => t !== 'no').map((t) => word(t, side));
    const out = []; let i = 0;
    while (i < words.length) {
      let j = i; while (j < words.length && words[j] === words[i]) j++;
      const n = j - i, w = words[i];
      if (n > 1) {
        if (/^(k|p)$/.test(w)) out.push(`${w}${n}`);
        else if (/^(k|p) (A|B)$/.test(w)) out.push(`${w[0]}${n} with ${w.slice(2)}`);
        else out.push(`[${w}] ${n} times`);
        i = j; continue;
      }
      if (i + 3 < words.length && words[i + 2] === words[i] && words[i + 3] === words[i + 1] && words[i] !== words[i + 1]) {
        let m = i; while (m + 1 < words.length && words[m] === words[i] && words[m + 1] === words[i + 1]) m += 2;
        if (m < words.length && words[m] === words[m - 1]) m -= 2;
        if (m - i < 4) { out.push(one(w)); i++; continue; }
        out.push(`[${one(words[i])}, ${one(words[i + 1])}] ${(m - i) / 2} times`); i = m; continue;
      }
      out.push(one(w)); i++;
    }
    return out.join(', ');
  }
  const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const uniform = (row) => row.every((t) => t === row[0]) && T[row[0]].w === 1;
  function plain(tok, side) {
    const w = word(tok, side);
    if (w === 'k') return 'Knit.'; if (w === 'p') return 'Purl.';
    if (/^(k|p) (A|B)$/.test(w)) return `${w[0] === 'k' ? 'Knit' : 'Purl'} with colour ${w.slice(2)}.`;
    return `${cap(w)} every st.`;
  }
  const count = (toks) => toks.reduce((a, t) => a + T[t].w, 0);
  function rowsFor(key, mode) { return mode === 'round' && LIB[key].rndRows ? LIB[key].rndRows : LIB[key].rows; }

  function written(key, mode) { // mode 'flat' | 'round'
    const st = LIB[key]; if (!st) return [];
    const lines = [];
    const setup = mode === 'round' ? st.setupRnd : st.setup;
    if (setup) lines.push(setup);
    rowsFor(key, mode).forEach((row, i) => {
      const n = i + 1;
      if (mode === 'round') {
        lines.push(`Round ${n}: ${uniform(row) ? plain(row[0], 'rs') : `*${compress([...row].reverse(), 'rs')}; rep from * to end.`}`);
        return;
      }
      const ws = n % 2 === 0, side = ws ? 'ws' : 'rs';
      const edge = st.edge ? st.edge[i] : null;
      const label = `Row ${n} (${ws ? 'WS' : 'RS'}): `;
      if (uniform(row) && (!edge || (uniform(edge) && edge[0] === row[0]))) { lines.push(label + plain(row[0], side)); return; }
      if (!ws) {
        const e = edge ? ` to last ${count(edge) > 1 ? count(edge) + ' sts' : 'st'}, ${compress([...edge].reverse(), 'rs')}.` : ' to end.';
        lines.push(`${label}*${compress([...row].reverse(), 'rs')}; rep from *${e}`);
      } else {
        lines.push(`${label}${edge ? cap(compress(edge, 'ws')) + ', *' : '*'}${compress(row, 'ws')}; rep from * to end.`);
      }
    });
    return lines.map((l) => l.replace(/(: \*?\[?)([a-z])/, (m, a, b) => a + b.toUpperCase()));
  }
  const width = (key) => count(LIB[key].rows[0]);

  // Expose in the shape knit.js expects.
  function asStitch(key) {
    const st = LIB[key], w = width(key), plus = st.edge ? st.edge[0].reduce((a, t) => a + T[t].w, 0) : 0;
    return { key, name: st.name, yarn: st.yarn, gaugeFactor: st.gauge, mult: w, plus, round: w, curls: !!st.curls, pullsIn: !!st.pullsIn,
      rowsFactor: st.rowsFactor, colours: st.colours || 1, level: st.level || 0, roundOnly: !!st.roundOnly, note: st.note,
      flat: written(key, 'flat'), rnd: written(key, 'round') };
  }

  // Chart object for rendering: { title, rows: [[tok…]], edge, repeatW, flat, legend, written }
  function chartFor(key, mode) {
    const st = LIB[key]; if (!st) return null;
    const rows = rowsFor(key, mode);
    const used = new Set(); rows.forEach((r) => r.forEach((t) => used.add(t))); (st.edge || []).forEach((r) => r.forEach((t) => used.add(t)));
    return { title: `${st.name} chart`, rows, edge: mode === 'flat' ? st.edge : null, repeatW: width(key), flat: mode === 'flat',
      legend: [...used].map((t) => ({ t, label: T[t].label })), written: written(key, mode), colours: st.colours || 1 };
  }

  // Shaping chart for a hat/tam crown wedge (one of 8 sections). Rows are rounds; 'no' marks stitches already decreased away.
  function crownChart(sec, schedule) { // schedule: array of booleans (true = decrease round), bottom first
    const rows = []; let s = sec;
    schedule.forEach((dec) => {
      const live = dec ? ['k2tog', ...Array(s - 2).fill('k')] : Array(s).fill('k'); // drawn left to right; k2tog is worked last
      if (dec) s -= 1;
      rows.push([...Array(sec - live.length).fill('no'), ...live]);
    });
    const used = new Set(rows.flat());
    return { title: 'Crown chart (repeat 8 times around)', noTile: true, rows, edge: null, repeatW: sec, flat: false,
      legend: [...used].map((t) => ({ t, label: T[t].label })),
      written: rows.map((r, i) => r.every((t) => t === 'k' || t === 'no') ? `Round ${i + 1}: Knit.` : `Round ${i + 1}: *${cap(compress([...r].reverse(), 'rs'))}; rep from * 7 more times.`), colours: 1 };
  }

  const api = { T, LIB, compress, uniform, written, asStitch, chartFor, crownChart, width };
  root.KnitWitStitches = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
