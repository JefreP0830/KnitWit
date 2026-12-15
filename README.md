# KnitWit

Turn a knitting idea into a pattern you can follow. Live: https://jefrep0830.github.io/KnitWit/

## What it does
- **Describe an idea** by typing, pasting a link, or adding a photo.
- **Guided questions** fill in what the idea didn't say: project, size, construction, neckline, yarn weight (or your own gauge), stitch, ball size.
- **19 project types**: washcloth, scarf, cowl, hat, tam, blanket, shawl, pillow, bag, mittens, gloves (incl. fingerless), socks, slippers, sweater, vest, tank, skirt, dress, toy bear.
- **Sweaters on the Ann Budd model** (gauge x size x construction): raglan, circular yoke, saddle shoulder, set-in, modified drop, drop shoulder; top-down or bottom-up; pullover or cardigan; 9 necklines; 13 sizes, child 2 to adult 3XL. KnitWit computes its own numbers.
- **Stitch library as charts**: stockinette, garter, seed, 1x1 and 2x2 rib, twisted rib, rope cables, feather-and-fan lace, eyelets, bobbles, brioche, two-colour stripes, Fair Isle.
- **A chart with every pattern**: standard symbols, numbered rows, red repeat box, a key, and the same chart written out row by row. Hats and tams also get a crown-shaping chart. The written rows are generated from the chart, so they always match.
- **Yarn calculator**: stitch spacing, cast-on, rows, yarn per stitch, total length and balls; optional swatch-measured mode.
- **Save, name, print, export/import** patterns in the browser (localStorage); no account.

## Limits
- Without the optional AI server, idea text and link words are read by keyword matching; links aren't fetched and photos give a colour palette only.
- Textured stitches change gauge; KnitWit adjusts stitch counts and tells you the in-pattern gauge to swatch for.
- Yarn amounts are estimates (stitch width x calibrated factor, +10-12%).
- KnitWit writes knitting patterns only; crochet requests get a knitted version.

## Files
- `index.html`, `css/styles.css`
- `js/stitches.js`: stitch library as chart grids; chart-to-written-rows generator
- `js/sweater.js`: sweater engine (constructions, necklines, cardigans, sizes)
- `js/projects.js`: the other project builders
- `js/knit.js`: pattern engine, yarn maths, idea parsing (runs in Node too)
- `js/app.js`: UI, chart and schematic drawing

Standards: [Craft Yarn Council](https://www.craftyarncouncil.com/standards).
