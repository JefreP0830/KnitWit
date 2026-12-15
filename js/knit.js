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

  // Stitch patterns come from the chart library (js/stitches.js): every stitch is a chart,
  // and its written rows are generated from that chart.
  const SL = root.KnitWitStitches || (typeof require !== 'undefined' ? require('./stitches.js') : null);
  const STITCHES = {};
  Object.keys(SL.LIB).forEach((k) => { STITCHES[k] = SL.asStitch(k); });
  // One-line description of a stitch whose rounds are all the same (used for brims).
  const everyRnd = (k) => STITCHES[k].rnd[0].replace(/^Round 1: /, '');

  // CYC abbreviations used by the generator.
  const ABBR = {
    BO: 'bind off', CO: 'cast on', k: 'knit', p: 'purl', k2tog: 'knit 2 stitches together (1 st decreased, leans right)',
    ssk: 'slip, slip, knit: slip 2 sts knitwise one at a time, knit them together through back loops (1 st decreased, leans left)',
    yo: 'yarn over (1 st increased, makes a hole)', M1L: 'make 1 left: lift bar between sts from front, knit through back loop (1 st increased)',
    M1R: 'make 1 right: lift bar between sts from back, knit through front loop (1 st increased)', kfb: 'knit into front and back of same st (1 st increased)',
    pm: 'place marker', sm: 'slip marker', rep: 'repeat', rnd: 'round', RS: 'right side', WS: 'wrong side', st: 'stitch', sts: 'stitches',
    C4F: 'cable 4 front (see chart key)', C4B: 'cable 4 back (see chart key)', C6F: 'slip 3 sts to cable needle, hold in front, k3, then k3 from cable needle', C6B: 'slip 3 sts to cable needle, hold in back, k3, then k3 from cable needle',
    MB: 'make bobble: (k1, yo, k1, yo, k1) into 1 st, turn, p5, turn, k5, pass 4 sts over the first', k1tbl: 'knit 1 through the back loop (twisted)', p1tbl: 'purl 1 through the back loop', ssp: 'slip, slip, purl 2 together through back loops',
    sl1yo: 'brioche slip: yarn to front, slip 1 purlwise, yarn goes over the needle', brk: 'brioche knit: knit the slipped st together with its yarn over', brp: 'brioche purl: purl the slipped st together with its yarn over', tbl: 'through the back loop', cdd: 'centred double decrease',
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
  const SWEATER_SIZES = (root.KnitWitSweater || (typeof require !== 'undefined' ? require('./sweater.js') : {})).SIZES;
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

  // Wrap pattern rows with b garter sts each side, separated by markers.
  function frame(lines, b) {
    return lines.map((r) => {
      const m = r.match(/^((?:Row \d+ \((?:RS|WS)\)|Set-up row(?: \(WS\))?): )(.*?)\.?( \(.*\))?$/);
      if (!m) return r;
      let body = m[2].replace(/^(\*?\[?)([A-Z])([a-z0-9]*)(?=[\s,;\]]|$)/, (x, a, c, rest) => a + c.toLowerCase() + rest)
        .replace(/^Knit\b/, 'knit').replace(/^Purl\b/, 'purl')
        .replace(/^(knit|purl)( with colour [AB])?$/, '$1$2 to marker')
        .replace(/ to end$/, ' to marker')
        .replace(/ to last st, /, ' to 1 st before marker, ')
        .replace(/ to last (\d+) sts, /, ' to $1 sts before marker, ')
        .replace(/ every st$/, ' to marker');
      return `${m[1]}K${b}, sm, ${body}, sm, k${b}.${m[3] || ''}`;
    });
  }
  const lcm = (a, b) => { const gcd = (x, y) => (y ? gcd(y, x % y) : x); return a / gcd(a, b) * b; };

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
    if (border) steps.push(`Set-up row (RS): K4, pm, knit to last 4 sts, pm, k4.`);
    const rowsText = border ? (stKey === 'stockinette' ? ['Row 1 (RS): Knit.', 'Row 2 (WS): K4, purl to last 4 sts, k4.'] : frame(st.flat, 4)) : st.flat;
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
      `Set up (RS): K${bSts}, pm, knit ${bodySts}, pm, k${bSts}.`,
      `Keep the first and last ${bSts} sts in garter (knit every row) and work the centre ${bodySts} sts in ${st.name} from the chart:`,
      ...frame(st.flat, bSts).map((r) => '  ' + r),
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
    const bodyKey = spec.stitch in STITCHES ? spec.stitch : 'stockinette';
    const body = STITCHES[bodyKey];
    const brimStKey = spec.stitch === 'rib1' || spec.stitch === 'twisted' ? spec.stitch : 'rib2';
    const rib = STITCHES[brimStKey];
    const L0 = lcm(rib.round, body.round), L8 = lcm(L0, 8);
    const co = roundTo(finished * g.sts / 4, L8 <= 24 ? L8 : L0);
    const co8 = co % 8 ? co - (co % 8) : co; // crown needs a multiple of 8
    const sec = co8 / 8;
    const coRib = co;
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
    steps.push(`Brim: ${everyRnd(brimStKey)} Work this for ${fmt(brim)}.`);
    if (bodyKey !== brimStKey) {
      steps.push(`Body: Work in ${body.name}:`); body.rnd.forEach((r) => steps.push('  ' + r));
    } else {
      steps.push('Body: Continue in rib.');
    }
    steps.push(`Continue until hat measures ${fmt(brim + bodyIn)} from CO edge.`);
    const crown = [`Switch to double-pointed needles (or magic loop) when sts no longer fit the circular. Knit every non-decrease round.`];
    if (co8 !== co) crown.push(`Prep round: Knit, working k2tog ${co - co8} times evenly spaced. (${co8} sts)`);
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
        ...(body.colours > 1 ? ['Work the crown in colour A only.'] : [])],
      crownChart: SL.crownChart(sec, rounds.map((r) => !!r.dec)), worked: 'round',
    };
  }

  function buildShawl(spec, g, w) {
    const size = spec.custom || SHAWL_SIZES[spec.size] || SHAWL_SIZES.shawlette;
    const wing = size.wing, depth = wing / 2;
    const rows = even(depth * g.rows / 4 * 1.25);
    const finalSts = 9 + 4 * (rows / 2);
    const body = spec.stitch === 'stockinette' || spec.stitch === 'eyelet' || spec.stitch === 'lace' ? (spec.stitch === 'lace' ? 'eyelet' : spec.stitch) : 'garter';
    const ws = body === 'garter' ? 'Knit.' : 'K3, purl to last 3 sts, k3.';
    const steps = [
      'Garter tab: CO 3 sts. Knit 6 rows.',
      'Turn the strip 90° and pick up and knit 3 sts along the side (one in each garter ridge), then turn again and pick up and knit 3 sts from the CO edge. (9 sts)',
      'Set-up (WS): K3, p1, pm, p1 (centre st), pm, p1, k3.',
      'Row 1 (RS): K3, yo, knit to marker, yo, sm, k1, sm, yo, knit to last 3 sts, yo, k3. (4 sts increased)',
      `Row 2 (WS): ${ws}`,
      ...(body === 'eyelet' ? ['Eyelet row (RS), work this in place of Row 1 every 6th row: K3, yo, *k2tog, yo; rep from * to 1 st before marker, k1, yo, sm, k1, sm, yo, k1, *yo, ssk; rep from * to last 3 sts, yo, k3. (4 sts increased, same as Row 1)'] : []),
      `Repeat Rows 1–2${body === 'eyelet' ? ' (with an eyelet row every 6th row)' : ''} until the centre spine measures ${fmt(depth)} from the tab, about ${rows} rows (approx ${finalSts} sts).`,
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

  function buildSweater(spec, g) {
    const SW = root.KnitWitSweater || (typeof require !== 'undefined' ? require('./sweater.js') : null);
    return SW.build(spec, g);
  }

  const BUILDERS = { scarf: buildScarf, washcloth: buildWashcloth, blanket: buildBlanket, cowl: buildCowl, hat: buildHat, shawl: buildShawl, sweater: buildSweater };
  const PROJ = root.KnitWitProjects || (typeof require !== 'undefined' ? require('./projects.js') : { TYPES: {} });
  Object.entries(PROJ.TYPES).forEach(([k, v]) => { TYPES[k] = { name: v.name, skill: v.skill, blurb: v.blurb }; BUILDERS[k] = v.build; });

  // spec: { type, weight, stitch, size, custom, fit, length, sleeve, gauge:{sts,rows}, skeinYds, colors[], fiber, idea }
  // Types whose builders write the main fabric as stockinette; a chosen pattern stitch is layered on.
  const OVERLAY = {
    sweater: 'body and sleeves', vest: 'front and back', tank: 'front and back', dress: 'bodice and skirt', skirt: 'skirt',
    mittens: 'hand (keep the thumb plain)', gloves: 'hand (keep the thumb and fingers plain)', socks: 'leg and the top of the foot (keep the heel, sole and toe plain)',
    slippers: 'leg and the top of the foot (keep the heel, sole and toe plain)', tam: 'body below the crown', bag: 'sides',
  };
  const ROUND_TYPES = ['hat', 'cowl', 'mittens', 'gloves', 'socks', 'slippers', 'tam', 'skirt', 'dress', 'bag'];
  function workedMode(type, spec, body) {
    if (body.worked) return body.worked;
    if (type === 'sweater') {
      const SW = root.KnitWitSweater || require('./sweater.js');
      const kind = SW.CONSTRUCTIONS[spec.construction] ? spec.construction : 'raglan';
      const dir = SW.CONSTRUCTIONS[kind].dirs.includes(spec.direction) ? spec.direction : SW.CONSTRUCTIONS[kind].dirs[0];
      return dir === 'bottom' && kind !== 'raglan' && kind !== 'yoke' ? 'flat' : 'round';
    }
    return ROUND_TYPES.includes(type) ? 'round' : 'flat';
  }

  // spec: { type, weight, stitch, size, custom, fit, length, sleeve, gauge:{sts,rows}, skeinYds, colors[], fiber, idea }
  function generate(spec) {
    const type = TYPES[spec.type] ? spec.type : 'scarf';
    const w = weightBy(spec.weight ?? 4);
    const g0 = gaugeFor(w.id, spec.gauge);
    const want = STITCHES[spec.stitch] ? spec.stitch : null;
    const wantSt = want ? STITCHES[want] : null;
    // Textured stitches change how many stitches fit in an inch. Builders get the pattern-stitch gauge.
    const gf = wantSt ? wantSt.gaugeFactor || 1 : 1;
    const g = gf === 1 ? g0 : { ...g0, sts: r1(g0.sts * gf), stockinette: g0.sts };
    const body = BUILDERS[type](spec, g, w);
    const h = header(spec, g0, w);
    const notes = [...(body.notes || [])];
    let sections = body.sections;
    const mode = workedMode(type, spec, body);
    if (want && OVERLAY[type] && body.stitchKey !== want && want !== 'stockinette') {
      const st = STITCHES[want];
      body.stitchKey = want;
      sections = [{ h: `Pattern stitch: ${st.name}`, steps: [
        `Work the ${OVERLAY[type]} in ${st.name} from the chart below wherever the steps say stockinette or "knit". Ribbing, bands and edges stay as written.`,
        ...(st.round > 1 ? [`One repeat is ${st.round} sts wide and ${SL.LIB[want].rows.length} ${mode === 'round' ? 'rounds' : 'rows'} tall. Centre a repeat on each piece and work leftover sts at the sides in stockinette.`,
          'When increases or decreases change the count, work new sts into the pattern once there are enough for a full repeat; until then work them in stockinette.'] : [`Repeat these ${SL.LIB[want].rows.length} ${mode === 'round' ? 'rounds' : 'rows'} all the way up.`]),
        ...st[mode === 'round' ? 'rnd' : 'flat'].map((r) => '  ' + r),
      ] }, ...sections];
    }
    const finalKey = body.stitchKey;
    const fst = STITCHES[finalKey] || STITCHES.stockinette;
    if (gf !== 1) notes.push(`${fst.name} ${gf > 1 ? 'pulls in' : 'spreads out'}: the stitch counts use about ${g.sts} sts per 4 in (10 cm) in pattern, from ${g0.sts} in stockinette. Swatch in pattern and match that.`);
    if (fst.colours > 1) notes.push(`You need two colours: A (main) and B (contrast). Split the yarn total about ${finalKey === 'stripes' ? '50/50' : '60/40'}.`);
    if (fst.note) notes.push(fst.note);
    if (fst.roundOnly && mode === 'flat') notes.push('Stranded colourwork worked flat means purling with two colours on WS rows. Keep floats loose, and read WS chart rows left to right.');
    const yards = yardsForArea(body.area, g, finalKey, 0.12);
    const yarn = yarnSummary(yards, w.id, spec.skeinYds);
    // Charts: the main stitch, plus shaping where the builder provides one.
    const charts = [SL.chartFor(STITCHES[finalKey] ? finalKey : 'stockinette', mode)];
    if (body.crownChart) charts.push(body.crownChart);
    if (type === 'hat' && finalKey !== 'rib1' && finalKey !== 'rib2' && finalKey !== 'twisted') charts.splice(1, 0, { ...SL.chartFor(spec.stitch === 'twisted' ? 'twisted' : 'rib2', 'round'), title: 'Brim chart' });
    const used = new Set();
    const allText = sections.flatMap((s) => s.steps).join(' ') + ' ' + charts.flatMap((c) => c.written).join(' ');
    Object.keys(ABBR).forEach((k) => { if (new RegExp(`(^|[^A-Za-z0-9])${k}([^A-Za-z0-9]|$)`).test(allText)) used.add(k); });
    return {
      type, typeName: TYPES[type].name, skill: SKILL[Math.max(body.skill ?? TYPES[type].skill, fst.level || 0)],
      weight: w, gauge: g, ...h, yarn,
      stitchName: fst.name, stitchKey: finalKey, worked: mode,
      finished: body.finished, sections, schematic: body.schematic, notes, charts,
      abbreviations: [...used].map((k) => ({ k, v: ABBR[k] })),
      colors: spec.colors || [], fiber: spec.fiber || '', idea: spec.idea || '', reference: spec.reference || null,
    };
  }

  // ---------- Idea parsing (keyword, not AI) ----------
  const TYPE_WORDS = {
    tam: ['tam', 'beret', 'tam o shanter'],
    hat: ['hat', 'beanie', 'toque', 'tuque', 'cap', 'bonnet', 'slouchy', 'pom'],
    scarf: ['scarf', 'scarves', 'muffler'],
    cowl: ['cowl', 'snood', 'infinity', 'neckwarmer', 'neck warmer', 'gaiter'],
    blanket: ['blanket', 'afghan', 'throw', 'baby blanket', 'quilt', 'lovey'],
    washcloth: ['washcloth', 'dishcloth', 'dish cloth', 'facecloth', 'cloth', 'potholder'],
    shawl: ['shawl', 'wrap', 'shawlette', 'kerchief', 'stole'],
    mittens: ['mitten', 'mittens', 'mitts'], gloves: ['glove', 'gloves', 'fingerless'], slippers: ['slipper', 'slippers', 'house socks'],
    socks: ['sock', 'socks'], tank: ['tank', 'tank top', 'camisole', 'cami', 'shell'],
    vest: ['vest', 'waistcoat', 'sleeveless', 'slipover', 'tank'], pillow: ['pillow', 'cushion', 'pillow cover'], bag: ['bag', 'tote', 'purse', 'pouch', 'market bag'],
    dress: ['dress', 'tunic dress', 'sweater dress'], skirt: ['skirt'], toy: ['toy', 'teddy', 'bear', 'amigurumi', 'stuffed', 'plush', 'doll'],
    sweater: ['sweater', 'jumper', 'pullover', 'raglan', 'jersey', 'cardigan', 'cardi', 'hoodie', 'top', 'jacket'],
  };
  const WEIGHT_WORDS = [
    [7, ['jumbo', 'arm knit']], [6, ['super bulky', 'super chunky', 'roving']], [5, ['bulky', 'chunky']],
    [4, ['worsted', 'aran', 'medium']], [3, ['dk', 'double knit', 'light worsted']], [2, ['sport']],
    [1, ['fingering', 'sock yarn', 'sock', '4 ply', '4-ply']], [0, ['lace weight', 'laceweight', 'cobweb']],
  ];
  const STITCH_WORDS = [['fairisle', ['fair isle', 'fairisle', 'colorwork', 'colourwork', 'stranded', 'nordic', 'snowflake', 'intarsia', 'norwegian']], ['cable', ['cable', 'cables', 'cabled', 'aran pattern', 'aran sweater', 'fisherman']], ['brioche', ['brioche']], ['bobble', ['bobble', 'bobbles', 'popcorn']], ['twisted', ['twisted', 'twisted rib', 'twisted stitch']], ['lace', ['lace', 'lacy', 'feather and fan', 'old shale']], ['eyelet', ['eyelet', 'eyelets']], ['stripes', ['stripe', 'stripes', 'striped']], ['rib2', ['2x2']], ['rib1', ['1x1']], ['rib2', ['rib', 'ribbed', 'ribbing']], ['seed', ['seed', 'moss']], ['garter', ['garter']], ['stockinette', ['stockinette', 'stocking stitch', 'smooth', 'plain']]];
  const COLOR_WORDS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'violet', 'lavender', 'lilac', 'plum', 'pink', 'magenta', 'brown', 'tan', 'beige', 'cream', 'ivory', 'white', 'black', 'grey', 'gray', 'charcoal', 'navy', 'teal', 'turquoise', 'mustard', 'rust', 'burgundy', 'maroon', 'olive', 'sage', 'mint', 'coral', 'gold', 'silver', 'oatmeal', 'rainbow', 'striped', 'stripes'];
  const FIBER_WORDS = ['merino', 'wool', 'cotton', 'acrylic', 'alpaca', 'mohair', 'cashmere', 'silk', 'linen', 'bamboo', 'superwash'];
  const SIZE_WORDS = [['baby', ['baby', 'newborn', 'infant']], ['toddler', ['toddler']], ['child', ['child', 'kid', 'kids', 'children', 'youth']], ['adultL', ['man', "men's", 'mens', 'husband', 'dad', 'father', 'boyfriend', 'brother', 'grandpa', 'large', 'xl', 'big']], ['adultS', ['woman', "women's", 'womens', 'wife', 'mom', 'mum', 'mother', 'girlfriend', 'sister', 'grandma', 'adult', 'teen']]];

  // Things people ask for that v1 can't make. We say so instead of silently substituting.
  const UNSUPPORTED = [
    { words: ['crochet', 'crocheted', 'granny square', 'tunisian'], asked: 'crochet', instead: 'a knitted version (KnitWit writes knitting patterns)' },
  ];

  function has(text, word) {
    return new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text);
  }

  function parseIdea(raw) {
    const text = ` ${String(raw || '').toLowerCase().replace(/[-_/+]+/g, ' ')} `;
    const out = { found: [] };
    const typeText = text.replace(/sock (yarn|weight)|cowl ?neck|boat ?neck|turtle ?neck|top ?down|cap sleeve/g, ' ');
    for (const [t, words] of Object.entries(TYPE_WORDS)) if (words.some((wd) => has(typeText, wd))) { out.type = t; out.found.push(TYPES[t].name.toLowerCase()); break; }
    for (const [id, words] of WEIGHT_WORDS) if (words.some((wd) => has(text, wd))) { out.weight = id; out.found.push(`${WEIGHTS[id].name.toLowerCase()} yarn`); break; }
    for (const [k, words] of STITCH_WORDS) if (words.some((wd) => has(text, wd))) { out.stitch = k; out.found.push(STITCHES[k].name.toLowerCase()); break; }
    out.colors = COLOR_WORDS.filter((c) => has(text, c));
    if (out.colors.length) out.found.push(out.colors.join(', '));
    out.fiber = FIBER_WORDS.find((f) => has(text, f)) || '';
    if (out.fiber) out.found.push(out.fiber);
    for (const [k, words] of SIZE_WORDS) if (words.some((wd) => has(text, wd))) { out.sizeHint = k; out.found.push(k === 'adultL' ? 'larger adult size' : k === 'adultS' ? 'adult size' : k); break; }
    if (has(text, 'slouchy') || has(text, 'slouch')) out.slouch = true;
    const NECKW = [['v', /\bv ?neck|\bvneck/], ['turtle', /turtle ?neck|roll ?neck|polo neck/], ['mock', /mock ?neck|funnel/], ['cowl', /cowl ?neck/], ['boat', /boat ?neck|bateau/],
      ['scoop', /scoop/], ['hood', /\bhood|hoodie/], ['collar', /collar|polo\b/], ['crew', /(crew|round) ?neck/]];
    for (const [k, re] of NECKW) if (re.test(text)) { out.neck = k; break; }
    const CONW = [['saddle', /saddle/], ['moddrop', /modified drop/], ['drop', /drop ?(shoulder|sleeve)/], ['setin', /set ?in/], ['yoke', /yoke|icelandic|lopapeysa|nordic yoke/], ['raglan', /raglan/]];
    for (const [k, re] of CONW) if (re.test(text)) { out.construction = k; break; }
    const lenW = text.match(/\b(mini|knee|midi|maxi)\b/); if (lenW) out.skirtLen = lenW[1];
    if (/fingerless/.test(text)) out.fingerless = true;
    const num = text.match(/(\d+(?:\.\d+)?) ?(inch|inches|in|cm)\b/); if (num) out.number = num[2] === 'cm' ? +num[1] / 2.54 : +num[1];
    if (/top ?down/.test(text)) out.direction = 'top';
    else if (/bottom ?up|seamed|in pieces|flat pieces/.test(text)) out.direction = 'bottom';
    if (/cardigan|cardi\b|button|zip/.test(text)) { out.cardigan = true; if (!out.type) out.type = 'sweater'; }
    else if (/pullover|jumper/.test(text)) out.cardigan = false;
    if ((out.neck || out.construction) && !out.type) { out.type = 'sweater'; out.found.unshift('sweater'); }
    if (/long ?sleeve/.test(text)) out.sleeve = 'long';
    else if (/short ?sleeve/.test(text)) out.sleeve = 'short';
    else if (/3 4 sleeve|three quarter|elbow/.test(text)) out.sleeve = 'three';
    if (has(text, 'cropped') || has(text, 'crop')) out.length = 'cropped';
    else if (has(text, 'tunic')) out.length = 'tunic';
    if (out.neck) out.found.push(((root.KnitWitSweater || {}).NECKS || {})[out.neck] || out.neck);
    if (out.construction) out.found.push(((root.KnitWitSweater || {}).CONSTRUCTIONS || {})[out.construction]?.label.toLowerCase() || out.construction);
    if (out.direction) out.found.push(out.direction === 'top' ? 'top-down' : 'bottom-up');
    if (out.cardigan) out.found.push('cardigan');
    if (out.sleeve) out.found.push(out.sleeve === 'long' ? 'long sleeves' : out.sleeve === 'short' ? 'short sleeves' : '3/4 sleeves');
    const noYarnWords = text.replace(/sock (yarn|weight)|lace ?weight|lace yarn/g, ' ');
    if (out.stitch === 'lace' && /lace ?weight|lace yarn/.test(text) && !/lace (pattern|stitch|shawl|scarf)|lacy/.test(text.replace(/lace ?weight|lace yarn/g, ''))) { delete out.stitch; out.found = out.found.filter((f) => f !== 'feather and fan lace'); }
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

  const api = { WEIGHTS, STITCHES, SL, ABBR, SKILL, TYPES, HAT_SIZES, BLANKET_SIZES, SCARF_SIZES, COWL_SIZES, SHAWL_SIZES, SWEATER_SIZES, FITS, LENGTHS, SLEEVES,
    weightBy, weightForGauge, gaugeFor, stitchSpacing, yarnPerStitch, yardsForArea, calculate, generate, parseIdea, parseLink, fmt, cm };
  root.KnitWit = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
