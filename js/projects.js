/* KnitWit accessory and home projects, in the spirit of Ann Budd's Handy Book of Patterns
 * (mittens, gloves, socks, tams, vests …). Every number is computed here from gauge and size.
 * Each builder returns { finished, area, stitchKey, sections, schematic, notes, skill }.
 */
(function (root) {
  'use strict';
  const r1 = (n) => Math.round(n * 10) / 10;
  const cmv = (i) => Math.round(i * 2.54 * 10) / 10;
  const fmt = (i) => `${r1(i)} in (${cmv(i)} cm)`;
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  const mult = (n, m) => Math.max(m, Math.round(n / m) * m);
  function spread(n, R, unit, step = 1) {
    if (n <= 0) return '';
    const k = Math.max(step, Math.floor(R / n / step) * step);
    const b = Math.max(0, Math.min(n, Math.floor((R - k * n) / step)));
    const a = n - b;
    const p = (x, kk) => `every ${kk === 1 ? '' : kk + ' '}${unit}${kk === 1 ? '' : 's'} ${x} time${x === 1 ? '' : 's'}`;
    return b ? `${p(a, k)}, then ${p(b, k + step)}` : p(a, k);
  }

  // ---------- Size sets ----------
  const HANDS = { // hand circumference above thumb, wrist-to-fingertip length
    child4: { label: 'Child 2–4', hand: 5.5, len: 5 }, child8: { label: 'Child 6–8', hand: 6.25, len: 5.75 },
    adultS: { label: 'Adult small', hand: 7, len: 6.75 }, adultM: { label: 'Adult medium', hand: 7.75, len: 7.25 }, adultL: { label: 'Adult large', hand: 8.75, len: 7.75 },
  };
  const FEET = { // foot circumference, foot length
    child: { label: 'Child (shoe 10–13)', foot: 6.5, len: 7 }, teen: { label: 'Women 5–7 / teen', foot: 8, len: 9 },
    womenM: { label: 'Women 8–10', foot: 8.5, len: 9.75 }, menM: { label: 'Men 8–10', foot: 9.25, len: 10.5 }, menL: { label: 'Men 11–13', foot: 9.75, len: 11.5 },
  };
  const HEADS = { child: { label: 'Child', head: 19.5 }, adultS: { label: 'Adult small', head: 21 }, adultL: { label: 'Adult large', head: 23 } };
  const PILLOWS = { p12: { label: '12 in / 30 cm', w: 12 }, p14: { label: '14 in / 35 cm', w: 14 }, p16: { label: '16 in / 40 cm', w: 16 }, p18: { label: '18 in / 45 cm', w: 18 }, p20: { label: '20 in / 50 cm', w: 20 } };
  const BAGS = { small: { label: 'Small pouch', w: 8, d: 2, h: 8 }, tote: { label: 'Tote', w: 14, d: 4, h: 14 }, market: { label: 'Market bag', w: 16, d: 5, h: 16 } };
  const LOWER = { // waist, hip, length (skirt)
    XS: { label: 'XS (waist 25 / hip 35 in)', waist: 25, hip: 35 }, S: { label: 'S (waist 28 / hip 38 in)', waist: 28, hip: 38 },
    M: { label: 'M (waist 32 / hip 42 in)', waist: 32, hip: 42 }, L: { label: 'L (waist 36 / hip 46 in)', waist: 36, hip: 46 }, XL: { label: 'XL (waist 41 / hip 51 in)', waist: 41, hip: 51 },
  };
  const TOYS = { small: { label: 'Small (about 6 in tall)', h: 6 }, medium: { label: 'Medium (about 9 in tall)', h: 9 }, large: { label: 'Large (about 12 in tall)', h: 12 } };

  // ---------- Mittens ----------
  function mittens(spec, g) {
    const sz = spec.custom ? { hand: spec.custom.hand, len: spec.custom.len || spec.custom.hand * 0.95 } : (HANDS[spec.size] || HANDS.adultM);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const full = mult((sz.hand + 0.5) * spi, 4);
    const cuffSts = mult(full * 0.9, 2);
    const cuff = sz.hand < 6.5 ? 2 : 2.75;
    const thumb = Math.max(6, even(full * 0.38) - 1 + 1);
    const gussetIncs = (thumb - 3) / 2 | 0;
    const gussetRounds = Math.round(sz.len * 0.33 * rpi);
    const tipDepth = full / 8 / rpi * 1.5;
    const handTo = sz.len - cuff * 0 - tipDepth;
    const steps = [
      `CO ${cuffSts} sts onto double-pointed needles (or magic loop). Join in the round. Work 1x1 rib for ${fmt(cuff)}.`,
      `Next round: Knit, increasing ${full - cuffSts} sts evenly. (${full} sts)`,
      `Thumb gusset set-up: K1, pm, M1L, k1, M1R, pm, knit to end. (3 gusset sts between markers)`,
      `Increase round: Knit to marker, sm, M1L, knit to marker, M1R, sm, knit to end. Work this round ${spread(gussetIncs, gussetRounds, 'round')} until there are ${3 + 2 * gussetIncs} gusset sts.`,
      `Next round: Knit to marker, remove it, place the ${3 + 2 * gussetIncs} gusset sts on waste yarn, CO 1 st over the gap, remove marker, knit to end. (${full} sts)`,
      `Knit until mitten measures ${fmt(handTo)} above the top of the cuff, or until it reaches the tip of the little finger.`,
      `Top: Set-up: *K${full / 4 - 2}, k2tog, pm; rep from * 4 times. Decrease round: *knit to 2 sts before marker, k2tog; rep from *. Work a decrease round every other round until ${full / 2} sts remain, then every round until 8 sts remain.`,
      'Cut yarn, thread through remaining sts, pull tight.',
    ];
    const tSteps = [
      `Place the ${3 + 2 * gussetIncs} held sts on needles, pick up and knit 3 sts across the gap. (${3 + 2 * gussetIncs + 3} sts) Join.`,
      `Knit until thumb measures ${fmt(sz.len * 0.28)} or reaches the middle of the thumbnail.`,
      'Next round: *K2tog; rep from * (k1 if 1 st is left). Next round: Knit. Next round: *K2tog; rep from *. Cut yarn, thread through, pull tight.',
    ];
    return { finished: `Hand ${fmt(full / spi)} around × ${fmt(sz.len + cuff * 0.5)} long`, area: 2 * (full / spi) * (sz.len + cuff) * 1.15, stitchKey: 'stockinette',
      sections: [{ h: 'Mitten (make 2)', steps }, { h: 'Thumb', steps: tSteps }], schematic: { kind: 'mitten', w: full / spi / 2, h: sz.len + cuff }, notes: ['Make two the same; mittens have no left and right.'], skill: 1 };
  }

  // ---------- Gloves ----------
  function gloves(spec, g) {
    const sz = spec.custom ? { hand: spec.custom.hand, len: spec.custom.len || spec.custom.hand * 0.95 } : (HANDS[spec.size] || HANDS.adultM);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const full = even((sz.hand + 0.25) * spi);
    const cuffSts = even(full * 0.9);
    const thumb = even(full * 0.36) + 1;
    const gussetIncs = (thumb - 3) / 2;
    const k = sz.len / 7.25;
    const idx = even(full * 0.3), mid = even(full * 0.28) - 2, ring = even(full * 0.26) - 2, pinky = full - idx - mid - ring;
    const fl = spec.fingerless ? { index: 0.6, middle: 0.6, ring: 0.6, pinky: 0.5, thumb: 0.6 } : { index: 2.75 * k, middle: 3.1 * k, ring: 2.9 * k, pinky: 2.3 * k, thumb: 2.25 * k };
    const steps = [
      `CO ${cuffSts} sts. Join in the round. Work 1x1 rib for ${fmt(2.5 * k)}.`,
      `Knit 1 round, increasing ${full - cuffSts} sts evenly. (${full} sts)`,
      'Thumb gusset set-up: K1, pm, M1L, k1, M1R, pm, knit to end.',
      `Increase on each side of the gusset every 3rd round until there are ${thumb} gusset sts.`,
      `Place gusset sts on waste yarn, CO 1 st over the gap. (${full} sts) Knit until the hand reaches the base of the little finger, about ${fmt(sz.len * 0.42)} above the cuff.`,
    ];
    const close = spec.fingerless ? 'work 1x1 rib for the last 2 rounds and BO loosely' : 'close as before';
    const fing = [
      `Divide for fingers (put all but the finger you are working on waste yarn). Hand sts for each finger (back and palm together): index ${idx}, middle ${mid}, ring ${ring}, little ${pinky}; each finger also gets 2 cast-on or picked-up sts between fingers.`,
      `Little finger first: knit the ${pinky} little-finger sts, CO 2 sts in the gap. Work in the round for ${fmt(fl.pinky)}. ${spec.fingerless ? 'Work 1x1 rib for 2 rounds, BO loosely.' : '*K2tog; rep from * around, cut yarn, thread through, pull tight.'}`,
      `Upper hand: Return the rest to needles, pick up 2 sts at the base of the little finger and knit 3 rounds on the remaining ${full - pinky + 2} sts.`,
      `Ring finger: ${ring / 2} sts from the back, CO 2, ${ring / 2} from the palm, pick up 2 from the previous finger. Work ${fmt(fl.ring)}, ${close}.`,
      `Middle finger: ${mid / 2} sts from the back, CO 2, ${mid / 2} from the palm, pick up 2. Work ${fmt(fl.middle)}, ${close}.`,
      `Index finger: the remaining ${idx} sts plus 2 picked up from the middle finger. Work ${fmt(fl.index)}, ${close}.`,
      `Thumb: ${thumb} held sts plus 3 picked up across the gap. Work ${fmt(fl.thumb)}, ${close}.`,
      'Make the second glove the same way. Weave in ends, using tails to close any gaps between fingers.',
    ];
    return { finished: `${spec.fingerless ? 'Fingerless gloves, hand' : 'Hand'} ${fmt(full / spi)} around`, area: 2 * (full / spi) * sz.len * (spec.fingerless ? 1.1 : 1.6), stitchKey: 'stockinette',
      sections: [{ h: 'Cuff and hand (make 2)', steps }, { h: 'Fingers', steps: fing }], schematic: { kind: 'mitten', w: full / spi / 2, h: sz.len + 2.5, fingers: true }, notes: ['Use a fine yarn (fingering or sport) for comfortable fingers.'], skill: 3 };
  }

  // ---------- Socks (top-down, heel flap) ----------
  function socks(spec, g, slipper) {
    const sz = spec.custom ? { foot: spec.custom.foot, len: spec.custom.len || spec.custom.foot * 1.15 } : (FEET[spec.size] || FEET.womenM);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const sts = mult(sz.foot * 0.9 * spi, 4);
    const h = sts / 2;
    const legLen = slipper ? 1.5 : sz.len * 0.65;
    const cuff = slipper ? 1 : 1.5;
    const toeRounds = (sts / 2 - sts / 4) / 4 * 2 + sts / 4 / 4;
    const toeLen = toeRounds / rpi;
    const turnA = Math.floor(h / 2) + 1;
    const t1 = sts - 4 * Math.round(sts / 8), t2 = Math.max(8, t1 - 4 * Math.round(t1 / 8));
    const steps = [
      `CO ${sts} sts. Join in the round. Work ${slipper ? '2x2 rib' : '1x1 rib'} for ${fmt(cuff)}.`,
      `Leg: Knit until sock measures ${fmt(cuff + legLen)} from CO.`,
      `Heel flap: Work back and forth on the first ${h} sts (leave the rest for the instep).`,
      '  Row 1 (RS): *Slip 1 purlwise with yarn in back, k1; rep from * to end.',
      '  Row 2 (WS): Slip 1 purlwise with yarn in front, purl to end.',
      `  Repeat these 2 rows ${h / 2} times (${h} rows).`,
      `Turn heel: Row 1 (RS): Sl1, k${turnA}, ssk, k1, turn.`,
      `  Row 2: Sl1, p${2 * turnA - h + 3 > 0 ? 2 * turnA - h + 3 : 5}, p2tog, p1, turn.`,
      '  Row 3: Sl1, knit to 1 st before the gap, ssk, k1, turn.',
      '  Row 4: Sl1, purl to 1 st before the gap, p2tog, p1, turn.',
      '  Repeat Rows 3–4 until all heel sts are worked (end with a WS row; drop the final k1/p1 if there are no sts left for it).',
      `Gusset: Knit across the heel. Pick up and knit ${h / 2 + 1} sts along the side of the flap, knit the instep ${h} sts, pick up ${h / 2 + 1} sts along the other side. Mark the instep.`,
      'Decrease round: Knit to 3 sts before instep, k2tog, k1, knit instep, k1, ssk, knit to end. Next round: Knit.',
      `Repeat these 2 rounds until ${sts} sts remain.`,
      `Foot: Knit until foot measures ${fmt(sz.len - toeLen - (slipper ? 0 : 0.25))} from the back of the heel (about ${fmt(toeLen)} less than the full foot).`,
      `Toe: Decrease round: *Knit to 3 sts before instep, k2tog, k1; k1, ssk, knit to 3 sts before end of instep, k2tog, k1; k1, ssk; knit to end. (4 sts decreased) Work this every other round until ${t1} sts remain, then every round until ${t2} remain.`,
      'Graft the toe closed with Kitchener stitch. Make a second sock the same.',
    ];
    return { finished: `Foot ${fmt(sts / spi)} around × ${fmt(sz.len)} long`, area: 2 * (sts / spi) * (legLen + cuff + sz.len) * 1.1, stitchKey: 'stockinette',
      sections: [{ h: slipper ? 'Slipper socks (make 2)' : 'Socks (make 2)', steps }], schematic: { kind: 'sock', w: sts / spi / 2, h: legLen + cuff, foot: sz.len },
      notes: slipper ? ['Use bulky or worsted yarn held double for a thick slipper. Add a non-slip sole (puffy paint dots or a suede sole) for safety on hard floors.'] : ['Socks are worn with slight negative ease (10% smaller than the foot) so they don’t bag.', 'Fingering-weight sock yarn with some nylon wears best.'],
      skill: 2 };
  }

  // ---------- Tam ----------
  function tam(spec, g) {
    const sz = spec.custom ? { head: spec.custom.head } : (HEADS[spec.size] || HEADS.adultS);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const brim = mult(sz.head * 0.9 * spi, 8);
    const body = mult(sz.head * 1.45 * spi, 8);
    const sec = body / 8;
    return { finished: `Fits ${fmt(sz.head)} head; about ${fmt(body / spi / Math.PI)} across`, area: Math.PI * Math.pow(body / spi / Math.PI / 2 + 1, 2) * 1.2, stitchKey: 'stockinette',
      sections: [{ h: 'Tam', steps: [
        `CO ${brim} sts. Join in the round. Work 1x1 rib for 1.25 in (3 cm).`,
        `Increase round: Increase ${body - brim} sts evenly around. (${body} sts)`,
        `Knit for ${fmt(Math.max(2, sz.head * 0.12))}.`,
        `Crown set-up: *K${sec}, pm; rep from * 8 times.`,
        `Decrease round: *Knit to 2 sts before marker, k2tog; rep from *. Work a decrease round every other round until ${8 * Math.max(2, Math.round(sec / 3))} sts remain, then every round until 8 sts remain.`,
        'Cut yarn, thread through remaining sts, pull tight.',
        'Block over a dinner plate the same width as the tam so it lies flat with a crisp edge.',
      ] }], schematic: { kind: 'tam', w: body / spi / Math.PI, h: 2 }, notes: ['A tam is a great canvas for Fair Isle: pick colourwork in the stitch question.'], skill: 1 };
  }

  // ---------- Vest / tank (bottom-up pieces, set-in armholes, no sleeves) ----------
  function vest(spec, g, tank) {
    const SW = root.KnitWitSweater || (typeof require !== 'undefined' ? require('./sweater.js') : null);
    const d = SW.dims(Object.assign({}, spec, { fit: spec.fit || (tank ? 'fitted' : 'classic') }), g);
    const spi = d.spi, rpi = d.rpi;
    const half = even(d.F / 2 * spi);
    const sh = even((tank ? d.shoulder * 0.8 : d.shoulder) * spi);
    const bo = even(1 * spi) / 2;
    const decs = Math.max(0, (half - 2 * bo - sh) / 2);
    const ah = d.armhole + (tank ? 1 : 0.5);
    const neck = spec.neck === 'v' ? 'v' : spec.neck === 'scoop' || tank ? 'scoop' : 'crew';
    const nb = even((neck === 'scoop' ? d.backNeck * 1.3 : d.backNeck) * spi);
    const depth = neck === 'v' ? d.vDepth + 1 : neck === 'scoop' ? d.scoopDepth + 1 : d.crewDepth;
    const shSt = (sh - nb) / 2;
    const ctr = neck === 'v' ? 0 : even(nb * 0.4);
    const each = (nb - ctr) / 2;
    const back = [
      `CO ${half} sts. Work 1x1 rib for ${fmt(d.hem)}, then stockinette until piece measures ${fmt(d.under)}, ending with a WS row.`,
      `Armholes: BO ${bo} sts at the beginning of the next 2 rows, then decrease 1 st at each end every RS row ${decs} times. (${sh} sts)`,
      `Work until armhole measures ${fmt(ah)}. BO ${shSt} sts for each shoulder and the centre ${nb} sts.`,
    ];
    const front = [
      'CO and work as for the back, including armholes.',
      neck === 'v' ? `When front measures ${fmt(d.under + ah - depth)} from CO, divide at the centre and work each side separately, decreasing 1 st at the neck edge ${spread(nb / 2, Math.round(depth * rpi), 'row', 2)}.`
        : `When front is ${fmt(depth)} below the shoulder, BO the centre ${ctr} sts and work each side separately, decreasing 1 st at each neck edge every RS row ${each} times.`,
      `Work until front matches back. BO the remaining ${shSt} sts for each shoulder.`,
    ];
    const fin = [
      'Block pieces. Sew shoulder seams.',
      `Neckband: pick up and knit about ${even(d.neckCirc * spi * (neck === 'crew' ? 1 : 1.25))} sts around the neck. Work 1x1 rib for ${tank ? '0.5 in (1.3 cm)' : '1 in (2.5 cm)'}${neck === 'v' ? ', working a centre double decrease at the point every round' : ''}. BO in rib.`,
      `Armhole bands: pick up about ${even(ah * 2 * rpi * 0.75 + 2 * bo)} sts around each armhole. Work 1x1 rib for ${tank ? '0.5 in (1.3 cm)' : '1 in (2.5 cm)'}. BO in rib.`,
      'Sew side seams.',
    ];
    return { finished: `${tank ? 'Tank' : 'Vest'}, chest ${fmt(2 * half / spi)}, ${fmt(d.under + ah)} long`, area: 2 * (half / spi) * (d.under + ah) * 0.9, stitchKey: spec.stitch || 'stockinette',
      sections: [{ h: 'Back', steps: back }, { h: 'Front', steps: front }, { h: 'Finishing', steps: fin }],
      schematic: { kind: 'vest', w: 2 * half / spi, h: d.under, yoke: ah, neck, tank }, notes: ['Proportions come from typical measurements for this chest size; check armhole depth against the wearer.'], skill: 2 };
  }

  // ---------- Pillow ----------
  function pillow(spec, g) {
    const w = (spec.custom && spec.custom.w) || (PILLOWS[spec.size] || PILLOWS.p16).w;
    const spi = g.sts / 4;
    const st = spec.stitch || 'stockinette';
    const S = (root.KnitWit || {}).STITCHES || {};
    const info = S[st] || { mult: 1, plus: 0, flat: ['Knit RS rows, purl WS rows.'], name: 'Stockinette' };
    const co = Math.max(info.mult + info.plus, Math.round((w * 0.95 * spi - info.plus) / info.mult) * info.mult + info.plus);
    return { finished: `Cover for a ${fmt(w)} square pillow form`, area: 2 * w * w * 0.95, stitchKey: st,
      sections: [{ h: 'Front and back (make 2)', steps: [`CO ${co} sts (5% smaller than the form so it fits snugly).`, `Work in ${info.name}:`, ...(info.flat || []).map((r) => '  ' + r), `Continue until piece is square (${fmt(w * 0.95)}). BO.`] },
        { h: 'Finishing', steps: ['Block both pieces to the same size.', 'With wrong sides together, sew three sides with mattress stitch.', 'Insert the pillow form and sew the fourth side closed (or add buttons for a removable cover).'] }],
      schematic: { kind: 'rect', w, h: w, label: 'Pillow' }, notes: ['Cotton, wool or a cotton blend in worsted weight wears well on a sofa.'], skill: 0 };
  }

  // ---------- Bag ----------
  function bag(spec, g) {
    const b = (spec.custom && spec.custom.w) ? { w: spec.custom.w, d: spec.custom.w * 0.3, h: spec.custom.h || spec.custom.w } : (BAGS[spec.size] || BAGS.tote);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const baseW = even(b.w * spi), baseRows = even(b.d * rpi * 1.6);
    const around = 2 * baseW + 2 * Math.round(baseRows / 2);
    const strap = even(1.25 * spi);
    return { finished: `${fmt(b.w)} wide × ${fmt(b.h)} tall × ${fmt(b.d)} deep, plus straps`, area: (2 * b.w + 2 * b.d) * b.h + b.w * b.d + 2 * 1.25 * 24, stitchKey: ['garter', 'seed', 'stockinette'].includes(spec.stitch) ? spec.stitch : (spec.stitch ? 'stockinette' : 'garter'),
      sections: [{ h: 'Base', steps: [`CO ${baseW} sts. Knit every row (garter) for ${fmt(b.d)} (about ${baseRows} rows, ${baseRows / 2} ridges). Do not bind off.`] },
        { h: 'Sides', steps: [`Knit across, then pick up and knit 1 st in each garter ridge along the short side (${baseRows / 2} sts), ${baseW} sts along the CO edge, and ${baseRows / 2} along the other side. (${around} sts) Join in the round.`,
          `Work in ${spec.stitch === 'seed' ? 'seed stitch' : spec.stitch && spec.stitch !== 'garter' ? 'stockinette' : 'garter (knit 1 round, purl 1 round)'} until bag measures ${fmt(b.h - 1)} from the base.`,
          'Work 1 in (2.5 cm) of garter for a firm top edge. BO.'] },
        { h: 'Straps (make 2)', steps: [`CO ${strap} sts. Knit every row until strap measures ${fmt(b.w > 12 ? 24 : 14)}. BO.`, `Sew each strap end to the inside top edge, ${fmt(b.w * 0.25)} in from the sides.`] }],
      schematic: { kind: 'bag', w: b.w, h: b.h }, notes: ['Cotton or linen holds its shape best. Line the bag with fabric if you will carry heavy items.'], skill: 1 };
  }

  // ---------- Skirt (top-down, A-line) ----------
  function skirt(spec, g, dressTop) {
    const s = spec.custom && spec.custom.waist ? { waist: spec.custom.waist, hip: spec.custom.hip || spec.custom.waist + 10 } : (LOWER[spec.size] || LOWER.M);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const L = (spec.custom && spec.custom.l) || r1((({ mini: 16, knee: 22, midi: 28, maxi: 38 })[spec.skirtLen] || 22) * Math.min(1, s.hip / 40));
    const w = mult(s.waist * 0.95 * spi, 8);
    const hp = mult((s.hip + 2) * spi, 8);
    const hipDepth = 7.5;
    const hem = mult(Math.max(s.hip + 2, (s.hip + 2) * (1 + L / 60)) * spi, 8);
    const inc1 = (hp - w) / 8, inc2 = (hem - hp) / 8;
    return { finished: `Waist ${fmt(w / spi)}, hip ${fmt(hp / spi)}, hem ${fmt(hem / spi)} around, ${fmt(L)} long`, area: ((w + hem) / 2 / spi) * L, stitchKey: 'stockinette',
      sections: [{ h: 'Waistband', steps: [`CO ${w} sts. Join in the round. Work 1x1 rib for 1.5 in (4 cm) for a pull-on waist${dressTop ? '' : ' (or knit a 1.5 in casing, fold it and thread 1 in elastic through)'}.`] },
        { h: 'Hip shaping', steps: [`Set-up: *K${w / 8}, pm; rep from * 8 times.`, 'Increase round: *Knit to marker, M1R, sm; rep from *. (8 sts increased)', `Work an increase round ${spread(inc1, Math.round(hipDepth * rpi), 'round')} (${hp} sts).`] },
        { h: 'A-line to hem', steps: [...(inc2 > 0 ? [`Work an increase round ${spread(inc2, Math.round((L - 1.5 - hipDepth - 1) * rpi), 'round')} (${hem} sts).`] : []), `Knit until skirt measures ${fmt(L - 1)} from CO.`, 'Hem: Purl 1 round, knit 1 round, 4 times (garter hem that won’t roll). BO loosely.'] }],
      schematic: { kind: 'skirt', w: s.waist, hem: hem / spi, h: L }, notes: ['Try it on as you go and adjust length before the hem.'], skill: 1 };
  }

  // ---------- Dress (sweater top + A-line skirt) ----------
  function dress(spec, g) {
    const SW = root.KnitWitSweater || (typeof require !== 'undefined' ? require('./sweater.js') : null);
    const top = SW.build(Object.assign({}, spec, { construction: spec.construction || 'raglan', direction: 'top', length: 'cropped', sleeve: spec.sleeve || 'short' }), g);
    const d = SW.dims(spec, g);
    const spi = g.sts / 4, rpi = g.rows / 4;
    const L = r1((({ mini: 30, knee: 36, midi: 42, maxi: 52 })[spec.skirtLen] || 36) * Math.min(1, d.C / 37));
    const body = even(d.F * spi);
    const waistDec = mult(body * 0.1, 4);
    const hemSts = mult(body * 1.35, 4);
    const bodyIdx = top.sections.findIndex((s) => s.h === 'Body');
    top.sections[bodyIdx] = { h: 'Body (dress)', steps: [
      top.sections[bodyIdx].steps[0],
      `Knit for 3 in (7.5 cm). Waist: decrease ${waistDec} sts evenly over the next 2 in (5 cm), on 2 rounds. Knit 2 in.`,
      `Skirt: Increase ${hemSts - (body - waistDec)} sts evenly, spread over ${Math.max(4, Math.round((L - d.armhole - 9) / 2.5))} increase rounds placed about every 2.5 in (6.5 cm), until you have ${hemSts} sts.`,
      `Knit until dress measures ${fmt(L - 1)} from the underarm. Hem: 4 garter ridges (purl 1 round, knit 1 round). BO loosely.`] };
    top.finished = top.finished.replace(/^Pullover/, 'Dress').replace(/Body .*? from underarm/, `${fmt(L)} from underarm`);
    top.area += (body / spi) * L * 1.1;
    top.schematic = Object.assign({}, top.schematic, { kind: 'dress', h: L });
    return top;
  }

  // ---------- Toy bear ----------
  function toy(spec, g) {
    const t = TOYS[spec.size] || TOYS.medium;
    const spi = g.sts / 4;
    const scale = t.h / 9 * (4.5 / spi * 1.3);
    const body = mult(Math.max(24, 40 * (t.h / 9) * (spi / 5)), 8);
    const head = mult(body * 0.85, 8);
    const limb = even(body * 0.3);
    const part = (name, sts, len, endNote) => [
      `${name}: CO 8 sts on double-pointed needles, leaving a tail. Join. Knit 1 round.`,
      `Increase round: *K1, M1; rep from *. Knit 1 round. Repeat these 2 rounds, adding 8 sts each time (*K2, M1*, then *K3, M1* …) until you have ${sts} sts.`,
      `Knit for ${fmt(len)}.`,
      `Decrease the same way (*K${sts / 8 - 2}, k2tog* and so on, every other round) until ${Math.max(8, sts / 2)} sts remain. ${endNote}`,
    ];
    return { finished: `Bear about ${fmt(t.h)} tall`, area: t.h * t.h * 0.9, stitchKey: 'stockinette',
      sections: [{ h: 'Body', steps: part('Body', body, t.h * 0.22, 'Stuff firmly. Finish decreasing to 8 sts, close.') },
        { h: 'Head', steps: [...part('Head', head, t.h * 0.15, 'Stuff firmly; finish decreasing to 8 sts and close.'), 'Ears (make 2): CO 8 sts, work 6 rows in garter, decrease to 4 sts, BO. Sew on.'] },
        { h: 'Arms and legs (make 4)', steps: [`CO ${limb} sts. Join in the round. Knit for ${fmt(t.h * (0.25))} (legs) or ${fmt(t.h * 0.22)} (arms).`, 'Next round: *K2tog; rep from *. Cut yarn, thread through, pull tight. Stuff lightly.'] },
        { h: 'Finishing', steps: ['Sew head to body, then limbs. Embroider eyes and nose with black yarn (safer than plastic eyes for babies).'] }],
      schematic: { kind: 'toy', w: t.h * 0.6, h: t.h }, notes: [`Use a needle 2 sizes smaller than usual so the stuffing doesn't show (gauge about ${Math.round(spi * 1.25 * 4)} sts per 4 in).`, 'Use toy-safe polyester stuffing.'], skill: 2 };
  }

  const TYPES = {
    mittens: { name: 'Mittens', skill: 1, blurb: 'Thumb gusset, in the round.', sizes: HANDS, custom: [['hand', 'Hand around'], ['len', 'Wrist to fingertip']], build: mittens },
    gloves:  { name: 'Gloves',  skill: 3, blurb: 'Five fingers, in the round.', sizes: HANDS, custom: [['hand', 'Hand around'], ['len', 'Wrist to fingertip']], build: gloves },
    socks:   { name: 'Socks',   skill: 2, blurb: 'Top-down, heel flap, wedge toe.', sizes: FEET, custom: [['foot', 'Foot around'], ['len', 'Foot length']], build: (s, g) => socks(s, g, false) },
    slippers:{ name: 'Slippers', skill: 1, blurb: 'Thick short socks for indoors.', sizes: FEET, custom: [['foot', 'Foot around'], ['len', 'Foot length']], build: (s, g) => socks(s, g, true) },
    tam:     { name: 'Tam / beret', skill: 1, blurb: 'Ribbed band, flat round crown.', sizes: HEADS, custom: [['head', 'Head around']], build: tam },
    vest:    { name: 'Vest',    skill: 2, blurb: 'Sleeveless sweater in pieces.', sizes: null, build: (s, g) => vest(s, g, false) },
    tank:    { name: 'Tank top', skill: 2, blurb: 'Fitted, scoop neck, narrow straps.', sizes: null, build: (s, g) => vest(s, g, true) },
    pillow:  { name: 'Pillow cover', skill: 0, blurb: 'Two squares, seamed.', sizes: PILLOWS, custom: [['w', 'Pillow form size']], build: pillow },
    bag:     { name: 'Bag',     skill: 1, blurb: 'Garter base, sides in the round.', sizes: BAGS, custom: [['w', 'Width'], ['h', 'Height']], build: bag },
    skirt:   { name: 'Skirt',   skill: 1, blurb: 'Top-down A-line, in the round.', sizes: LOWER, custom: [['waist', 'Waist'], ['hip', 'Hip'], ['l', 'Length']], build: (s, g) => skirt(s, g, false) },
    dress:   { name: 'Dress',   skill: 2, blurb: 'Top-down sweater top, A-line skirt.', sizes: null, build: dress },
    toy:     { name: 'Toy bear', skill: 2, blurb: 'Small stuffed bear in pieces.', sizes: TOYS, custom: null, build: toy },
  };

  const api = { TYPES, HANDS, FEET, HEADS, PILLOWS, BAGS, LOWER, TOYS };
  root.KnitWitProjects = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
