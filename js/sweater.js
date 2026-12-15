/* KnitWit sweater engine.
 * Modelled on the structure of Ann Budd's Handy Books (gauge x size x construction,
 * with neckline and cardigan variations). All numbers are computed here from body
 * proportions; nothing is copied from her charts.
 * Constructions: raglan, yoke, saddle, setin (top-down or bottom-up), drop, moddrop (bottom-up pieces).
 */
(function (root) {
  'use strict';

  const r1 = (n) => Math.round(n * 10) / 10;
  const cmv = (i) => Math.round(i * 2.54 * 10) / 10;
  const fmt = (i) => `${r1(i)} in (${cmv(i)} cm)`;
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  const odd = (n) => Math.max(1, Math.round((n - 1) / 2) * 2 + 1);
  const mult = (n, m) => Math.max(m, Math.round(n / m) * m);

  // Child sizes follow Budd's range starting at a 2-year-old; adults to a 54+ in chest.
  const SIZES = {
    c2: { label: 'Child 2 (chest 21 in)', chest: 21 }, c4: { label: 'Child 4 (chest 23 in)', chest: 23 },
    c6: { label: 'Child 6 (chest 25 in)', chest: 25 }, c8: { label: 'Child 8 (chest 27 in)', chest: 27 },
    c10: { label: 'Child 10 (chest 28.5 in)', chest: 28.5 }, c12: { label: 'Child 12 (chest 30 in)', chest: 30 },
    XS: { label: 'Adult XS (chest 31 in)', chest: 31 }, S: { label: 'Adult S (chest 35 in)', chest: 35 },
    M: { label: 'Adult M (chest 39 in)', chest: 39 }, L: { label: 'Adult L (chest 43 in)', chest: 43 },
    XL: { label: 'Adult XL (chest 47 in)', chest: 47 }, '2XL': { label: 'Adult 2XL (chest 51 in)', chest: 51 },
    '3XL': { label: 'Adult 3XL (chest 55 in)', chest: 55 },
  };
  const CONSTRUCTIONS = {
    raglan:  { label: 'Raglan', sub: 'Diagonal lines neck to underarm', dirs: ['top', 'bottom'] },
    yoke:    { label: 'Circular yoke', sub: 'Round yoke, great for colourwork', dirs: ['top', 'bottom'] },
    saddle:  { label: 'Saddle shoulder', sub: 'A strap across each shoulder', dirs: ['top', 'bottom'] },
    setin:   { label: 'Set-in sleeve', sub: 'Tailored, shaped armholes', dirs: ['top', 'bottom'] },
    moddrop: { label: 'Modified drop shoulder', sub: 'Squared-off armhole, relaxed', dirs: ['bottom'] },
    drop:    { label: 'Drop shoulder', sub: 'Simplest: straight pieces', dirs: ['bottom'] },
  };
  const NECKS = {
    crew: 'Crew neck', v: 'V-neck', scoop: 'Scoop neck', boat: 'Boat neck', mock: 'Mock neck',
    turtle: 'Turtleneck', cowl: 'Cowl neck', collar: 'Fold-over collar', hood: 'Hood',
  };

  // "*K3, M1L; rep from * 28 times, then *K2, M1L; rep from * 2 times" for evenly spaced changes.
  function evenly(cur, n, op) {
    const a = Math.floor(cur / n), extra = cur - a * n;
    const seg = (k, x) => `*K${k}, ${op}; rep from * ${x} time${x === 1 ? '' : 's'}`;
    return extra ? `${seg(a + 1 - (op === 'k2tog' ? 2 : 0), extra)}, then ${seg(a - (op === 'k2tog' ? 2 : 0), n - extra)}` : seg(a - (op === 'k2tog' ? 2 : 0), n);
  }

  // Spread n events over R rows/rounds: "every k rows a times, then every k+1 rows b times".
  function spread(n, R, unit, step = 1) {
    if (n <= 0) return '';
    let k = Math.max(step, Math.floor(R / n / step) * step);
    let b = Math.max(0, Math.min(n, Math.floor((R - k * n) / step)));
    const a = n - b;
    const p = (x, kk) => `every ${kk === 1 ? '' : kk + ' '}${unit}${kk === 1 ? '' : 's'} ${x} time${x === 1 ? '' : 's'}`;
    return b ? `${p(a, k)}, then ${p(b, k + step)}` : p(a, k);
  }

  function dims(spec, g) {
    const sz = SIZES[spec.size] || SIZES.M;
    const C = (spec.custom && spec.custom.chest) || sz.chest;
    const ease = ({ fitted: 1, classic: 4, relaxed: 6, oversized: 10 })[spec.fit] ?? 4;
    const kid = C < 30;
    const E = kid ? Math.min(ease, 3) : ease;
    const F = C + E;
    const spi = g.sts / 4, rpi = g.rows / 4;
    const lenF = ({ cropped: 0.26, hip: 0.36, tunic: 0.49 })[spec.length] ?? 0.36;
    const slF = ({ long: [0.44, 1], three: [0.29, 0.7], short: [0.08, 0.5] })[spec.sleeve] || [0.44, 1];
    const d = {
      C, E, F, spi, rpi, kid,
      under: r1(C * lenF),
      sleeve: r1(C * slF[0] + slF[1]),
      upperArm: C * 0.32 + Math.max(1.5, E * 0.5),
      wrist: Math.max(5, C * 0.19),
      neckCirc: 0.3 * C + 8,
      shoulder: Math.min(F / 2 - 1, 0.36 * C + 1.5), // cross-back width
      armhole: 0.12 * C + 3.5,
      hem: kid ? 1.5 : 2,
    };
    d.backNeck = d.neckCirc * 0.38;
    d.vDepth = Math.min(9, C * 0.1 + 3.5);
    d.crewDepth = Math.max(1.75, C * 0.07);
    d.scoopDepth = Math.max(3, C * 0.12);
    d.boatWidth = Math.min(d.shoulder - 3, 0.3 * C);
    return d;
  }

  // ---------- Neck finishing (shared) ----------
  function neckFinish(neck, aroundSts, isV, cardi) {
    const pick = `With 16 in (40 cm) circular needle and RS facing, pick up and knit about ${aroundSts} sts evenly around the neck opening (1 per st across bound-off or live edges, about 3 for every 4 rows along shaped edges)`;
    const vDec = 'At the centre front point, work a centre double decrease (slip 2 together knitwise, k1, pass the 2 slipped sts over) every round to keep the V sharp.';
    if (cardi) {
      const base = `${pick.replace('around the neck opening', 'from the right front edge, around the back neck, to the left front edge')}. Work back and forth.`;
      if (neck === 'hood') return hood(aroundSts, true);
      if (neck === 'collar') return [base, 'Work 1x1 rib for 3.5 in (9 cm) for a collar that folds down. BO loosely in rib.'];
      return [base, `Work 1x1 rib for ${neck === 'mock' ? '2.5 in (6.5 cm)' : neck === 'turtle' ? '6 in (15 cm), to fold over' : '1 in (2.5 cm)'}. BO loosely in rib.`];
    }
    switch (neck) {
      case 'v': return [`${pick}, starting at the back right shoulder. Place a marker on the centre front st at the point of the V.`, 'Work 1x1 rib in the round, keeping the point st as a knit st.', vDec, 'Continue for 1 in (2.5 cm). BO loosely in rib, working the centre decrease once more.'];
      case 'mock': return [`${pick}. Join in the round.`, 'Work 1x1 rib for 2.5 in (6.5 cm). BO loosely in rib.'];
      case 'turtle': return [`${pick}. Join in the round.`, 'Work 1x1 rib for 4 in (10 cm), then change to a needle 1 size larger (so the fold sits loosely) and work 4 in (10 cm) more.', 'BO very loosely in rib. Fold the turtleneck in half to the outside.'];
      case 'cowl': {
        const big = even(aroundSts * 1.35);
        return [`${pick}. Join in the round.`, 'Work 1x1 rib for 1 in (2.5 cm).', `Change to a needle 2 sizes larger. Next round: knit, increasing ${big - aroundSts} sts evenly (${big} sts).`, 'Work in stockinette or rib for 9 in (23 cm). The cowl will drape and fold over on itself.', 'BO very loosely.'];
      }
      case 'collar': return [`${pick}, starting at the centre front. Do not join; work back and forth so the collar has a split at centre front.`, 'Work 1x1 rib for 3.5 in (9 cm). BO loosely in rib. Fold the collar down over the neck seam.'];
      case 'hood': return hood(aroundSts, false);
      case 'boat': return [`${pick}. Join in the round.`, 'Purl 1 round, knit 1 round, purl 1 round (a narrow garter edge that keeps the wide neckline flat). BO loosely purlwise.'];
      case 'scoop': return [`${pick}. Join in the round.`, 'Work 1x1 rib for 0.75 in (2 cm). BO loosely in rib.'];
      default: return [`${pick}. Join in the round.`, 'Work 1x1 rib for 1 in (2.5 cm). BO loosely in rib.'];
    }
  }
  function hood(sts, cardi) {
    return [
      `With RS facing, pick up and knit about ${sts} sts around the neck${cardi ? ' from right front edge to left front edge' : ', starting and ending at the centre front (leave the front open)'}. Work back and forth.`,
      'Row 1 (WS): Purl, increasing so the stitch count is an even number. Continue in stockinette (knit RS rows, purl WS rows).',
      'Work until hood measures 12 in (30 cm) for adults or 9 in (23 cm) for children from the pick-up row, ending with a WS row.',
      'Divide the stitches in half on two needles, fold the hood with right sides together, and join the top with a three-needle bind-off.',
      'Face edging: pick up and knit about 3 sts for every 4 rows around the face opening and work 1x1 rib for 1 in (2.5 cm). BO loosely in rib.',
    ];
  }

  // ---------- Cardigan bands ----------
  function bands(d, frontLen) {
    const sts = odd(frontLen * d.rpi * 0.75);
    const n = Math.max(4, Math.round(frontLen / 3) + 1);
    const gap = Math.floor((sts - 6) / (n - 1));
    return { h: 'Button bands', steps: [
      `Button band (left front for women, right front for men): with RS facing, pick up and knit ${sts} sts along the front edge (about 3 for every 4 rows). Work 1x1 rib for 1 in (2.5 cm). BO in rib.`,
      `Buttonhole band (other front): pick up ${sts} sts the same way. Work 1x1 rib for 0.5 in (1.3 cm), ending with a WS row.`,
      `Buttonhole row (RS): Rib 3, *yo, k2tog, rib ${gap - 2}; rep from * ${n - 1} more times, rib to end (${n} buttonholes).`,
      'Continue in rib until band measures 1 in (2.5 cm). BO in rib. Sew on buttons opposite the holes.',
    ], buttons: n };
  }

  // ---------- Body below the underarm (shared by in-the-round tops) ----------
  function bodyAndSleevesFromYoke(d, front, sleeve, u, cardi, bandSts) {
    const bodySts = 2 * (front + u) - (cardi ? bandSts : 0);
    const sleeveSts = sleeve + u;
    const cuffSts = Math.min(sleeveSts, even(d.wrist * d.spi));
    const cuff = d.sleeve > 6 ? 2.5 : 1;
    const decs = Math.max(0, (sleeveSts - cuffSts) / 2);
    const rounds = Math.round((d.sleeve - cuff - 1) * d.rpi);
    const body = [
      `Divide: Knit the back ${front} sts, place the next ${sleeve} sleeve sts on waste yarn, CO ${u} sts for the underarm, knit the front sts, place the last ${sleeve} sleeve sts on waste yarn, CO ${u} sts. (${bodySts} body sts)`,
      cardi ? `Continue back and forth in stockinette until body measures ${fmt(d.under - d.hem)} from the underarm.` : `Knit every round until body measures ${fmt(d.under - d.hem)} from the underarm.`,
      `Hem: Work 1x1 rib for ${fmt(d.hem)}. BO loosely in rib.`,
    ];
    const sl = [
      `Place ${sleeve} held sts on double-pointed needles or a short circular. Starting at the centre of the underarm, pick up and knit ${u / 2} sts, knit the held sts, pick up and knit ${u / 2} sts. (${sleeveSts} sts) Join and pm for BOR.`,
      'Knit 1 in (2.5 cm).',
    ];
    if (decs) sl.push('Decrease round: K1, k2tog, knit to last 3 sts, ssk, k1. (2 sts decreased)', `Work a decrease round ${spread(decs, rounds, 'round')} (${decs} times in all, ${cuffSts} sts remain).`);
    sl.push(`Knit even until sleeve measures ${fmt(d.sleeve - cuff)} from the underarm.`, `Cuff: Work 1x1 rib for ${fmt(cuff)}. BO loosely in rib.`, 'Repeat for the second sleeve.');
    return { body, sl, bodySts, sleeveSts, cuffSts };
  }

  // ---------- Top-down raglan / saddle (shared increase engine) ----------
  function raglanIncreases(d, f0, s0, F, S, yokeTarget) {
    const needF = Math.max(0, Math.floor((F - f0) / 2));
    const needS = Math.max(0, Math.floor((S - s0) / 2));
    const both = Math.min(needF, needS), bodyOnly = needF - both, sleeveOnly = needS - both;
    const fast = ((both + bodyOnly + sleeveOnly) * 2) / d.rpi > yokeTarget + 0.5 && bodyOnly > 0;
    const steps = [];
    if (both) steps.push('Increase round: At each of the 4 raglan markers: knit to 1 st before marker, M1R, k1, sm, k1, M1L. Knit any remaining sts. (8 sts increased)', 'Next round: Knit.', `Repeat these 2 rounds ${both} times total.`);
    if (bodyOnly) steps.push('Body-only increase round: At each marker, work only the increase on the back or front side. (4 sts increased)', ...(fast ? [`Work this round ${bodyOnly} times in a row.`] : ['Next round: Knit.', `Repeat these 2 rounds ${bodyOnly} times total.`]));
    if (sleeveOnly) steps.push('Sleeve-only increase round: At each marker, work only the increase on the sleeve side. (4 sts increased)', 'Next round: Knit.', `Repeat these 2 rounds ${sleeveOnly} times total.`);
    const rounds = (both + sleeveOnly) * 2 + bodyOnly * (fast ? 1 : 2);
    return { steps, front: f0 + 2 * needF, sleeve: s0 + 2 * needS, rounds };
  }

  // ---------- TOP-DOWN builders ----------
  function topDown(spec, d, kind) {
    const { spi, rpi } = d;
    const neck = spec.neck || 'crew';
    const cardi = !!spec.cardigan;
    const bandSts = even(1 * spi);
    const u = even(Math.min(3.5, Math.max(1, d.F * 0.05)) * spi);
    const bodyHalf = even(d.F / 2 * spi);
    const F = bodyHalf - u;
    const S = even(d.upperArm * spi) - u;
    const yokeTarget = d.C * 0.17 + 2.5;
    const wide = neck === 'boat' ? 1.35 : neck === 'scoop' ? 1.15 : 1;
    const N = mult(d.neckCirc * wide * spi, 4);
    const work = cardi ? 'Work back and forth: increase “rounds” are RS rows and plain “rounds” are WS rows (purl them).' : null;
    const yoke = [];
    let front, sleeve, depthIn;

    if (kind === 'raglan' || kind === 'saddle') {
      const s0 = kind === 'saddle' ? even(Math.max(3, d.upperArm * 0.28) * spi) : even(N / 6);
      const f0 = N / 2 - s0 > 4 ? N / 2 - s0 : N / 2 - 4;
      const sAdj = N / 2 - f0;
      const startCO = cardi || neck === 'v' ? `CO ${N - f0 + (neck === 'v' ? 4 : 2)} sts` : `CO ${N} sts`;
      if (cardi || neck === 'v') {
        yoke.push(`With 32 in (80 cm) circular needle, ${startCO}. Do not join.`,
          `Set-up row (WS): P${neck === 'v' ? 2 : 1} (front), pm, p${sAdj} (${kind === 'saddle' ? 'saddle' : 'sleeve'}), pm, p${f0} (back), pm, p${sAdj} (${kind === 'saddle' ? 'saddle' : 'sleeve'}), pm, p${neck === 'v' ? 2 : 1} (front).`);
        const fronts = neck === 'v' ? 4 : 2;
        const n = Math.max(0, (f0 - fronts - (cardi ? bandSts : 0)) / 2);
        const depth = neck === 'v' ? d.vDepth : neck === 'scoop' ? d.scoopDepth : d.crewDepth;
        const Rv = Math.max(n, Math.round(depth * rpi / 2));
        yoke.push(work || 'While working flat, increase “rounds” are RS rows and plain “rounds” are WS rows (purl them).',
          `Work all the increase sections below in order. AT THE SAME TIME, while working flat, shape the front neck on RS rows: K1, M1L at the start and M1R, k1 at the end. Work this neck increase ${spread(n, Rv, 'RS row')} (${n} times in all).`);
        if (!cardi && neck !== 'v') yoke.push(`After the last neck increase, at the end of a RS row, CO ${f0 - fronts - 2 * n > 0 ? f0 - fronts - 2 * n : 0} sts for the centre front and join to work in the round.`);
        if (!cardi && neck === 'v') yoke.push(`When the V is ${fmt(depth)} deep, at the end of a RS row, join to work in the round, and carry on with whichever increase section you are in.`);
      } else {
        yoke.push(`With 16 in (40 cm) circular needle, CO ${N} sts with a stretchy cast-on. Join in the round; BOR is at the back left ${kind === 'saddle' ? 'saddle' : 'raglan'}.`,
          `Set-up round: K${f0} (back), pm, k${sAdj} (right ${kind === 'saddle' ? 'saddle' : 'sleeve'}), pm, k${f0} (front), pm, k${sAdj} (left ${kind === 'saddle' ? 'saddle' : 'sleeve'}). BOR counts as the 4th marker.`);
        if (neck !== 'boat') yoke.push(...shortRows(d, neck === 'scoop' ? 3 : d.C > 44 ? 2 : 1));
      }
      let f1 = f0, depthRounds = 0;
      if (kind === 'saddle') {
        const sadLen = Math.max(1.5, (d.shoulder - d.backNeck) / 2);
        const R = Math.round(sadLen * rpi), I = Math.min(R, Math.round(sadLen * spi));
        const plainEvery = R > I ? Math.max(2, Math.round(R / (R - I))) : 0;
        yoke.push(`Saddles (${fmt(sadLen)}): the ${sAdj} saddle sts stay the same; the back and front grow out to the shoulders.${cardi || neck === 'v' ? ' While still working flat, work these increases on WS rows too, using M1RP/M1LP (purlwise make-ones).' : ''}`,
          'Saddle increase round: At each marker, work only the increase on the back or front side (knit to 1 st before a marker on a body edge, M1R, k1, sm; or sm, k1, M1L). (4 sts increased)',
          `Work ${R} rounds, working a saddle increase round on every round${plainEvery ? ` except every ${plainEvery}th round (knit that one plain)` : ''}, until you have made ${I} increases at each body edge.`);
        f1 = f0 + 2 * I; depthRounds += R;
        yoke.push('Now the sleeve tops grow out from the saddles:');
      }
      const inc = raglanIncreases(d, f1, sAdj, F, S, yokeTarget);
      yoke.push(...inc.steps);
      front = inc.front; sleeve = inc.sleeve; depthRounds += inc.rounds;
      depthIn = depthRounds / rpi;
    } else if (kind === 'yoke') {
      const Y = 2 * F + 2 * S;
      const steps = 4; const ratio = Math.pow(Y / N, 1 / steps);
      yoke.push(cardi ? `With 32 in (80 cm) circular needle, CO ${N - bandSts} sts. Do not join; work back and forth (purl WS rows).` : `With 16 in (40 cm) circular needle, CO ${N} sts with a stretchy cast-on. Join in the round.`);
      if (!cardi && neck !== 'boat') yoke.push(...shortRows(d, 1, true));
      let cur = cardi ? N - bandSts : N;
      const gap = yokeTarget / (steps + 1);
      for (let i = 1; i <= steps; i++) {
        const target = i === steps ? Y - (cardi ? bandSts : 0) : even(cur * ratio);
        const add = target - cur;
        yoke.push(`Knit until yoke measures ${fmt(gap * i)} from the cast-on.`, `Increase ${i}: ${evenly(cur, add, 'M1L')}. (${target} sts)`);
        cur = target;
      }
      yoke.push(`Knit until yoke measures ${fmt(yokeTarget)} from the cast-on at the back.`);
      yoke.push(`Count: ${cur} sts. Place markers to divide: ${F}${cardi ? ` minus ${bandSts / 2} at each front edge` : ''} back sts, ${S} sleeve sts, front sts, ${S} sleeve sts.`);
      front = F; sleeve = S; depthIn = yokeTarget;
    } else { // set-in, top-down: shoulders first, then armholes, then join.
      const sh = even(d.shoulder * spi), nb = even(d.backNeck * spi), shSt = (sh - nb) / 2;
      const ahRows = Math.round(d.armhole * rpi);
      const curveIncs = Math.max(2, Math.round((bodyHalf - sh - 2 * even(0.75 * spi)) / 2));
      const ahCO = Math.max(0, (bodyHalf - sh - 2 * curveIncs) / 2);
      const nDepthRows = Math.round((neck === 'v' ? d.vDepth : neck === 'scoop' ? d.scoopDepth : d.crewDepth) * rpi);
      const neckIncs = Math.max(1, Math.round((nb / 2) * 0.6));
      yoke.push(`Back: CO ${sh} sts with a provisional cast-on. Work in stockinette, beginning with a WS purl row, for ${fmt(d.armhole - curveIncs * 2 / rpi)}, ending with a WS row.`,
        `Armhole shaping: Increase 1 st at each end (K1, M1L … M1R, k1) every RS row ${curveIncs} times.${ahCO ? ` Then CO ${ahCO} sts at the beginning of the next 2 rows.` : ''} (${bodyHalf} sts) Place sts on hold.`,
        `Left front: Undo the provisional cast-on; with RS facing, work the ${shSt} sts at the left shoulder. Work in stockinette, and at the neck edge increase 1 st every RS row ${neckIncs} times${neck === 'v' ? ' spread evenly over the V depth' : ''}.`,
        'Right front: Work the other shoulder to match, reversing the neck increases.',
        cardi ? `Continue each front separately; when each front is as deep as the back to the armhole, work the same armhole increases. (Fronts stay separate for the cardigan.)` :
          `When the neck shaping is ${fmt(nDepthRows / rpi)} deep, join the fronts: knit across the right front, CO ${Math.max(0, sh - 2 * shSt - 2 * neckIncs)} sts for the centre neck, knit across the left front. Continue across the full front.`,
        `Front armholes: When the front is as long as the back to the start of the armhole shaping, work the same armhole increases${ahCO ? ' and underarm cast-on' : ''}. (${bodyHalf} sts)`,
        cardi ? 'Join: Work across left front, back and right front on one long needle (work flat).' : `Join: Knit across the front, then the held back sts. Join in the round. (${2 * bodyHalf} sts)`);
      front = bodyHalf; sleeve = 0; depthIn = d.armhole;
      const set = setinTopSleeve(d, ahRows, ahCO);
      const body = [ ...(cardi ? [] : []), cardi ? `Work back and forth in stockinette until body measures ${fmt(d.under - d.hem)} from the underarm.` : `Knit every round until body measures ${fmt(d.under - d.hem)} from the underarm.`, `Hem: Work 1x1 rib for ${fmt(d.hem)}. BO loosely in rib.`];
      const aroundSts = even(d.neckCirc * spi);
      const sections = [{ h: 'Shoulders and armholes (top-down set-in)', steps: yoke }, { h: 'Body', steps: body }, { h: 'Sleeves (make 2)', steps: set }, { h: NECKS[neck] || 'Neckband', steps: neckFinish(neck, aroundSts, neck === 'v', cardi) }];
      if (cardi) sections.push(bands(d, d.under + d.armhole - d.crewDepth));
      return { sections, bodyW: 2 * bodyHalf / spi, depth: depthIn, sleeveTop: d.upperArm };
    }
    const parts = bodyAndSleevesFromYoke(d, front, sleeve, u, cardi, bandSts);
    if (depthIn < yokeTarget - 0.5 && kind !== 'yoke') yoke.push(`Knit even until yoke measures ${fmt(yokeTarget)} from the back-neck cast-on.`);
    yoke.push(`You now have ${front} sts each for back and front and ${sleeve} sts for each sleeve.`);
    const aroundSts = even(N * (neck === 'v' ? 1.25 : 1));
    const label = kind === 'raglan' ? 'Yoke (top-down raglan)' : kind === 'saddle' ? 'Yoke (top-down saddle shoulder)' : 'Yoke (top-down circular)';
    const sections = [{ h: label, steps: yoke }, { h: 'Body', steps: parts.body }, { h: 'Sleeves (make 2)', steps: parts.sl }, { h: NECKS[neck] || 'Neckband', steps: neckFinish(neck, aroundSts, neck === 'v', cardi) }];
    if (cardi) sections.push(bands(d, d.under + Math.max(depthIn, yokeTarget)));
    return { sections, bodyW: parts.bodySts / spi, depth: Math.max(depthIn, yokeTarget), sleeveTop: parts.sleeveSts / spi };
  }

  function shortRows(d, extra, yoke) {
    return [
      'Raise the back neck with German short rows so the front neckline sits lower than the back:',
      `  Short row 1 (RS): Knit to ${yoke ? 'the centre of the front' : 'the front'}, then knit 3 more sts past the left front edge of the back, turn.`,
      '  Short row 2 (WS): Make a double stitch (DS), purl back past BOR to 3 sts past the right edge of the back, turn.',
      '  Short row 3 (RS): DS, knit to 3 sts past the previous turn (work the DS as one st), turn.',
      '  Short row 4 (WS): DS, purl to 3 sts past the previous turn, turn.',
      `  Work short rows 3–4 ${extra === 1 ? 'once more' : extra + ' more times'}. Knit back to BOR, then knit one full round, working each DS as one st.`,
    ];
  }

  function setinTopSleeve(d, ahRows, ahCO) {
    const pick = even(d.upperArm * d.spi); // matches upper arm, as in a short-row cap
    const capRows = Math.round(d.armhole * 0.65 * d.rpi);
    const top = even(d.upperArm * 0.25 * d.spi);
    const cuffSts = even(d.wrist * d.spi);
    const decs = Math.max(0, (pick - cuffSts) / 2);
    const cuff = d.sleeve > 6 ? 2.5 : 1;
    const rounds = Math.round((d.sleeve - cuff - 1) * d.rpi);
    return [
      `With RS facing and starting at the centre of the underarm, pick up and knit ${pick} sts evenly around the armhole (1 per underarm cast-on st, then about 2 for every 3 rows; space them evenly). Join and pm for BOR. Place a marker on the centre ${top} sts at the top of the shoulder.`,
      `Short-row sleeve cap: Knit to the end of the top marked section, turn. Make a DS (German short row), purl the top section, turn. Then each row: DS, work to the DS from the previous row, work it together as one st plus 1 more st, turn. Continue until the cap covers about ${fmt(capRows / d.rpi)} and you reach the underarm sts.`,
      'Resume knitting in the round, working any remaining DS as single sts. Knit 1 in (2.5 cm).',
      ...(decs ? ['Decrease round: K1, k2tog, knit to last 3 sts, ssk, k1.', `Work a decrease round ${spread(decs, rounds, 'round')} (${cuffSts} sts remain).`] : []),
      `Knit until sleeve measures ${fmt(d.sleeve - cuff)} from the underarm. Cuff: 1x1 rib for ${fmt(cuff)}. BO loosely in rib.`,
    ];
  }

  // ---------- BOTTOM-UP builders ----------
  // In the round (raglan, yoke): body and sleeves first, then joined and decreased to the neck.
  function bottomUpRound(spec, d, kind) {
    const { spi, rpi } = d;
    const neck = spec.neck || 'crew';
    const cardi = !!spec.cardigan;
    const bandSts = even(spi);
    const u = even(Math.min(3.5, Math.max(1, d.F * 0.05)) * spi);
    const half = even(d.F / 2 * spi);
    const F = half - u, S = even(d.upperArm * spi) - u;
    const N = mult(d.neckCirc * (neck === 'boat' ? 1.35 : neck === 'scoop' ? 1.15 : 1) * spi, 4);
    const cuffSts = even(d.wrist * spi), slvTop = S + u;
    const incs = Math.max(0, (slvTop - cuffSts) / 2);
    const cuff = d.sleeve > 6 ? 2.5 : 1;
    const bodyS = [
      cardi ? `With 32 in (80 cm) circular needle, CO ${2 * half - bandSts} sts. Work back and forth.` : `With 32 in (80 cm) circular needle, CO ${2 * half} sts. Join in the round; pm for BOR at the left side and another after ${half} sts for the right side.`,
      `Work 1x1 rib for ${fmt(d.hem)}, then stockinette until piece measures ${fmt(d.under)} from CO.`,
      `Next round: *Knit to ${u / 2} sts before side marker, place the next ${u} sts on hold for the underarm; rep from * once more. Set aside.`,
    ];
    const slvS = [
      `CO ${cuffSts} sts onto double-pointed needles. Join in the round. Work 1x1 rib for ${fmt(cuff)}, then knit 1 in (2.5 cm).`,
      ...(incs ? ['Increase round: K1, M1L, knit to last st, M1R, k1.', `Work an increase round ${spread(incs, Math.round((d.sleeve - cuff - 1.5) * rpi), 'round')} (${slvTop} sts).`] : []),
      `Knit until sleeve measures ${fmt(d.sleeve)} from CO. Place the first and last ${u / 2} sts on hold for the underarm. (${S} sts) Make a second sleeve.`,
    ];
    const join = [`Join: Knit across the back ${F} sts, pm, a sleeve ${S} sts, pm, front ${F} sts, pm, second sleeve ${S} sts, pm (BOR). (${2 * F + 2 * S} sts)`];
    const yokeTarget = d.C * 0.17 + 2.5;
    if (kind === 'raglan') {
      const s0 = even(N / 6), f0 = N / 2 - s0;
      const nF = Math.max(0, (F - f0) / 2), nS = Math.max(0, (S - s0) / 2);
      const both = Math.min(nF, nS);
      join.push('Decrease round: At each marker: knit to 3 sts before marker, ssk, k1, sm, k1, k2tog. (8 sts decreased)', 'Next round: Knit.',
        ...(nF > both ? [`Work ${nF - both} decrease rounds on the back and front only first, then`] : []),
        ...(nS > both ? [`Work ${nS - both} decrease rounds on the sleeves only first, then`] : []),
        `work the 2-round decrease pattern ${both} times. (${N} sts)`,
        neck !== 'boat' ? 'Shape the front neck: in the last 1.5 in (4 cm), work short rows across the back only (turn 3 sts past each back raglan, then 3 more each time, 3 times) so the back is higher than the front.' : 'Work even 1 round.');
    } else {
      const steps = 4, Y = 2 * F + 2 * S, ratio = Math.pow(N / Y, 1 / steps);
      let cur = Y; const gap = yokeTarget / (steps + 1);
      for (let i = 1; i <= steps; i++) {
        const target = i === steps ? N : even(cur * ratio);
        const dec = cur - target;
        join.push(`Knit until yoke measures ${fmt(gap * i)} from the join.`, `Decrease ${i}: ${evenly(cur, dec, 'k2tog').replace(/\*K0, /g, '*')}. (${target} sts)`);
        cur = target;
      }
      if (neck !== 'boat') join.push('Short rows across the back (as for a crew neck) to raise the back neck by 1 in (2.5 cm).');
    }
    if (cardi) join.unshift('Cardigan: the fronts stay separate, so work the yoke back and forth: decrease “rounds” are RS rows and plain rounds are WS purl rows.');
    const sections = [{ h: 'Body', steps: bodyS }, { h: 'Sleeves (make 2)', steps: slvS }, { h: kind === 'raglan' ? 'Yoke (bottom-up raglan)' : 'Yoke (bottom-up circular)', steps: join },
      { h: NECKS[neck] || 'Neckband', steps: neckFinish(neck, N, neck === 'v', cardi) }];
    if (cardi) sections.push(bands(d, d.under + yokeTarget));
    if (neck === 'v') join.push(`V-neck: When the yoke measures ${fmt(Math.max(1, yokeTarget - d.vDepth))} from the join, BO the centre front st and work the rest back and forth, decreasing 1 st at each neck edge every RS row as you continue the yoke decreases.`);
    return { sections, bodyW: 2 * half / spi, depth: yokeTarget, sleeveTop: slvTop / spi };
  }

  // In pieces: back, front (or two fronts), sleeves, then seams. Covers drop, modified drop, set-in, saddle.
  function bottomUpPieces(spec, d, kind) {
    const { spi, rpi } = d;
    const neck = spec.neck || 'crew';
    const cardi = !!spec.cardigan;
    const half = even(d.F / 2 * spi);
    const total = d.under + d.armhole;
    const nb = even((neck === 'boat' ? d.boatWidth : neck === 'scoop' ? d.backNeck * 1.25 : d.backNeck) * spi);
    const cuffSts = even(d.wrist * spi);
    const cuff = d.sleeve > 6 ? 2.5 : 1;
    let armSteps = [], shoulderSts, sleeveTop, sleeveLen = d.sleeve, capSteps = [];
    if (kind === 'drop') {
      shoulderSts = (half - nb) / 2;
      sleeveTop = even(d.armhole * 2 * spi);
      sleeveLen = Math.max(4, d.sleeve - (d.F / 2 - d.shoulder) / 2);
      armSteps = [`No armhole shaping: work straight. Place a marker at each side ${fmt(d.armhole)} below the top to mark where the sleeves go.`];
    } else if (kind === 'moddrop') {
      const notch = even(1.5 * spi);
      shoulderSts = (half - 2 * notch - nb) / 2;
      sleeveTop = even((d.armhole - 0.25) * 2 * spi);
      sleeveLen = Math.max(4, d.sleeve - (d.F / 2 - 2 * 1.5 - d.shoulder) / 2);
      armSteps = [`Armholes: BO ${notch} sts at the beginning of the next 2 rows. (${half - 2 * notch} sts) Work straight from here.`];
      capSteps = ['After the increases, work straight for 1.5 in (4 cm) more; this fills the squared notch in the body.'];
    } else { // setin or saddle
      const sh = even(d.shoulder * spi);
      const bo = even(Math.max(0.75, (d.F / 2 - d.shoulder) * 0.35) * spi) / 2 * 1;
      const decs = Math.max(0, (half - 2 * bo - sh) / 2);
      shoulderSts = (sh - nb) / 2;
      armSteps = [`Armholes: BO ${bo} sts at the beginning of the next 2 rows. Then decrease 1 st at each end (K1, ssk … k2tog, k1) every RS row ${decs} times. (${sh} sts)`, 'Work straight from here.'];
      const capRows = Math.round(d.armhole * 0.65 * rpi);
      sleeveTop = even(d.upperArm * spi);
      const afterBO = sleeveTop - 2 * bo;
      const topSts = even((kind === 'saddle' ? Math.max(3, d.upperArm * 0.28) : 3.5) * spi);
      const capDecs = Math.max(0, (afterBO - topSts) / 2);
      capSteps = [`Cap: BO ${bo} sts at the beginning of the next 2 rows. Decrease 1 st at each end every RS row ${Math.min(capDecs, Math.floor(capRows / 2))} times${capDecs > capRows / 2 ? `, then every row ${capDecs - Math.floor(capRows / 2)} times` : ''}. (${topSts} sts)`];
      if (kind === 'saddle') {
        const sadLen = Math.max(1.5, (d.shoulder - nb / spi) / 2);
        capSteps.push(`Saddle: Work straight on these ${topSts} sts for ${fmt(sadLen)} (the strap that runs along the top of the shoulder). BO.`);
      } else capSteps.push('BO remaining sts.');
    }
    const shoulderIn = kind === 'saddle' ? Math.max(1.5, (d.shoulder - d.backNeck) / 2) : 0;
    const topLen = total - (kind === 'saddle' ? 0.75 : 0);
    const backS = [
      `CO ${half} sts. Work 1x1 rib for ${fmt(d.hem)}, then stockinette until back measures ${fmt(d.under)} from CO, ending with a WS row.`,
      ...armSteps,
      kind === 'drop' ? `Work until back measures ${fmt(total)} from CO.` : `Work until armhole measures ${fmt(d.armhole - (kind === 'saddle' ? 0.75 : 0))}.`,
      kind === 'saddle' ? `BO all sts (the saddles will fill the shoulder gap). Mark the centre ${nb} sts as the back neck.` : `BO ${shoulderSts} sts for each shoulder and the centre ${nb} sts for the back neck (or place neck sts on hold).`,
    ];
    const depth = neck === 'v' ? d.vDepth : neck === 'scoop' ? d.scoopDepth : neck === 'boat' ? 0.75 : d.crewDepth;
    const ctr = neck === 'v' ? 0 : even(nb * 0.4);
    const each = (nb - ctr) / 2;
    const neckS = neck === 'v'
      ? [`V-neck: When front measures ${fmt(topLen - d.vDepth)}, work to the centre and join a second ball for the other side. Decrease 1 st at each neck edge ${spread(nb / 2, Math.round(d.vDepth * rpi), 'row', 2)}.`]
      : [`Front neck: When front measures ${fmt(topLen - depth)}, work to the centre ${ctr} sts, BO them, and work each side separately. At each neck edge decrease 1 st every RS row ${each} times.`];
    const cardiNeck = neck === 'v'
      ? `Neck: When front measures ${fmt(topLen - d.vDepth)}, decrease 1 st at the centre (neck) edge ${spread(nb / 2, Math.round(d.vDepth * rpi), 'row', 2)}.`
      : `Neck: When front measures ${fmt(topLen - depth)}, at the centre edge BO ${ctr / 2} sts once, then decrease 1 st at that edge every RS row ${each} times.`;
    const frontS = cardi
      ? [`Left front: CO ${half / 2 - even(spi) / 2} sts. Work rib and stockinette as for the back, working the armhole shaping at the side edge only.`, cardiNeck, 'BO the remaining shoulder sts when the front matches the back.', 'Right front: Work to match, reversing all shaping.']
      : [`CO ${half} sts. Work as for the back${kind === 'drop' ? '' : ', including the armhole shaping'}.`, ...neckS, `Work until front matches back. BO the remaining ${kind === 'saddle' ? '' : shoulderSts + ' '}sts at each shoulder.`];
    const incs = Math.max(0, (sleeveTop - cuffSts) / 2);
    const sleeveS = [
      `CO ${cuffSts} sts. Work 1x1 rib for ${fmt(cuff)}, then stockinette.`,
      ...(incs ? [`Increase 1 st at each end (K1, M1L … M1R, k1) ${spread(incs, Math.round((sleeveLen - cuff - 1) * rpi), 'row', 2)} (${sleeveTop} sts).`] : []),
      `Work until sleeve measures ${fmt(sleeveLen)} from CO.`, ...capSteps, kind === 'drop' ? 'BO all sts loosely.' : '',
    ].filter(Boolean);
    const finish = [
      'Block all pieces to the measurements.',
      kind === 'saddle' ? 'Sew the long sides of each saddle strap to the front and back shoulder edges, with the end of the strap at the neck.' : 'Sew the shoulder seams.',
      kind === 'drop' || kind === 'moddrop' ? 'Centre each sleeve top on the shoulder seam and sew it into the armhole between the markers.' : 'Sew the sleeve caps into the armholes, matching the centre of the cap to the shoulder seam.',
      'Sew the side and sleeve seams in one line with mattress stitch.',
    ];
    const sections = [{ h: 'Back', steps: backS }, { h: cardi ? 'Fronts' : 'Front', steps: frontS }, { h: 'Sleeves (make 2)', steps: sleeveS }, { h: 'Finishing', steps: finish },
      { h: NECKS[neck] || 'Neckband', steps: neckFinish(neck, even(d.neckCirc * spi * (neck === 'v' ? 1.25 : 1)), neck === 'v', cardi) }];
    if (cardi) sections.push(bands(d, total - depth));
    return { sections, bodyW: 2 * half / spi, depth: d.armhole, sleeveTop: sleeveTop / spi, pieces: true, shoulderIn };
  }

  function build(spec, g) {
    const d = dims(spec, g);
    const kind = CONSTRUCTIONS[spec.construction] ? spec.construction : 'raglan';
    const dir = CONSTRUCTIONS[kind].dirs.includes(spec.direction) ? spec.direction : CONSTRUCTIONS[kind].dirs[0];
    let out;
    if (dir === 'top') out = topDown(spec, d, kind);
    else if (kind === 'raglan' || kind === 'yoke') out = bottomUpRound(spec, d, kind);
    else out = bottomUpPieces(spec, d, kind);
    const neck = spec.neck || 'crew';
    const sizeLabel = (SIZES[spec.size] || {}).label || `chest ${d.C} in`;
    return {
      finished: `${spec.cardigan ? 'Cardigan' : 'Pullover'}, ${CONSTRUCTIONS[kind].label.toLowerCase()}, ${(NECKS[neck] || 'crew neck').toLowerCase()}, ${dir === 'top' ? 'knit top-down' : 'knit bottom-up'}. ${sizeLabel}. Finished chest ${fmt(out.bodyW)} (${d.E} in ease). Body ${fmt(d.under)} from underarm; sleeve ${fmt(d.sleeve)}.`,
      area: out.bodyW * (d.under + out.depth) + 2 * out.sleeveTop * d.sleeve * 0.85 + (neck === 'hood' ? 2 * 12 * 10 : neck === 'turtle' || neck === 'cowl' ? 2 * d.neckCirc * 9 : 0),
      stitchKey: 'stockinette',
      sections: out.sections,
      schematic: { kind: 'sweater', w: out.bodyW, h: d.under, yoke: out.depth, sleeve: d.sleeve, neck, vDepth: d.vDepth, construction: kind, cardigan: !!spec.cardigan, label: 'Sweater' },
      notes: [
        'Arm, wrist, neck and shoulder sizes come from typical proportions for this chest size. Check them against the wearer before you start.',
        dir === 'top' ? 'Top-down lets you try it on as you go; adjust lengths before the ribbing.' : 'Bottom-up in pieces gives the most structure. Block pieces before seaming.',
        ...(spec.cardigan ? [`You’ll need about ${Math.max(4, Math.round((d.under + d.armhole) / 3) + 1)} buttons, sized to fit through a 2-stitch buttonhole.`] : []),
      ],
      extraAbbr: ['DS'],
      skill: kind === 'drop' ? 1 : kind === 'saddle' || kind === 'setin' ? 3 : 2,
    };
  }

  const api = { SIZES, CONSTRUCTIONS, NECKS, build, dims };
  root.KnitWitSweater = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
