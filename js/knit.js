/* KnitWit pattern engine.
 * Pure functions, no DOM. All lengths are inches internally.
 * Standards: Craft Yarn Council (CYC) Standard Yarn Weight System,
 * knitting abbreviations and skill levels (craftyarncouncil.com/standards).
 */
(function (root) {
  'use strict';

  // ---------- Reference data (CYC) ----------
  // gauge = sts per 4 in stockinette (CYC mid-range); rows approximated.
  const WEIGHTS = [
    { id: 0, key: 'lace',        name: 'Lace',         aka: 'cobweb, thread',          range: '33–40', sts: 34, rows: 46, mm: 2.25, us: '1',     wpi: '30–40+', skein: 440 },
    { id: 1, key: 'superfine',   name: 'Super Fine',   aka: 'fingering, sock, baby',   range: '27–32', sts: 28, rows: 38, mm: 2.75, us: '2',     wpi: '14–30',  skein: 400 },
    { id: 2, key: 'fine',        name: 'Fine',         aka: 'sport, baby',             range: '23–26', sts: 24, rows: 32, mm: 3.5,  us: '4',     wpi: '12–18',  skein: 300 },
    { id: 3, key: 'light',       name: 'Light',        aka: 'DK, light worsted',       range: '21–24', sts: 22, rows: 30, mm: 4,    us: '6',     wpi: '11–15',  skein: 230 },
    { id: 4, key: 'medium',      name: 'Medium',       aka: 'worsted, aran, afghan',   range: '16–20', sts: 18, rows: 24, mm: 5,    us: '8',     wpi: '9–12',   skein: 200 },
    { id: 5, key: 'bulky',       name: 'Bulky',        aka: 'chunky, craft, rug',      range: '12–15', sts: 14, rows: 19, mm: 6.5,  us: '10.5',  wpi: '6–9',    skein: 130 },
    { id: 6, key: 'superbulky',  name: 'Super Bulky',  aka: 'super chunky, roving',    range: '7–11',  sts: 9,  rows: 12, mm: 10,   us: '15',    wpi: '5–6',    skein: 80 },
    { id: 7, key: 'jumbo',       name: 'Jumbo',        aka: 'jumbo, roving',           range: '6 and fewer', sts: 6, rows: 8, mm: 15, us: '19', wpi: '1–4', skein: 40 },
  ];

  // Stitch patterns. yarn = relative yarn use vs stockinette (rough, documented guess).
  // mult/plus = stitch multiple for flat work; round = multiple in the round.
  const STITCHES = {
    stockinette: { name: 'Stockinette', yarn: 1.0,  mult: 1, plus: 0, round: 1, curls: true,
      flat: ['Row 1 (RS): Knit.', 'Row 2 (WS): Purl.'], rnd: ['Every round: Knit.'] },
    garter:      { name: 'Garter',      yarn: 1.08, mult: 1, plus: 0, round: 1, rowsFactor: 1.6,
      flat: ['Every row: Knit.'], rnd: ['Round 1: Knit.', 'Round 2: Purl.'] },
    seed:        { name: 'Seed (moss)', yarn: 1.08, mult: 2, plus: 1, round: 2,
      flat: ['Every row: *K1, p1; rep from * to last st, k1.'], rnd: ['Round 1: *K1, p1; rep from * to end.', 'Round 2: *P1, k1; rep from * to end.'] },
    rib1:        { name: '1x1 Rib',     yarn: 1.1,  mult: 2, plus: 1, round: 2, pullsIn: true,
      flat: ['Row 1 (RS): *K1, p1; rep from * to last st, k1.', 'Row 2 (WS): *P1, k1; rep from * to last st, p1.'], rnd: ['Every round: *K1, p1; rep from * to end.'] },
    rib2:        { name: '2x2 Rib',     yarn: 1.1,  mult: 4, plus: 2, round: 4, pullsIn: true,
      flat: ['Row 1 (RS): *K2, p2; rep from * to last 2 sts, k2.', 'Row 2 (WS): *P2, k2; rep from * to last 2 sts, p2.'], rnd: ['Every round: *K2, p2; rep from * to end.'] },
  };

  // CYC abbreviations used by the generator.
  const ABBR = {
    BO: 'bind off', CO: 'cast on', k: 'knit', p: 'purl', k2tog: 'knit 2 stitches together (1 st decreased, leans right)',
    ssk: 'slip, slip, knit: slip 2 sts knitwise one at a time, knit them together through back loops (1 st decreased, leans left)',
    yo: 'yarn over (1 st increased, makes a hole)', M1L: 'make 1 left: lift bar between sts from front, knit through back loop (1 st increased)',
    M1R: 'make 1 right: lift bar between sts from back, knit through front loop (1 st increased)', kfb: 'knit into front and back of same st (1 st increased)',
    pm: 'place marker', sm: 'slip marker', rep: 'repeat', rnd: 'round', RS: 'right side', WS: 'wrong side', st: 'stitch', sts: 'stitches',
    BOR: 'beginning of round', DS: 'double stitch (German short row): slip the first st purlwise with yarn in front, pull the yarn up and over the needle so the st shows two legs', est: 'established', approx: 'approximately', dec: 'decrease', inc: 'increase',
  };

  const SKILL = ['Beginner', 'Easy', 'Intermediate', 'Experienced'];

  // ---------- Size presets ----------
  const HAT_SIZES = { // head circumference, total hat height (beanie)
    baby:    { label: 'Baby (6–12 mo)', head: 16,   height: 6.5 },
    toddler: { label: 'Toddler',        head: 18,   height: 7 },
    child:   { label: 'Child',          head: 19.5, height: 7.75 },
    adultS:  { label: 'Adult small',    head: 21,   height: 8.5 },
    adultL:  { label: 'Adult large',    head: 23,   height: 9 },
  };
  const BLANKET_SIZES = {
    lovey:  { label: 'Lovey',            w: 12, l: 12 },
    stroller: { label: 'Stroller / baby', w: 30, l: 35 },
    lap:    { label: 'Lap throw',        w: 36, l: 48 },
    throw:  { label: 'Sofa throw',       w: 50, l: 60 },
    twin:   { label: 'Twin bed',         w: 66, l: 90 },
  };
  const SCARF_SIZES = {
    child: { label: 'Child', w: 5, l: 48 },
    standard: { label: 'Standard', w: 7, l: 64 },
    long: { label: 'Long & cosy', w: 9, l: 76 },
  };
  const COWL_SIZES = {
    snug: { label: 'Snug neck warmer', c: 22, h: 9 },
    loose: { label: 'Loose cowl', c: 30, h: 12 },
    infinity: { label: 'Infinity (loops twice)', c: 56, h: 10 },
  };
  const SHAWL_SIZES = {
    kerchief: { label: 'Kerchief', wing: 36 },
    shawlette: { label: 'Shawlette', wing: 52 },
    shawl: { label: 'Full shawl', wing: 68 },
  };
  // Sweater: body chest measurements (CYC women/men ranges blended).
  const SWEATER_SIZES = {
    XS: { label: 'XS (chest 30–32 in)', chest: 31 },
    S:  { label: 'S (chest 34–36 in)', chest: 35 },
    M:  { label: 'M (chest 38–40 in)', chest: 39 },
    L:  { label: 'L (chest 42–44 in)', chest: 43 },
    XL: { label: 'XL (chest 46–48 in)', chest: 47 },
    '2XL': { label: '2XL (chest 50–52 in)', chest: 51 },
    '3XL': { label: '3XL (chest 54–56 in)', chest: 55 },
  };
  const FITS = { fitted: { label: 'Fitted (+1 in)', ease: 1 }, classic: { label: 'Classic (+4 in)', ease: 4 }, relaxed: { label: 'Relaxed (+6 in)', ease: 6 }, oversized: { label: 'Oversized (+10 in)', ease: 10 } };
  const LENGTHS = { cropped: { label: 'Cropped', under: 10 }, hip: { label: 'Hip length', under: 14 }, tunic: { label: 'Tunic', under: 19 } };
  const SLEEVES = { long: { label: 'Long', len: 18 }, three: { label: '3/4', len: 12 }, short: { label: 'Short', len: 3 } };

  const TYPES = {
    washcloth: { name: 'Washcloth', skill: 0, blurb: 'A first project. Flat square.' },
    scarf:     { name: 'Scarf',     skill: 0, blurb: 'Flat rectangle with tidy edges.' },
    cowl:      { name: 'Cowl',      skill: 1, blurb: 'A tube knit in the round.' },
    hat:       { name: 'Hat',       skill: 1, blurb: 'Ribbed brim, crown decreases.' },
    blanket:   { name: 'Blanket',   skill: 1, blurb: 'Big rectangle with a garter border.' },
    shawl:     { name: 'Shawl',     skill: 1, blurb: 'Top-down triangle, garter tab start.' },
    sweater:   { name: 'Sweater',   skill: 2, blurb: 'Top-down raglan pullover, no seams.' },
  };

  // ---------- Helpers ----------
  const r1 = (n) => Math.round(n * 10) / 10;
  const cm = (inch) => Math.round(inch * 2.54 * 10) / 10;
  const fmt = (inch) => `${r1(inch)} in (${cm(inch)} cm)`;
  const roundTo = (n, m, plus = 0) => Math.max(m + plus, Math.round((n - plus) / m) * m + plus);
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);

  // Nearest CYC category for a measured gauge (sts per 4 in).
  function weightForGauge(sts) {
    const inRange = WEIGHTS.find((w) => { const m = w.range.match(/(\d+)–(\d+)/); return m && sts >= +m[1] && sts <= +m[2]; });
    if (inRange) return inRange.id;
    if (sts <= 6) return 7;
    return WEIGHTS.reduce((best, w) => (Math.abs(w.sts - sts) < Math.abs(best.sts - sts) ? w : best), WEIGHTS[0]).id;
  }
  function weightBy(idOrKey) {
    return WEIGHTS.find((w) => w.id === Number(idOrKey) || w.key === idOrKey) || WEIGHTS[4];
  }

  // gauge: { sts, rows } per 4 in
  function gaugeFor(weight, custom) {
    const w = weightBy(weight);
    if (custom && custom.sts > 0) return { sts: +custom.sts, rows: +custom.rows || r1(custom.sts * (w.rows / w.sts)), custom: true };
    return { sts: w.sts, rows: w.rows, custom: false };
  }

  // ---------- Yarn length ----------
  // Yarn per stitch is modelled as K * stitch width. K = 5.6 was calibrated
  // against published yardages for common projects (worsted scarf, hat, blanket;
  // fingering socks) and lands within ~10–15% for stockinette. It is an estimate.
  const YARN_K = 5.6;
  function stitchSpacing(g) {
    const w = 4 / g.sts, h = 4 / g.rows;
    return { width: w, height: h, widthMm: r1(w * 25.4), heightMm: r1(h * 25.4), perSqIn: (g.sts / 4) * (g.rows / 4) };
  }
  function yarnPerStitch(g, stitchKey) {
    const s = STITCHES[stitchKey] || STITCHES.stockinette;
    return YARN_K * stitchSpacing(g).width * s.yarn; // inches
  }
  // area in sq in -> yards (with margin)
  function yardsForArea(area, g, stitchKey, margin = 0.1) {
    const sts = area * stitchSpacing(g).perSqIn;
    return Math.ceil((sts * yarnPerStitch(g, stitchKey) / 36) * (1 + margin));
  }
  function yarnSummary(yards, weight, skeinYds) {
    const w = weightBy(weight);
    const per = skeinYds || w.skein;
    return { yards, meters: Math.ceil(yards * 0.9144), skeinYds: per, skeins: Math.max(1, Math.ceil(yards / per)) };
  }

  // Calculator: everything from gauge + size.
  function calculate(opts) {
    const g = { sts: +opts.sts, rows: +opts.rows };
    const sp = stitchSpacing(g);
    const W = +opts.width, H = +opts.height;
    const castOn = Math.round(W * g.sts / 4);
    const rows = Math.round(H * g.rows / 4);
    const totalSts = castOn * rows;
    let yards;
    if (opts.swatch && opts.swatch.yards > 0 && opts.swatch.w > 0 && opts.swatch.h > 0) {
      yards = Math.ceil((opts.swatch.yards / (opts.swatch.w * opts.swatch.h)) * W * H * (1 + (opts.margin ?? 0.1)));
    } else {
      yards = yardsForArea(W * H, g, opts.stitch, opts.margin ?? 0.1);
    }
    const perStitchIn = yarnPerStitch(g, opts.stitch);
    return {
      spacing: sp, castOn, rows, totalSts, perStitchIn: Math.round(perStitchIn * 100) / 100,
      perStitchCm: r1(perStitchIn * 2.54),
      ...yarnSummary(yards, opts.weight, +opts.skeinYds),
      method: opts.swatch && opts.swatch.yards > 0 ? 'swatch' : 'estimate',
    };
  }

  // ---------- Pattern builders ----------
  function header(spec, g, w) {
    const sp = stitchSpacing(g);
    return {
      gauge: `${g.sts} sts and ${g.rows} rows = 4 in (10 cm) in stockinette${g.custom ? ' (your swatch)' : ' (CYC standard for this weight)'}. Each stitch is about ${sp.widthMm} mm wide and ${sp.heightMm} mm tall.`,
      needles: `US ${w.us} (${w.mm} mm), or size needed to get gauge.`,
      yarnLine: `${w.name} weight (CYC ${w.id}, ${w.aka})`,
    };
  }

  function edgeFlat(stKey) {
    // stockinette needs a non-curling border
    return STITCHES[stKey].curls ? 'garter' : null;
  }

  function buildScarf(spec, g, w) {
    const size = spec.custom || SCARF_SIZES[spec.size] || SCARF_SIZES.standard;
    const st = STITCHES[spec.stitch] || STITCHES.garter;
    const stKey = spec.stitch in STITCHES ? spec.stitch : 'garter';
    const border = edgeFlat(stKey) ? 4 : 0;
    const bodySts = roundTo((size.w * g.sts / 4) - border * 2, st.mult, st.plus);
    const co = bodySts + border * 2;
    const rowsTotal = Math.round(size.l * g.rows / 4 * (st.rowsFactor || 1));
    const steps = [];
    steps.push(`CO ${co} sts using a long-tail cast on.`);
    if (border) steps.push('Knit 6 rows (3 garter ridges) to make a border that won’t curl.');
    steps.push(`Work in ${st.name}${border ? ' with 4-st garter edges' : ''}:`);
    const rowsText = border ? ['Row 1 (RS): Knit.', 'Row 2 (WS): K4, purl to last 4 sts, k4.'] : st.flat;
    rowsText.forEach((r) => steps.push('  ' + r));
    steps.push(`Repeat until scarf measures ${fmt(size.l - (border ? 1 : 0))} from CO edge (approx ${rowsTotal} rows).`);
    if (border) steps.push('Knit 6 rows.');
    steps.push('BO all sts loosely in pattern. Weave in ends and block to measurements.');
    return {
      finished: `${fmt(size.w)} wide × ${fmt(size.l)} long`,
      area: size.w * size.l, stitchKey: stKey,
      sections: [{ h: 'Scarf', steps }],
      schematic: { kind: 'rect', w: size.w, h: size.l, label: 'Scarf' },
      notes: st.pullsIn ? ['Ribbing pulls in. The scarf will look narrower until blocked.'] : [],
    };
  }

  function buildWashcloth(spec, g, w) {
    const side = (spec.custom && spec.custom.w) || 8;
    const stKey = spec.stitch === 'seed' ? 'seed' : 'garter';
    const st = STITCHES[stKey];
    const co = roundTo(side * g.sts / 4, st.mult, st.plus);
    const steps = [
      `CO ${co} sts.`,
      ...st.flat.map((r) => 'Work: ' + r),
      `Repeat until piece is square, about ${fmt(side)} tall. Tip: fold one corner diagonally; when it meets the opposite edge it’s square.`,
      'BO all sts. Weave in ends.',
    ];
    return {
      finished: `${fmt(side)} square`, area: side * side, stitchKey: stKey,
      sections: [{ h: 'Washcloth', steps }],
      schematic: { kind: 'rect', w: side, h: side, label: 'Cloth' },
      notes: ['Use cotton yarn: it absorbs water and survives hot washes.'],
    };
  }

  function buildBlanket(spec, g, w) {
    const size = spec.custom || BLANKET_SIZES[spec.size] || BLANKET_SIZES.lap;
    const stKey = spec.stitch in STITCHES ? spec.stitch : 'garter';
    const st = STITCHES[stKey];
    const borderIn = 1.5;
    const bSts = Math.max(4, Math.round(borderIn * g.sts / 4));
    const bodySts = roundTo((size.w - 2 * borderIn) * g.sts / 4, st.mult, st.plus);
    const co = bodySts + 2 * bSts;
    const borderRows = even(borderIn * g.rows / 4 * 1.6);
    const panel = stKey === 'garter' ? [`Knit every row (the whole blanket is garter, so the border blends in).`] : [
      `Set up: K${bSts}, pm, work ${st.name} over the next ${bodySts} sts, pm, k${bSts}.`,
      `Keep the first and last ${bSts} sts in garter (knit every row) and the centre ${bodySts} sts in ${st.name}:`,
      ...st.flat.map((r) => '  Centre panel — ' + r.replace(/^(Row \d \((RS|WS)\): |Every row: )(.*)$/, (m, a, b, body) => a + `K${bSts}, sm, ` + body
        .replace(/to last st, (\w+)\./, 'to 1 st before marker, $1, sm, k' + bSts + '.')
        .replace(/to last (\d) sts, (\w+)\./, 'to $1 sts before marker, $2, sm, k' + bSts + '.')
        .replace(/^Knit\.$/, 'knit to marker, sm, k' + bSts + '.')
        .replace(/^Purl\.$/, 'purl to marker, sm, k' + bSts + '.'))),
    ];
    const steps = [
      `Using a long circular needle (32 in / 80 cm or longer, worked flat), CO ${co} sts.`,
      `Knit ${borderRows} rows for the bottom garter border.`,
      ...panel,
      `Continue until blanket measures ${fmt(size.l - borderIn)} from CO edge.`,
      `Knit ${borderRows} rows for the top border.`,
      'BO all sts loosely. Weave in ends and block.',
    ];
    return {
      finished: `${fmt(size.w)} × ${fmt(size.l)}`, area: size.w * size.l, stitchKey: stKey,
      sections: [{ h: 'Blanket', steps }],
      schematic: { kind: 'rect', w: size.w, h: size.l, label: 'Blanket', border: borderIn },
      notes: ['Join new balls at the side edge, not mid-row, so ends hide in the border.'],
    };
  }

  function buildCowl(spec, g, w) {
    const size = spec.custom || COWL_SIZES[spec.size] || COWL_SIZES.loose;
    const stKey = spec.stitch in STITCHES ? spec.stitch : 'rib2';
    const st = STITCHES[stKey];
    const co = roundTo(size.c * g.sts / 4, Math.max(st.round, 2));
    const edge = st.curls;
    const steps = [
      `CO ${co} sts. Place BOR marker and join to work in the round, being careful not to twist.`,
      ...(edge ? ['Work 1x1 rib (*k1, p1; rep from * to end) for 1 in (2.5 cm) so the edge won’t roll.'] : []),
      `Work in ${st.name}:`, ...st.rnd.map((r) => '  ' + r),
      `Continue until cowl measures ${fmt(size.h - (edge ? 1 : 0))} from CO edge.`,
      ...(edge ? ['Work 1x1 rib for 1 in (2.5 cm).'] : []),
      'BO all sts loosely in pattern. Weave in ends.',
    ];
    return {
      finished: `${fmt(size.c)} around × ${fmt(size.h)} tall`, area: size.c * size.h, stitchKey: stKey,
      sections: [{ h: 'Cowl', steps }],
      schematic: { kind: 'tube', w: size.c, h: size.h, label: 'Cowl' },
      notes: [`Use a ${size.c > 26 ? '24 in (60 cm)' : '16 in (40 cm)'} circular needle.`],
    };
  }

  function buildHat(spec, g, w) {
    const size = spec.custom || HAT_SIZES[spec.size] || HAT_SIZES.adultS;
    const head = size.head, height = (size.height || head * 0.4) + (spec.slouch ? 2 : 0);
    const finished = head * 0.9; // ~10% negative ease
    const co = roundTo(finished * g.sts / 4, 8);
    const sec = co / 8;
    const brimStKey = spec.stitch === 'rib1' ? 'rib1' : 'rib2';
    const rib = STITCHES[brimStKey];
    const coRib = brimStKey === 'rib2' && co % 4 ? co + (4 - (co % 4)) : co; // keep multiple
    const bodyKey = spec.stitch in STITCHES ? spec.stitch : 'stockinette';
    const body = STITCHES[bodyKey];
    const rpi = g.rows / 4;
    // crown: dec every other round until 4 sts/section remain, then every round
    const rounds = [];
    let s = sec;
    let alt = true;
    while (s > 1) {
      if (s <= 4) alt = false;
      rounds.push({ dec: true, s });
      s -= 1;
      if (alt) rounds.push({ dec: false });
    }
    const crownIn = rounds.length / rpi;
    const brim = height < 7 ? 1.25 : 1.75;
    const bodyIn = Math.max(1, height - brim - crownIn);
    const steps = [];
    steps.push(`With 16 in (40 cm) circular needle, CO ${co} sts. Place BOR marker and join in the round without twisting.`);
    steps.push(`Brim: ${rib.rnd[0].replace('Every round: ', '')} Work this for ${fmt(brim)}.`);
    if (bodyKey !== brimStKey) {
      steps.push(`Body: Work in ${body.name}:`); body.rnd.forEach((r) => steps.push('  ' + r));
    } else {
      steps.push('Body: Continue in rib.');
    }
    steps.push(`Continue until hat measures ${fmt(brim + bodyIn)} from CO edge.`);
    const crown = [`Switch to double-pointed needles (or magic loop) when sts no longer fit the circular. Knit every non-decrease round.`];
    crown.push(`Set-up: *K${sec}, pm; rep from * 8 times total (last marker is BOR).`);
    let n = 1;
    rounds.forEach((rd) => {
      if (rd.dec) {
        const left = rd.s - 2;
        crown.push(`Round ${n}: *${left > 0 ? `K${left}, ` : ''}k2tog; rep from * to end. (${(rd.s - 1) * 8} sts)`);
      } else crown.push(`Round ${n}: Knit.`);
      n++;
    });
    crown.push('Cut yarn leaving an 8 in (20 cm) tail. Thread through remaining 8 sts, pull tight, and fasten off inside. Weave in ends.');
    return {
      finished: `${fmt(co / (g.sts / 4))} around (fits ${fmt(head)} head) × ${fmt(height)} tall`,
      area: finished * height * 0.92, stitchKey: bodyKey,
      sections: [{ h: 'Brim and body', steps }, { h: `Crown (${rounds.length} rounds, about ${fmt(crownIn)})`, steps: crown }],
      schematic: { kind: 'hat', w: finished, h: height, label: 'Hat', brim },
      notes: ['The hat is sized about 10% smaller than the head so it stays on (negative ease).',
        ...(coRib !== co ? [`For 2x2 rib, the brim needs a multiple of 4: CO ${coRib} and k2tog ${coRib - co} time(s) evenly on the first body round.`] : [])],
    };
  }

  function buildShawl(spec, g, w) {
    const size = spec.custom || SHAWL_SIZES[spec.size] || SHAWL_SIZES.shawlette;
    const wing = size.wing, depth = wing / 2;
    const rows = even(depth * g.rows / 4 * 1.25);
    const finalSts = 9 + 4 * (rows / 2);
    const body = spec.stitch === 'stockinette' ? 'stockinette' : 'garter';
    const ws = body === 'garter' ? 'Knit.' : 'K3, purl to last 3 sts, k3.';
    const steps = [
      'Garter tab: CO 3 sts. Knit 6 rows.',
      'Turn the strip 90° and pick up and knit 3 sts along the side (one in each garter ridge), then turn again and pick up and knit 3 sts from the CO edge. (9 sts)',
      'Set-up (WS): K3, p1, pm, p1 (centre st), pm, p1, k3.',
      'Row 1 (RS): K3, yo, knit to marker, yo, sm, k1, sm, yo, knit to last 3 sts, yo, k3. (4 sts increased)',
      `Row 2 (WS): ${ws}`,
      `Repeat Rows 1–2 until the centre spine measures ${fmt(depth)} from the tab, about ${rows} rows (approx ${finalSts} sts).`,
      'Edging: Knit 4 rows, working the Row 1 increases on RS rows.',
      'BO very loosely: K2, *slip both sts back to left needle, k2tog tbl, k1; rep from * until 1 st remains. Fasten off.',
      'Block firmly, pinning the top edge straight and the point sharp.',
    ];
    return {
      finished: `${fmt(wing)} wingspan × ${fmt(depth)} deep`, area: wing * depth / 2, stitchKey: body,
      sections: [{ h: 'Shawl', steps }],
      schematic: { kind: 'triangle', w: wing, h: depth, label: 'Shawl' },
      notes: ['Yarn overs at the edges and spine make a decorative eyelet line. That’s intended.', 'A shawl looks best on a needle 1–2 sizes larger than the yarn suggests.'],
    };
  }

  function buildSweater(spec, g, w) {
    const sz = SWEATER_SIZES[spec.size] || SWEATER_SIZES.M;
    const chest = (spec.custom && spec.custom.chest) || sz.chest;
    const ease = (FITS[spec.fit] || FITS.classic).ease;
    const fc = chest + ease;
    const spi = g.sts / 4, rpi = g.rows / 4;
    const bodyHalf = even(fc / 2 * spi);
    const u = even(Math.min(3.5, Math.max(1.5, fc * 0.05)) * spi); // underarm cast-on each side, grows with size
    const upperArm = chest * 0.32 + Math.max(2, ease * 0.5);
    const wrist = Math.max(7, chest * 0.2);
    const neck = Math.min(22, 16 + chest * 0.1);
    // Keep every section even so increases land evenly and rib works: N multiple of 4.
    const N = roundTo(neck * spi, 4);
    const s0 = even(N / 6);
    const f0 = N / 2 - s0;
    const F = bodyHalf - u;
    const S = even(upperArm * spi) - u;
    const needF = Math.max(0, Math.floor((F - f0) / 2));
    const needS = Math.max(0, (S - s0) / 2);
    const both = Math.min(needF, needS);
    const bodyOnly = needF - both; const sleeveOnly = needS - both;
    const front = f0 + 2 * needF; const sleeve = s0 + 2 * needS;
    const incRounds = both + bodyOnly + sleeveOnly;
    const yokeTarget = chest * 0.17 + 2.5;
    // Larger sizes: work body-only increases every round so the yoke isn't too deep.
    const fastBody = (incRounds * 2) / rpi > yokeTarget + 0.5 && bodyOnly > 0;
    const yokeRounds = (both + sleeveOnly) * 2 + bodyOnly * (fastBody ? 1 : 2);
    const yokeIn = yokeRounds / rpi;
    const under = (LENGTHS[spec.length] || LENGTHS.hip).under;
    const slvLen = (SLEEVES[spec.sleeve] || SLEEVES.long).len;
    const bodySts = 2 * (front + u);
    const sleeveSts = sleeve + u;
    const cuffSts = Math.min(sleeveSts, even(wrist * spi)); // both even
    const cuff = slvLen > 6 ? 2.5 : 1;
    const decs = Math.max(0, (sleeveSts - cuffSts) / 2);
    const slvRounds = Math.round((slvLen - cuff - 1) * rpi);
    const every = decs ? Math.max(2, Math.floor(slvRounds / decs)) : 0;
    const hem = 2;

    const neckStyle = spec.neck === 'v' ? 'v' : 'crew';
    const yoke = [];
    let neckSection = null, finishing = [];
    if (neckStyle === 'crew') {
      yoke.push(
        `With 16 in (40 cm) circular needle, CO ${N} sts. Join in the round without twisting; BOR is at the back left raglan.`,
        'Neckband: *K1, p1; rep from * to end. Work for 1 in (2.5 cm).',
        `Set-up round: K${f0} (back), pm, k${s0} (right sleeve), pm, k${f0} (front), pm, k${s0} (left sleeve). The BOR marker counts as the 4th marker.`,
        'Raise the back neck with German short rows so the front sits lower than the back (this is what makes it a crew neck rather than a boat neck):',
        '  Short row 1 (RS): Knit across the back and right sleeve, sm, k3 into the front, turn.',
        '  Short row 2 (WS): Make a double stitch (DS), purl back across the right sleeve, back and left sleeve, sm, p3 into the front, turn.',
        '  Short row 3 (RS): DS, knit to 3 sts past the previous turn (work the DS as one st), turn.',
        '  Short row 4 (WS): DS, purl to 3 sts past the previous turn, turn.',
        `  Work short rows 3–4 ${chest > 44 ? 'twice more' : 'once more'}. Then knit back to BOR, and knit one full round, working each DS as one st.`,
        'Now start the raglan increases. (Rounds below are counted from here.)');
    } else {
      // V-neck: work flat from 2 front sts each side, increase at neck edges, join when fronts meet.
      const vDepth = Math.min(9, chest * 0.1 + 3.5);
      const n = Math.max(0, (f0 - 4) / 2);
      const Rv = Math.round(vDepth * rpi / 2);
      const nAlt = Math.max(0, Math.min(n, Rv - n));
      const nEvery = n - nAlt;
      const usedRS = nEvery + 2 * nAlt;
      const edgeRows = Math.max(usedRS, Rv) * 2;
      const pick = f0 + 2 * s0 + 2 * Math.round(edgeRows * 0.75) + 1;
      yoke.push(
        `With 32 in (80 cm) circular needle, CO ${N - f0 + 4} sts. Do not join; you will work back and forth until the V is finished.`,
        `Set-up row (WS): P2 (front), pm, p${s0} (sleeve), pm, p${f0} (back), pm, p${s0} (sleeve), pm, p2 (front).`,
        'While working flat, every increase “round” below is a RS row and every plain “round” is a WS row (purl it).',
        `AT THE SAME TIME, shape the V on RS rows: K1, M1L at the start of the row and M1R, k1 at the end (2 neck sts increased).`,
        `  ${nEvery ? `Work a neck increase on every RS row ${nEvery} times` : ''}${nEvery && nAlt ? ', then ' : ''}${nAlt ? `on every other RS row ${nAlt} times` : ''} (${n} neck increases in all).`,
        ...(Rv > usedRS ? [`  Then work ${(Rv - usedRS) * 2} more rows without neck increases so the V reaches ${fmt(vDepth)} deep.`] : []),
        `  When the V is ${fmt(vDepth)} deep, at the end of a RS row, join to work in the round. The two fronts now meet at centre front; place BOR at the back left raglan as you pass it.`,
        'Continue the raglan increases in the round as below until the counts match.');
      neckSection = { h: 'V-neck band', steps: [
        `With 16 in (40 cm) circular needle and RS facing, pick up and knit around the neck starting at the back: about ${pick} sts (1 per st across back and sleeves, about 3 for every 4 rows down each side of the V, and 1 at the point). Place a marker on the point st.`,
        'Round 1: Work 1x1 rib to 1 st before the point st, then: slip 2 together knitwise, k1, pass 2 slipped sts over (centre double decrease), rib to end.',
        'Repeat Round 1 for 1 in (2.5 cm), keeping the rib lined up on each side of the point.',
        'BO loosely in rib, working the centre decrease once more as you go.'] };
    }
    if (both) yoke.push(`Increase round (body + sleeves): At each of the 4 raglan markers: knit to 1 st before marker, M1R, k1, sm, k1, M1L. Knit any remaining sts. (8 sts increased)`, `Next round: Knit.`, `Repeat these 2 rounds ${both} times total. (${N + 8 * both} sts)`);
    if (bodyOnly) yoke.push(`Body-only increase round: At each marker, work only the increase on the back or front side (skip the one on the sleeve side). (4 sts increased)`,
      ...(fastBody ? [`Work this round ${bodyOnly} times in a row (every round).`] : ['Next round: Knit.', `Repeat these 2 rounds ${bodyOnly} times total.`]));
    if (sleeveOnly) yoke.push(`Sleeve-only increase round: At each marker, work only the increase on the sleeve side. (4 sts increased)`, 'Next round: Knit.', `Repeat these 2 rounds ${sleeveOnly} times total.`);
    yoke.push(`You now have ${front} sts each for back and front and ${sleeve} sts for each sleeve (${2 * front + 2 * sleeve} sts).`);
    if (yokeIn < yokeTarget - 0.5) yoke.push(`Knit even until yoke measures ${fmt(yokeTarget)} from the back-neck cast-on${neckStyle === 'crew' ? ' (below the neckband)' : ''}.`);
    else yoke.push(`Yoke should measure about ${fmt(yokeIn)} from the back neck.${yokeIn > yokeTarget + 1.5 ? ' That is deeper than typical for this size; a looser gauge or smaller ease will shorten it.' : ''}`);

    const bodyS = [
      `Divide: Knit the back ${front} sts, place the next ${sleeve} sleeve sts on waste yarn, CO ${u} sts for the underarm, knit the front ${front} sts, place the last ${sleeve} sleeve sts on waste yarn, CO ${u} sts. (${bodySts} body sts)`,
      `Knit every round until body measures ${fmt(under - hem)} from the underarm.`,
      `Hem: Work 1x1 rib for ${fmt(hem)}. BO loosely in rib.`,
    ];
    const sleeveS = [
      `Place ${sleeve} held sts on double-pointed needles or a short circular. Starting at the centre of the underarm, pick up and knit ${u / 2} sts, knit the held sts, pick up and knit ${u / 2} sts. (${sleeveSts} sts) Join and pm for BOR.`,
      'Knit 1 in (2.5 cm).',
    ];
    if (decs) sleeveS.push(`Decrease round: K1, k2tog, knit to last 3 sts, ssk, k1. (2 sts decreased)`, `Work a decrease round every ${every} rounds ${decs} times total. (${cuffSts} sts)`);
    sleeveS.push(`Knit even until sleeve measures ${fmt(slvLen - cuff)} from the underarm.`, `Cuff: Work 1x1 rib for ${fmt(cuff)}. BO loosely in rib.`, 'Repeat for the second sleeve.');

    return {
      finished: `${neckStyle === 'v' ? 'V-neck' : 'Crew-neck'} pullover. Chest ${fmt(bodySts / spi)} (for a ${fmt(chest)} chest, ${ease} in ease). Length ${fmt(under + yokeTarget + 1)} from back neck.`,
      area: (bodySts / spi) * (under + Math.max(yokeIn, yokeTarget)) + 2 * (sleeveSts / spi) * slvLen * 0.85,
      stitchKey: 'stockinette',
      sections: [{ h: `Yoke (top-down raglan, ${neckStyle === 'v' ? 'V-neck' : 'crew neck'})`, steps: yoke }, { h: 'Body', steps: bodyS }, { h: 'Sleeves (make 2)', steps: sleeveS }, ...(neckSection ? [neckSection] : []), { h: 'Finishing', steps: ['Close any underarm gaps with the tail. Weave in ends. Wet block to measurements.'] }],
      schematic: { kind: 'sweater', w: bodySts / spi, h: under, yoke: Math.max(yokeIn, yokeTarget), sleeve: slvLen, neck: neckStyle, vDepth: Math.min(9, chest * 0.1 + 3.5), label: 'Sweater' },
      notes: ['Arm, wrist and neck sizes come from typical proportions for this chest size, not your own measurements. Check them before you start.',
        'Try it on as you go: top-down lets you check yoke depth and length before committing.',
        'This is a top-down raglan. Other constructions (saddle shoulder, set-in sleeve, drop shoulder) aren’t available yet.'],
    };
  }

  const BUILDERS = { scarf: buildScarf, washcloth: buildWashcloth, blanket: buildBlanket, cowl: buildCowl, hat: buildHat, shawl: buildShawl, sweater: buildSweater };

  // spec: { type, weight, stitch, size, custom, fit, length, sleeve, gauge:{sts,rows}, skeinYds, colors[], fiber, idea }
  function generate(spec) {
    const type = TYPES[spec.type] ? spec.type : 'scarf';
    const w = weightBy(spec.weight ?? 4);
    const g = gaugeFor(w.id, spec.gauge);
    const body = BUILDERS[type](spec, g, w);
    const h = header(spec, g, w);
    const yards = yardsForArea(body.area, g, body.stitchKey, 0.12);
    const yarn = yarnSummary(yards, w.id, spec.skeinYds);
    const used = new Set();
    const allText = body.sections.flatMap((s) => s.steps).join(' ');
    Object.keys(ABBR).forEach((k) => { if (new RegExp(`(^|[^A-Za-z])${k}([^A-Za-z]|$)`).test(allText)) used.add(k); });
    return {
      type, typeName: TYPES[type].name, skill: SKILL[TYPES[type].skill],
      weight: w, gauge: g, ...h, yarn,
      stitchName: (STITCHES[body.stitchKey] || {}).name,
      finished: body.finished, sections: body.sections, schematic: body.schematic, notes: body.notes || [],
      abbreviations: [...used].map((k) => ({ k, v: ABBR[k] })),
      colors: spec.colors || [], fiber: spec.fiber || '', idea: spec.idea || '', reference: spec.reference || null,
    };
  }

  // ---------- Idea parsing (keyword, not AI) ----------
  const TYPE_WORDS = {
    hat: ['hat', 'beanie', 'toque', 'tuque', 'cap', 'bonnet', 'slouchy', 'pom'],
    scarf: ['scarf', 'scarves', 'muffler'],
    cowl: ['cowl', 'snood', 'infinity', 'neckwarmer', 'neck warmer', 'gaiter'],
    blanket: ['blanket', 'afghan', 'throw', 'baby blanket', 'quilt', 'lovey'],
    washcloth: ['washcloth', 'dishcloth', 'dish cloth', 'facecloth', 'cloth', 'potholder'],
    shawl: ['shawl', 'wrap', 'shawlette', 'kerchief', 'stole'],
    sweater: ['sweater', 'jumper', 'pullover', 'raglan', 'jersey', 'cardigan'],
  };
  const WEIGHT_WORDS = [
    [7, ['jumbo', 'arm knit']], [6, ['super bulky', 'super chunky', 'roving']], [5, ['bulky', 'chunky']],
    [4, ['worsted', 'aran', 'medium']], [3, ['dk', 'double knit', 'light worsted']], [2, ['sport']],
    [1, ['fingering', 'sock yarn', 'sock', '4 ply', '4-ply']], [0, ['lace weight', 'laceweight', 'cobweb']],
  ];
  const STITCH_WORDS = [['rib2', ['2x2']], ['rib1', ['1x1']], ['rib2', ['rib', 'ribbed', 'ribbing']], ['seed', ['seed', 'moss']], ['garter', ['garter']], ['stockinette', ['stockinette', 'stocking stitch', 'smooth', 'plain']]];
  const COLOR_WORDS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'violet', 'lavender', 'lilac', 'plum', 'pink', 'magenta', 'brown', 'tan', 'beige', 'cream', 'ivory', 'white', 'black', 'grey', 'gray', 'charcoal', 'navy', 'teal', 'turquoise', 'mustard', 'rust', 'burgundy', 'maroon', 'olive', 'sage', 'mint', 'coral', 'gold', 'silver', 'oatmeal', 'rainbow', 'striped', 'stripes'];
  const FIBER_WORDS = ['merino', 'wool', 'cotton', 'acrylic', 'alpaca', 'mohair', 'cashmere', 'silk', 'linen', 'bamboo', 'superwash'];
  const SIZE_WORDS = [['baby', ['baby', 'newborn', 'infant']], ['toddler', ['toddler']], ['child', ['child', 'kid', 'kids', 'children', 'youth']], ['adultL', ['man', "men's", 'mens', 'husband', 'dad', 'father', 'boyfriend', 'brother', 'grandpa', 'large', 'xl', 'big']], ['adultS', ['woman', "women's", 'womens', 'wife', 'mom', 'mum', 'mother', 'girlfriend', 'sister', 'grandma', 'adult', 'teen']]];

  // Things people ask for that v1 can't make. We say so instead of silently substituting.
  const UNSUPPORTED = [
    { words: ['saddle shoulder', 'saddle'], asked: 'saddle shoulders', instead: 'a top-down raglan (diagonal seam lines from neck to underarm)' },
    { words: ['set in sleeve', 'set in', 'drop shoulder', 'drop sleeve'], asked: 'that sleeve construction', instead: 'a top-down raglan' },
    { words: ['bottom up', 'seamed', 'in pieces'], asked: 'bottom-up / seamed construction', instead: 'a seamless top-down pattern' },
    { words: ['circular yoke', 'yoke sweater', 'icelandic', 'lopapeysa'], asked: 'a circular yoke', instead: 'a raglan yoke' },
    { words: ['cardigan', 'button band', 'zip'], asked: 'a cardigan', instead: 'a pullover' },
    { words: ['boat neck', 'boatneck', 'turtleneck', 'turtle neck', 'mock neck', 'cowl neck', 'funnel neck', 'scoop neck', 'collar', 'hood', 'hoodie'], asked: 'that neckline', instead: 'a crew neck or V-neck (you can pick)' },
    { words: ['cable', 'cables', 'cabled', 'aran pattern'], asked: 'cables', instead: 'the plain stitch you choose' },
    { words: ['lace', 'lacy', 'eyelet'], asked: 'lace patterns', instead: 'the plain stitch you choose', unlessWeight: true },
    { words: ['fair isle', 'colorwork', 'colourwork', 'stranded', 'intarsia', 'nordic', 'snowflake'], asked: 'colourwork', instead: 'a single-colour pattern' },
    { words: ['brioche', 'twisted stitch', 'bobble', 'bobbles'], asked: 'that stitch', instead: 'the plain stitch you choose' },
    { words: ['sock', 'socks', 'mitten', 'mittens', 'glove', 'gloves', 'slipper', 'slippers', 'vest', 'tank', 'dress', 'skirt', 'toy', 'amigurumi', 'pillow', 'bag'], asked: 'that kind of project', instead: 'one of the 7 project types', notWeight: true },
  ];

  function has(text, word) {
    return new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text);
  }

  function parseIdea(raw) {
    const text = ` ${String(raw || '').toLowerCase().replace(/[-_/+]+/g, ' ')} `;
    const out = { found: [] };
    for (const [t, words] of Object.entries(TYPE_WORDS)) if (words.some((wd) => has(text, wd))) { out.type = t; out.found.push(TYPES[t].name.toLowerCase()); break; }
    for (const [id, words] of WEIGHT_WORDS) if (words.some((wd) => has(text, wd))) { out.weight = id; out.found.push(`${WEIGHTS[id].name.toLowerCase()} yarn`); break; }
    for (const [k, words] of STITCH_WORDS) if (words.some((wd) => has(text, wd))) { out.stitch = k; out.found.push(STITCHES[k].name.toLowerCase()); break; }
    out.colors = COLOR_WORDS.filter((c) => has(text, c));
    if (out.colors.length) out.found.push(out.colors.join(', '));
    out.fiber = FIBER_WORDS.find((f) => has(text, f)) || '';
    if (out.fiber) out.found.push(out.fiber);
    for (const [k, words] of SIZE_WORDS) if (words.some((wd) => has(text, wd))) { out.sizeHint = k; out.found.push(k === 'adultL' ? 'larger adult size' : k === 'adultS' ? 'adult size' : k); break; }
    if (has(text, 'slouchy') || has(text, 'slouch')) out.slouch = true;
    if (/\bv ?neck|\bvneck/.test(text)) out.neck = 'v';
    else if (/\b(crew|round) ?neck/.test(text)) out.neck = 'crew';
    if (/long ?sleeve/.test(text)) out.sleeve = 'long';
    else if (/short ?sleeve/.test(text)) out.sleeve = 'short';
    else if (/3 4 sleeve|three quarter|elbow/.test(text)) out.sleeve = 'three';
    if (has(text, 'cropped') || has(text, 'crop')) out.length = 'cropped';
    else if (has(text, 'tunic')) out.length = 'tunic';
    if (out.neck) out.found.push(out.neck === 'v' ? 'V-neck' : 'crew neck');
    if (out.sleeve) out.found.push(out.sleeve === 'long' ? 'long sleeves' : out.sleeve === 'short' ? 'short sleeves' : '3/4 sleeves');
    const noYarnWords = text.replace(/sock (yarn|weight)|lace ?weight|lace yarn/g, ' ');
    out.unsupported = UNSUPPORTED.filter((u) => u.words.some((wd) => has(noYarnWords, wd))).map((u) => ({ asked: u.asked, instead: u.instead }));
    return out;
  }

  // Pull words out of a URL so a link can pre-fill answers without fetching it.
  function parseLink(url) {
    try {
      const u = new URL(url.trim());
      const words = decodeURIComponent(u.pathname + ' ' + u.search).replace(/[^a-zA-Z0-9 ]+/g, ' ');
      return { host: u.hostname.replace(/^www\./, ''), words, ...parseIdea(words) };
    } catch (e) { return null; }
  }

  const api = { WEIGHTS, STITCHES, ABBR, SKILL, TYPES, HAT_SIZES, BLANKET_SIZES, SCARF_SIZES, COWL_SIZES, SHAWL_SIZES, SWEATER_SIZES, FITS, LENGTHS, SLEEVES,
    weightBy, weightForGauge, gaugeFor, stitchSpacing, yarnPerStitch, yardsForArea, calculate, generate, parseIdea, parseLink, fmt, cm };
  root.KnitWit = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
