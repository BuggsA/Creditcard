# Creditcard — three design directions

Three standalone prototypes of a "find the credit card for you" site. Each one handles the same goal (search by benefits, read and compare cards easily) in a deliberately different way, so you can pick a direction and build from there.

| Dir | Name | Feel | How you find a card |
| --- | --- | --- | --- |
| [`a-finder/`](a-finder) | **Finder** | Clean, airy, light blue. Familiar "catalog" UX. | Tap benefit tiles → filter sidebar with chips + sort → card detail → side-by-side compare (up to 4, "only show differences"). |
| [`b-matchmaker/`](b-matchmaker) | **Kindred** | Warm cream & coral, serif type, friendly copy. | 5-question quiz, one question per screen → one top pick with plain-English "why it fits you" → runners-up, head-to-head verdicts, full ranked list. |
| [`c-explorer/`](c-explorer) | **CardCove** | Dark, data-dense, monospace numbers. For power users. | Enter your monthly spending (sliders/presets) + must-have toggles → sortable table of *your* dollar value per card, stacked value bars, expandable rows, compare dock that tells you what spending would flip the winner. See [CardCove features](#cardcove-features). |

Prototypes A and B carry a `noindex` tag so search engines only index CardCove (`c-explorer`), the live site. CardCove's home page is at `/` and its calculator at `/calculator/` (see [CardCove pages](#cardcove-pages)).

## Card data

`shared/cards.js` holds 53 real US cards (Chase, American Express, Capital One, Citi, Wells Fargo, Bank of America, U.S. Bank, Discover, plus Apple Card, Bilt, Fidelity and Robinhood), covering travel, hotel, airline, cash back, 0% APR, credit-building and small-business cards. Offers were researched from issuer pages and card-review sites on the `AS_OF` date in that file; cards added later carry their own `checked` date (shown on their pages), and `url` links straight to the card's page at the issuer.

The same file holds the **value engine** every page uses: single-card value, cards used together (`walletRewards`: each dollar goes to the best card, caps spill over to the next-best card), **points pooling** (`POOLS`: Chase Freedom/Ink Cash points are worth Sapphire value next to a Sapphire, likewise Citi Double Cash/Strata with Strata Premier and Capital One Quicksilver/Savor with a Venture card), the best card combinations (`bestCombos`), and the spending at which a fee card beats the best no-fee card (`breakEven`). Tests: `node --test tests/*.test.mjs`.

- **Welcome offers change often and many vary by applicant.** Cards whose offer conflicted across sources carry an `offerNote` that is shown to visitors. Every card links to its issuer's site.
- **APRs are not listed**, because they depend on the applicant. The sites say "Variable — set by issuer".
- **Values are estimates**: `pointValue` is our cents-per-point estimate, `credits[].value` is a realistic share of each credit's face value, and `caps` / `firstYearFee` are counted in the math.
- Re-check offers regularly (monthly is a reasonable cadence) and update `AS_OF` when you do.

## CardCove pages

| Address | What it is | Source |
| --- | --- | --- |
| `/` | Home page: hero, today's picks for a typical household, the three tools, Offer watch, rankings, comparisons, stories, method, FAQ | generated (`homePage` in `scripts/build-cardcove-pages.mjs`) |
| `/calculator/` | The calculator (table of every card for your spending) | hand-written `c-explorer/public/calculator/index.html` + `app.js` |
| `/wallet/` | Wallet builder | generated shell + `wallet.js` |
| `/compare/`, `/compare/<a>-vs-<b>/` | Compare picker and 29 head-to-head pages | generated (+ `compare.js`) |
| `/best/`, `/best/<slug>/` | Rankings | generated |
| `/offers/` | Offer watch: welcome offers that changed, newest first | generated from `OFFER_LOG` in `shared/cards.js` |
| `/cards/<id>/`, `/stories/…`, `/about/`, `/privacy/` | Card breakdowns, data stories, method, privacy | generated |

The calculator used to live at `/`. Links shared before the move (`/#s=…`) still work: the home page forwards any address with calculator settings in it to `/calculator/` with the same settings.

**When you re-check offers:** update the card in `shared/cards.js`, set `AS_OF`, and add a line per change to the top of `OFFER_LOG` (kind `up`, `down`, `easier`, `harder` or `new`, with short "was" and "now" terms). The home page and `/offers/` pick it up on the next build.

## CardCove features

Built around the questions people ask most on card forums (e.g. r/CreditCards' recommendation template):

- **Your picks** — above the table: the most valuable card in year one, the best to keep long-term, the best with no annual fee, and the best 2-card setup (with which card to use for what).
- **Wallet builder** (`/wallet/`, `public/wallet.js`) — the best 1–4 cards to carry together, a "which card to use" cheat sheet (copy or share it), how much each extra card adds, and other strong setups. Keeps cards you have, limits total fees, optimizes for year one or the long run, and counts pooled points at their pooled value.
- **Compare** (`/compare/`) — pick any two cards; 29 popular matchups have their own page (who wins for 5 household types, what spending would flip it, both together, value chart, side-by-side terms).

- **Cards I already have** — add your current cards and every row shows only what a new card *adds* on top of them ("what should my next card be?").
- **Can I actually earn the bonus?** — a sign-up bonus only counts when your monthly spending reaches its requirement in time (e.g. $30,000 in 3 months doesn't count at $2,070/mo); the bonus shows struck through, with the spending it needs.
- **Business cards** — marked "Business" and shown by default; untick "Include small-business cards" to hide them. They have their own ranking page and are compared with other business cards.
- **Is the fee worth it after year one?** — a "Yr 2+" column (▲ = beats the best no-fee card for you) and a plain-English verdict in each row, including how much of a card's credits you'd need to use to break even.
- **Can I get it?** — Chase 5/24 check from "cards opened in the last 24 months" (with an option to hide likely denials), plus each issuer's bonus/application rules.
- **Walmart / Target / Costco** — move part of your grocery spend to stores most cards don't count as groceries; network notes flag that Costco warehouses only take Visa.
- **Spending abroad** — foreign transaction fees are subtracted from cards that charge them.
- **Your assumptions** — value points at simple redemptions (≈1¢), our estimate, or transfer partners (≈2¢); count credits at nothing, a realistic share, or full face value.
- **Share setup** — the URL always encodes your spending, wallet and assumptions, so a link reproduces the exact table.

## CardCove: design

- **Type:** Newsreader for headlines (upright, no italic accents) and Schibsted Grotesk for everything else, numbers included (tabular figures, no code font). Both are self-hosted from `c-explorer/public/fonts/` under the SIL Open Font License, preloaded on every page, so no request goes to Google.
- **Icons:** CardCove's own set in `shared/cards.js` (`ICONS`, `CC.icon(name)`): 24×24, 1.6 stroke, round caps, each with one tinted solid detail (class `a`) that echoes the chip on the card art. Small marks drawn by CSS (sort arrows, win markers, +/−, toggles) use the same shapes (`--mk-*` in `base.css`) instead of text glyphs like ▲ or →.
- **Card art:** `CC.cardArt(card, size)` draws each card in its own colors (chip, issuer, name, network) at `xs`/`sm`/`md`/`lg`/`xl`.
- **Light and dark themes** follow the device setting; the sun/moon button stores a choice (`cc-theme`). All colors are tokens in `base.css`; edit them there, not in `styles.css` (calculator) or `page.css` (guide pages).
- **Keeping it from looking machine-made.** We avoid the patterns people now read as "AI-generated": italic highlighted words in serif headlines, cream backgrounds, gradient glows, pill "kicker" chips, rows of three identical icon cards, uppercase letter-spaced labels everywhere, and a dash in every sentence. Prefer plain labels, flat surfaces with a rule or a border, real data in place of decoration (the worked example on the home page), and short sentences.
- **Cove contours** (`icons/contours.svg`, class `contours`) are the one background motif.

## CardCove: search & sharing

CardCove is built to be found in search and to look good when shared:

- **Issuer pages** (`/issuers/<issuer>/`, for issuers with four or more cards): every card from that issuer ranked, the best combination within the issuer (the "Chase trifecta" question), and its application rules.
- **Card pages answer common questions** from the card's data (worth the fee? credit score needed? sign-up bonus? foreign transaction fee?), marked up as `FAQPage`.
- **Titles carry the month of the last data check** ("Best credit cards for groceries (December 2026)"), and descriptions stay under about 155 characters. `scripts/build-cardcove-pages.mjs` uses `fit()` and `fit155()` for that.
- **Caching:** `c-explorer/public/_headers` caches fonts for a year and images for a week; CSS and JS are re-checked hourly.
- **Guide pages search engines can read** — `c-explorer/public/cards/<id>/` (one "is it worth it?" breakdown per card), `c-explorer/public/best/` and `best/<slug>/` (best cards for groceries, dining, travel, hotels, airlines, cash back, flat rate, business, no annual fee, sign-up bonuses, 0% APR, no foreign fees and building credit) and `compare/<a>-vs-<b>/`. Each links into the calculator with the matching spending pre-filled.
- **Facts of their own on every page** (the lesson from Paybook: Google holds back template pages that only restate terms) — card pages have a "What stands out" box (rank among all cards, the spending at which the fee pays off, credits advertised vs. counted, best partner card, points pooling), a value-by-spending chart against the best no-fee card, and ranks for five household types; comparison pages work out who wins for each household and what would flip it.
- **Stories** (`/stories/`) — shareable data pieces: *The fee line* (break-even spending for every annual-fee card, with and without credits) and *The credits gap* (advertised credits vs. what people use). Each figure has `id="infographic"` and its own share image. This is what earns links.
- **Tags on every page** — title, description, canonical URL, Open Graph and Twitter/X preview tags, plus schema.org structured data (`CreditCard`, `ItemList`, `BreadcrumbList`, `WebApplication`).
- **Share images** — a 1200×630 preview image for the home page and for every card (`c-explorer/public/og/`), plus app icons and a web app manifest for "Add to Home Screen".
- **`sitemap.xml` and `robots.txt`**, and real 404s for unknown URLs.
- **About & Privacy pages** — `/about/` explains how cards are valued, where the data comes from and that no issuer pays to be ranked; `/privacy/` says exactly what is stored. Search engines look for this on finance sites.
- **Home page FAQ** — a short "About CardCove" section (with `FAQPage` data) gives search engines readable text, since the table itself is drawn by JavaScript.
- **Sharing in the app** — "Share setup" opens the phone's share sheet (or copies the link on desktop); each expanded card has "Share card" and "Full breakdown" links.

Pages are written with a `{{SITE}}` placeholder. The small Worker in `c-explorer/src/worker.js` replaces it with whatever domain the site is served from, so canonical links, previews and the sitemap are correct on `workers.dev` and on a custom domain without any config.

**The real domain is set in `SITE_URL`** (`c-explorer/wrangler.jsonc`, currently `https://credit.loopi.sh`). Every page names that domain as the real one, and visits to any other address (like `workers.dev`) are permanently redirected there, so Google doesn't index the same pages twice. If the domain changes, update it there. Local `npm run dev` is never redirected.

After editing card data, regenerate from the repo root:

```bash
node scripts/sync-cards.mjs
```

```bash
node scripts/build-cardcove-pages.mjs
```

```bash
node scripts/build-cardcove-images.mjs
```

Run the pages script before the images script (it writes `scripts/.cardcove-pages.json`, the list of comparisons and stories the images script draws). The images script needs Playwright (`npm i -D playwright && npx playwright install chromium`). Once the site is live, submit `https://<your-domain>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Run locally

Each directory is a static site (no build step). From any of the three folders:

```bash
npm install
npm run dev
```

Or just open `public/index.html` with any static file server.

## Deploy to Cloudflare

Each folder is its own Cloudflare Worker that serves static assets (`wrangler.jsonc` → `assets.directory: ./public`). CardCove also has a tiny Worker script for its search and sharing URLs (see above); it needs no extra setup. Worker names: `creditcard-finder`, `creditcard-matchmaker`, `creditcard-explorer`.

**Git-connected (Workers Builds):** create one Worker per prototype, connect this repo, and set:

- **Root directory:** `a-finder` (or `b-matchmaker` / `c-explorer`)
- **Build command:** *(leave empty)*
- **Deploy command:** `npx wrangler deploy`

The Worker name in the dashboard should match the `name` in that folder's `wrangler.jsonc` (or edit the file to match yours).

**Manual:** `cd a-finder && npx wrangler deploy`

**Preview of a branch (CardCove):** `cd c-explorer && npx wrangler deploy -c wrangler.preview.jsonc` publishes a separate Worker, `cardcove-preview`, on your workers.dev subdomain. It never redirects to the live domain and sends `noindex` (plus a robots.txt that disallows everything), so search engines ignore it. Delete it in the Cloudflare dashboard when you're done.

## Editing card data

Edit `shared/cards.js`, then copy it into all three prototypes:

```bash
node scripts/sync-cards.mjs
```

Each prototype keeps its own copy in `public/cards.js` so every folder deploys on its own.
