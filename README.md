# KnitWit

Turn a knitting idea into a pattern you can follow. Live: https://jefrep0830.github.io/KnitWit/

## What it does (v1)
- **Describe an idea** by typing, pasting a link, or adding a photo.
- **Guided questions** fill in what the idea didn't say: project, size, yarn weight, stitch, gauge, ball size.
- **Pattern generator** for 7 projects: washcloth, scarf, cowl, hat, blanket, top-down triangle shawl, top-down raglan pullover. Each pattern has materials, yardage, needles, gauge, a schematic, step-by-step instructions with tick-boxes, notes and CYC abbreviations.
- **Yarn calculator**: stitch spacing, cast-on count, rows, yarn per stitch, total length and balls. Optional swatch-measured mode for accuracy.
- **Save, name, print, export/import** patterns. Saved in the browser (localStorage); no account.

## How it works / limits
- Static site (GitHub Pages), no server and no AI. Idea text and link words are read with keyword matching against Craft Yarn Council taxonomy.
- Links are not fetched (browsers block reading other sites); only the words in the URL are used.
- Photos stay on the device; KnitWit pulls a colour palette but can't recognise objects.
- Yarn amounts are estimates (stitch width × calibrated factor, +10–12%). Swatch mode is more accurate.

## Files
- `index.html`, `css/styles.css`
- `js/knit.js` – pattern engine and calculator (pure functions, runs in Node too)
- `js/app.js` – UI

Standards: [Craft Yarn Council](https://www.craftyarncouncil.com/standards).
