# StitchFYN marketing site

The public site at www.stitchfyn.com. Plain static HTML, one stylesheet and jQuery. There is no build step and no npm dependencies.

## Run locally

```bash
python -m http.server 8080
```

Then open http://localhost:8080.

## Pages

| File | Clean URL | Purpose |
|---|---|---|
| `index.html` | `/` | Home: the workshop assistant hero, before and after, six steps, screens, example stories, who it's for, customer referral, proof |
| `how-it-works.html` | `/how-it-works` | The four steps, with a link to the guide |
| `features.html` | `/features` | What the app does |
| `verify.html` | `/verify` | The Fabric Safety Seal and the seal-code check |
| `faq.html` | `/faq` | Questions tailors ask |
| `pricing.html` | `/pricing` | Plans (Starter open; Pro and Max coming soon) and the two ways to start |
| `guide.html` | `/guide` | Step-by-step guide with screenshots |
| `privacy.html` | `/privacy` | Privacy notice |
| `404.html` | — | Served for any missing path |

Each page except Pricing ends with one "Next" link, in the order above (the FAQ's and the guide's Next go to Pricing). `/early-adopters` and the old apply aliases redirect to `/pricing` (`_redirects`).

Link between pages with the relative `.html` file name (`features.html`). Canonical URLs, `og:url` and `sitemap.xml` use the clean URL (`https://www.stitchfyn.com/features`), because the host serves pages without the extension. Add every new page to `sitemap.xml`.

Every public claim must match what the app does today (see `DECISIONS.md`, DEC-001, in the parent folder). Check new wording against the app before it goes live.

## Configuration (top of `main.js`)

| Setting | Value | What it does |
|---|---|---|
| `APP_URL` | `https://app.stitchfyn.com` | Turns on the Sign in and Apply links (`/login`, `/signup`) and the seal check on `verify.html`, which opens `APP_URL/public/seals/<code>`. After changing it, run `node scripts/sync-partials.mjs` so the pages' Sign in links match |
| `CF_ANALYTICS_TOKEN` | empty | Cloudflare Web Analytics (DEC-012). Empty means no analytics script loads |
| `WHATSAPP_NUMBER` | `2349072332153` | The StitchFYN WhatsApp line (0907 233 2153). The sync script builds the header, footer and phone bar chat links from it; links in page bodies use the same number, so search for `wa.me` after changing it |
| `WHATSAPP_MESSAGE` | "Hi StitchFYN, I'm a tailor in [city]. I want to get started." | The message those chat links open with |

### Turning on Cloudflare Web Analytics

Use one of these, not both (both would count every visit twice):

1. **Automatic setup (no code change).** In the Cloudflare dashboard, turn on Web Analytics for the Pages project (under the project's metrics; menu names change from time to time). Cloudflare then adds the beacon itself. Leave `CF_ANALYTICS_TOKEN` empty.
2. **Token in `main.js`.** In the dashboard's Web Analytics section, add the site, copy the token from the JS snippet it shows, and paste it into `CF_ANALYTICS_TOKEN`. `main.js` then adds `https://static.cloudflareinsights.com/beacon.min.js` with `data-cf-beacon` on every page.

Cloudflare Web Analytics sets no cookies; DEC-012 chose it over Google Analytics partly to avoid a consent banner. `privacy.html` describes it under "Counting visits"; keep that paragraph in step with whichever analytics is actually on.

## Shared header, footer and phone bar

The nav, the footer and the phone bar (Get started and Chat on WhatsApp) are written once in `partials/` and copied into every page by a small script (Node built-ins only):

```bash
node scripts/sync-partials.mjs          # write the shared markup into every page
node scripts/sync-partials.mjs --check  # exit 1 if any page is out of date
```

Edit the partial, then run the script. Do not edit the markup between the `<!-- header:start … -->` and `<!-- header:end -->` markers (and the `footer` and `apply-bar` ones) inside a page; the next run overwrites it.

The script:
- marks the current page's links with `aria-current="page"`;
- writes `APP_URL + "/login"` and `"/signup"` (read from `main.js`) into the Sign in and Get started links, so they work without JavaScript;
- writes the WhatsApp chat link (`{{WHATSAPP_URL}}`) built from `WHATSAPP_NUMBER` and `WHATSAPP_MESSAGE`;
- gives `privacy.html` a solid nav, because it has no green header for the transparent nav to sit on.

Running it twice changes nothing. To add a page, add it to `PAGES` at the top of the script.

## Old links

The site used to be one long page. `main.js` sends old section links on the home page (`/#how`, `/#platform`, `/#proof`, `/#faq`, `/#founding`, `/#verify`) to the new pages. `/#pattern` stays on the home page. The server never sees the part after `#`, so this has to happen in the browser. `_redirects` (Cloudflare Pages) covers old path-style aliases such as `/apply`..
.

## Click counting

Every Get started and WhatsApp button, the Pro and Max "Tell me when it's ready" links and "Send StitchFYN to my tailor" carry a `data-track` name (for example `signup-hero`, `whatsapp-bar`). On a click, `main.js` sends that name and the page to `/api/click`, and `worker/index.mjs` stores them in Cloudflare Analytics Engine. No cookies, and nothing about the visitor is stored. Cloudflare keeps the counts for about 90 days.

A count means the button was pressed. It does not mean the person sent the WhatsApp message or finished signing up.

To read the counts, create a Cloudflare API token with only the **Account Analytics: Read** permission, then in PowerShell:

```powershell
$env:CLOUDFLARE_ACCOUNT_ID = "<account id>"
$env:CLOUDFLARE_API_TOKEN = "<token>"
node scripts/click-report.mjs 7
```

The number is how many days to include. Never commit the token.

A new button needs a `data-track` name starting with `signup-`, `whatsapp-`, `plan-`, `notify-` or `share-`; the Worker refuses anything else. `npm test` checks the Worker and that no Get started or WhatsApp button is missing its name. Clicks on preview deployments go to a separate dataset, `stitchfyn_clicks_preview`. The plain `python -m http.server` preview has no Worker, so clicks there fail quietly; use `npx wrangler dev` to run the counter locally.
