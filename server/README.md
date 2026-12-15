# KnitWit AI server

A tiny Cloudflare Worker that lets KnitWit read links and photos with Claude.
The browser sends the idea, link and photo here; the Worker opens the link, asks Claude
(model `claude-opus-5-5`, low effort, structured JSON answers) and returns KnitWit's answers.
Your Claude API key is stored as a Worker secret and never reaches the browser.

## One-time setup (about 10 minutes)
1. Claude API key: sign in at https://console.anthropic.com, add a small credit (the minimum), set a monthly spend limit (e.g. $5) under Limits, then create an API key.
2. Cloudflare: create a free account at https://dash.cloudflare.com.
3. On a computer with Node.js: `cd server && npm install && npx wrangler login`
4. `npx wrangler secret put ANTHROPIC_API_KEY` and paste the key.
5. `npx wrangler deploy` prints an address like `https://knitwit-ai.<you>.workers.dev`.
6. Put that address in `js/config.js` (`window.KNITWIT_AI_URL = '...'`) and push to main.

## Free test first
Before step 6, check it: `curl https://knitwit-ai.<you>.workers.dev/health` should print `{"ok":true}`.

## Cost and safety
- Roughly 1 to 5 US cents per idea read (more for long pages and photos). Text-only short ideas still use free keyword reading.
- Only pages from the origins in `wrangler.toml` (`ALLOWED_ORIGINS`) may call it.
- Turn it off at any time: empty `KNITWIT_AI_URL` in `js/config.js`, or delete the Worker in Cloudflare. The app falls back to keyword reading.
