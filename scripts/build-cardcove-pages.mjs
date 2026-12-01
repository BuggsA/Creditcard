// Generates CardCove's static pages from the card data:
//   c-explorer/public/cards/<id>/index.html     one breakdown page per card (value chart, ranks, best partner)
//   c-explorer/public/best/index.html, best/<slug>/   "best card for …" rankings
//   c-explorer/public/compare/index.html, compare/<a>-vs-<b>/   head-to-head comparisons
//   c-explorer/public/wallet/index.html         the wallet builder (interactive; wallet.js)
//   c-explorer/public/stories/…                 data stories
//   c-explorer/public/about/, privacy/, sitemap.xml, robots.txt
//   c-explorer/public/index.html (home page), offers/ (offer watch)
//   the internal-links block in c-explorer/public/calculator/index.html (the calculator itself is hand-written)
// Run from the repo root after editing card data:  node scripts/build-cardcove-pages.mjs
// Absolute URLs are written as {{SITE}}; the Worker (c-explorer/src/worker.js) fills in the origin.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const ROOT = "c-explorer/public";
const ctx = { window: {} };
vm.runInNewContext(readFileSync(`${ROOT}/cards.js`, "utf8"), ctx);
const CC = ctx.window.CC;
const { CARDS, CATEGORIES, PERKS, CREDIT_TIERS, REWARD_TYPES, DEFAULT_SPEND, PROFILES, usd, fullName } = CC;
const CATS = Object.keys(CATEGORIES);
const ISO_DATE = new Date(CC.AS_OF + " 12:00 UTC").toISOString().slice(0, 10);
// The most recent check of any card's offer: the date the site's data was last updated.
const LATEST = CARDS.map(CC.checkedOn).map((d) => new Date(d + " 12:00 UTC")).sort((a, b) => b - a)[0];
const UPDATED_ISO = LATEST.toISOString().slice(0, 10);
const UPDATED = LATEST.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const YEAR = LATEST.getUTCFullYear();
const MONTH_YEAR = LATEST.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const TOTAL = CC.monthlyTotal(DEFAULT_SPEND);
const PERSONAL = CARDS.filter((c) => !c.business);
const BUSINESS = CARDS.filter((c) => c.business);
const peersOf = (c) => (c.business ? BUSINESS : PERSONAL);
// Google shows roughly the first 60 characters of a title: use the longest variant that fits.
const fit = (...variants) => variants.find((t) => t.length <= 62) || variants[variants.length - 1];
const fit155 = (...variants) => variants.find((t) => t.length <= 155) || variants[variants.length - 1].slice(0, 152) + "…";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Card art: "sm" (lists) → xs art, "md" → md, "" (page heroes) → large tilted art.
const chip = (c, cls = "sm") => CC.cardArt(c, cls === "sm" ? "xs" : cls === "md" ? "md" : "lg", cls === "" ? "tilt" : "");
const appLink = (spend, extra = {}) => {
  const p = new URLSearchParams({ s: CATS.map((k) => Math.round(spend[k] || 0)).join("."), ...extra });
  return "/calculator/#" + p.toString();
};
const list = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "");
const lc = (k) => CATEGORIES[k].label.toLowerCase();
const cents = (c, cat) => CC.rate(c, cat) * c.pointValue;
const round10 = (n) => Math.round(n / 10) * 10;
const round50 = (n) => Math.round(n / 50) * 50;

// ---------- value math (the app's defaults: typical spend, our point values, realistic credits) ----------
function value(c, spend = DEFAULT_SPEND) {
  return {
    bonus: CC.bonusValue(c, spend), reachable: CC.bonusCounts(c, spend), rewards: CC.yearlyRewards(c, spend), credits: CC.creditsValue(c, spend),
    year1: CC.firstYearValue(c, spend), ongoing: CC.ongoingValue(c, spend),
  };
}
const bestNoFee = (spend, except, business = false) => {
  const b = CC.bestNoFeeFor(spend, { business, except });
  return b && { c: b.c, v: value(b.c, spend) };
};

// ---------- charts (inline SVG, drawn at build time) ----------
function niceStep(range, target = 5) {
  const raw = range / target, mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => range / s <= target + 1) || 10 * mag;
}
const money = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
const kmoney = (n) => (Math.abs(n) >= 1000 ? (n < 0 ? "−$" : "$") + (Math.abs(n) / 1000).toFixed(Math.abs(n) % 1000 ? 1 : 0).replace(/\.0$/, "") + "K" : money(n));
/*
 * Line chart of yearly value (y) against monthly spending (x).
 * series: [{ label, cls, fn(monthly) → $/yr }]; marks: [{ x, label }] vertical guides.
 */
function curveChart({ series, maxX, marks = [], title, mix = DEFAULT_SPEND }) {
  const W = 720, H = 320, L = 62, R = 20, T = 18, B = 40;
  const N = 80;
  const pts = series.map((s) => Array.from({ length: N + 1 }, (_, i) => { const x = (maxX * i) / N; return [x, s.fn(x)]; }));
  const ys = pts.flat().map((p) => p[1]);
  let lo = Math.min(0, ...ys), hi = Math.max(1, ...ys);
  const step = niceStep(hi - lo);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const sx = (x) => L + ((W - L - R) * x) / maxX, sy = (y) => T + ((H - T - B) * (hi - y)) / (hi - lo);
  const xstep = niceStep(maxX, 6);
  let g = "";
  for (let y = lo; y <= hi + 1e-9; y += step) g += `<line class="ch-grid${Math.abs(y) < 1e-9 ? " zero" : ""}" x1="${L}" x2="${W - R}" y1="${sy(y).toFixed(1)}" y2="${sy(y).toFixed(1)}"/><text class="ch-y" x="${L - 8}" y="${(sy(y) + 4).toFixed(1)}">${kmoney(y)}</text>`;
  for (let x = 0; x <= maxX + 1e-9; x += xstep) g += `<text class="ch-x" x="${sx(x).toFixed(1)}" y="${H - B + 20}">${kmoney(x)}</text>`;
  for (const m of marks) {
    if (m.x == null || m.x > maxX) continue;
    g += `<line class="ch-mark ${m.cls || ""}" x1="${sx(m.x).toFixed(1)}" x2="${sx(m.x).toFixed(1)}" y1="${T}" y2="${H - B}"/>`;
    g += `<text class="ch-marklabel ${m.cls || ""}" x="${(sx(m.x) + 6).toFixed(1)}" y="${T + 12 + (m.dy || 0)}">${esc(m.label)}</text>`;
  }
  const lines = series.map((s, i) => `<polyline class="ch-line ${s.cls}" points="${pts[i].map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ")}"/>`).join("");
  const legend = series.map((s) => `<span><i class="sw ${s.cls}"></i>${esc(s.label)}</span>`).join("");
  return `<figure class="chart">
    <figcaption>${esc(title)}</figcaption>
    <div class="legend">${legend}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${g}${lines}
      <text class="ch-axis" x="${W - R}" y="${H - 4}" text-anchor="end">Monthly spending (same mix as typical)</text></svg>
    <p class="small muted">Spending mix: ${CATS.filter((k) => mix[k]).map((k) => `${Math.round((mix[k] / CC.monthlyTotal(mix)) * 100)}% ${lc(k)}`).join(", ")}. Value is per year after the bonus year.</p>
  </figure>`;
}
// Best no-fee card's yearly value at a monthly total (the envelope across all no-fee cards).
const noFeeCurve = (except, business = false, mix = DEFAULT_SPEND) => (m) => {
  const b = CC.bestNoFeeFor(CC.scaleSpend(mix, m), { business, except });
  return b ? b.v : 0;
};
const cardCurve = (c, mix = DEFAULT_SPEND) => (m) => CC.ongoingValue(c, CC.scaleSpend(mix, m));

// ---------- "best for" pages ----------
const LIST = [
  { slug: "groceries", title: "Best credit cards for groceries", short: "Groceries", icon: "groceries",
    intro: "Ranked by what each card is worth every year for a household that spends heavily at the supermarket. Walmart, Target and Costco usually don't count as groceries; the calculator lets you adjust for that.",
    spend: { ...DEFAULT_SPEND, groceries: 900 }, filter: (c) => cents(c, "groceries") >= 3, sort: "ongoing" },
  { slug: "dining", title: "Best credit cards for dining and restaurants", short: "Dining", icon: "dining",
    intro: "Ranked by yearly value for someone who eats out a lot. Restaurant rewards on these cards range from about 3¢ to 6¢ per dollar once points are valued.",
    spend: { ...DEFAULT_SPEND, dining: 700 }, filter: (c) => cents(c, "dining") >= 3, sort: "ongoing" },
  { slug: "travel", title: "Best travel credit cards", short: "Travel", icon: "compass",
    intro: "Points and miles cards ranked by first-year value for a frequent traveler, including the sign-up bonus, travel credits and annual fee.",
    spend: PROFILES.Traveler, filter: (c) => c.rewardType !== "cashback", sort: "year1" },
  { slug: "hotels", title: "Best credit cards for hotel stays", short: "Hotels", icon: "bed",
    intro: "Cards with hotel credits, free nights or hotel points, ranked by first-year value for someone who stays in hotels several times a year.",
    spend: { dining: 400, groceries: 400, hotels: 500, airfare: 300, gas: 100, streaming: 30, other: 1000 }, filter: (c) => CC.matches(c, "hotel_credit") || c.rewardType === "hotel", sort: "year1" },
  { slug: "airlines", title: "Best airline credit cards and perks", short: "Airline perks", icon: "plane",
    intro: "Cards with free checked bags, lounge access or airline credits, ranked by first-year value for a frequent flyer.",
    spend: { dining: 400, groceries: 400, hotels: 300, airfare: 600, gas: 100, streaming: 30, other: 1000 }, filter: (c) => CC.matches(c, "airline_perks") || CC.matches(c, "lounge"), sort: "year1" },
  { slug: "cash-back", title: "Best cash back credit cards", short: "Cash back", icon: "cash",
    intro: "Cash back cards ranked by what they're worth every year on typical spending: flat-rate, grocery and rotating-category cards side by side, in plain dollars.",
    spend: DEFAULT_SPEND, filter: (c) => c.rewardType === "cashback" && CC.rate(c, "other") > 0, sort: "ongoing" },
  { slug: "flat-rate", title: "Best flat-rate cards (same rate on everything)", short: "Flat rate", icon: "card",
    intro: "Cards that earn the same rate on every purchase, so there's nothing to track. Ranked by what they're worth every year on typical spending, after any fee.",
    spend: DEFAULT_SPEND, filter: (c) => Object.keys(c.earn).length === 1 && CC.rate(c, "other") >= 1.5, sort: "ongoing" },
  { slug: "business", title: "Best small-business credit cards", short: "Business cards", business: true, icon: "luggage",
    intro: "Business cards ranked by first-year value for a small business spending about $4,500 a month. Freelancers and sole proprietors can usually apply with their own name and Social Security number. Many big bonuses need several thousand dollars of spending in 3 months, so CardCove only counts a bonus when the spending below reaches it.",
    spend: { dining: 400, groceries: 0, hotels: 300, airfare: 400, gas: 300, streaming: 40, other: 3060 }, filter: () => true, sort: "year1" },
  { slug: "no-annual-fee", title: "Best no-annual-fee credit cards", short: "No annual fee", icon: "tag",
    intro: "Cards that cost nothing to keep, ranked by what they earn each year on typical spending. A no-fee card is also the benchmark CardCove uses to judge whether a fee card is worth it.",
    spend: DEFAULT_SPEND, filter: (c) => c.annualFee === 0 && CC.rate(c, "other") > 0, sort: "ongoing" },
  { slug: "sign-up-bonus", title: "Best credit card sign-up bonuses", short: "Sign-up bonuses", icon: "gift",
    intro: "Welcome offers ranked by their estimated dollar value. Offers change often and many vary by applicant, so always confirm the current offer with the issuer.",
    spend: DEFAULT_SPEND, filter: (c) => CC.bonusValue(c) > 0, sort: "bonus" },
  { slug: "0-percent-apr", title: "Best 0% intro APR credit cards", short: "0% intro APR", icon: "percent",
    intro: "Cards with the longest 0% interest periods on new purchases, for paying off a big purchase over time. Ties are broken by rewards value.",
    spend: DEFAULT_SPEND, filter: (c) => c.introApr >= 12, sort: "apr" },
  { slug: "no-foreign-fee", title: "Best cards with no foreign transaction fee", short: "No foreign fees", icon: "globe",
    intro: "Cards you can use abroad without the usual 3% surcharge, ranked by what they're worth every year on typical spending at home.",
    spend: DEFAULT_SPEND, filter: (c) => !c.ftf && CC.rate(c, "other") > 0, sort: "ongoing" },
  { slug: "building-credit", title: "Best credit cards for building credit", short: "Building credit", icon: "trend",
    intro: "Cards designed for people with limited or damaged credit, including secured cards that need a refundable deposit.",
    spend: DEFAULT_SPEND, filter: (c) => c.creditTier === "fair", sort: "ongoing" },
];
const listRows = (l) => {
  const sorters = {
    ongoing: (a, b) => b.v.ongoing - a.v.ongoing, year1: (a, b) => b.v.year1 - a.v.year1,
    bonus: (a, b) => b.v.bonus - a.v.bonus, apr: (a, b) => b.c.introApr - a.c.introApr || b.v.ongoing - a.v.ongoing,
  };
  return CARDS.filter((c) => !!c.business === !!l.business && l.filter(c)).map((c) => ({ c, v: value(c, l.spend) })).sort(sorters[l.sort]);
};

// ---------- head-to-head comparisons (popular matchups) ----------
const PAIRS = [
  ["chase-sapphire-preferred", "capital-one-venture"], ["chase-sapphire-preferred", "amex-gold"], ["chase-sapphire-preferred", "citi-strata-premier"],
  ["chase-sapphire-preferred", "chase-sapphire-reserve"], ["chase-sapphire-reserve", "amex-platinum"], ["chase-sapphire-reserve", "capital-one-venture-x"],
  ["amex-platinum", "capital-one-venture-x"], ["amex-gold", "amex-platinum"], ["capital-one-venture", "capital-one-venture-x"],
  ["amex-gold", "capital-one-savor"], ["bilt-obsidian", "chase-sapphire-preferred"],
  ["citi-double-cash", "wells-fargo-active-cash"], ["citi-double-cash", "fidelity-rewards"], ["robinhood-gold-card", "citi-double-cash"],
  ["apple-card", "citi-double-cash"], ["wells-fargo-active-cash", "chase-freedom-unlimited"], ["chase-freedom-unlimited", "chase-freedom-flex"],
  ["chase-freedom-flex", "discover-it-cash-back"], ["amex-blue-cash-preferred", "amex-blue-cash-everyday"], ["amex-blue-cash-preferred", "capital-one-savor"],
  ["capital-one-savor", "us-bank-altitude-go"], ["citi-strata", "amex-blue-cash-everyday"], ["wells-fargo-autograph", "capital-one-savor"],
  ["capital-one-quicksilver", "bofa-unlimited-cash"], ["hilton-surpass", "hilton-aspire"], ["marriott-boundless", "world-of-hyatt"],
  ["delta-gold", "united-explorer"], ["chase-ink-preferred", "amex-blue-business-plus"], ["chase-ink-unlimited", "chase-ink-cash"],
].filter(([a, b]) => CC.byId(a) && CC.byId(b));
const pairSlug = ([a, b]) => `${a}-vs-${b}`;
const pairsFor = (c) => PAIRS.filter((p) => p.includes(c.id));

// ---------- page shell ----------
const THEME_BTN = `<button class="theme-btn" type="button" aria-label="Switch theme"><span class="tc" aria-hidden="true"><span class="tc-sky"><svg class="tc-sun" viewBox="0 0 24 24" focusable="false"><circle class="tc-disc" cx="12" cy="12.8" r="3.9"/><path class="tc-rays" d="M12 4.3v1.9M6.4 7.1l1.3 1.3M17.6 7.1l-1.3 1.3"/></svg><svg class="tc-moon" viewBox="0 0 24 24" focusable="false"><path class="tc-crescent" d="M11.51 5.03A4.6 4.6 0 1 0 16.43 10.84A3.9 3.9 0 0 1 11.51 5.03Z"/><path class="tc-star" d="M18.7 2.5l.6 1.3 1.3.6-1.3.6-.6 1.3-.6-1.3-1.3-.6 1.3-.6z"/></svg></span><svg class="tc-sea" viewBox="0 0 24 24" focusable="false"><path d="M2.5 18.4c1.6 0 1.6-1.1 3.2-1.1s1.6 1.1 3.2 1.1 1.6-1.1 3.2-1.1 1.6 1.1 3.2 1.1 1.6-1.1 3.2-1.1 1.6 1.1 3.2 1.1"/></svg></span></button>`;
const NAV = [["/calculator/", "Calculator"], ["/wallet/", "Wallet builder"], ["/compare/", "Compare"], ["/best/", "Best cards"], ["/offers/", "Offer watch"], ["/stories/", "Stories"]];
function page({ path, title, description, image = "/og/default.png", imageAlt = "CardCove ranks credit cards by what they're worth for your spending", jsonld, body, section = "", wide = false, scripts = [], ogType = "article", modified = UPDATED_ISO, head = "", mainClass = "" }) {
  // Every page is also described as a WebPage that belongs to the CardCove site, with its update date.
  jsonld["@graph"].push({
    "@type": "WebPage", "@id": `{{SITE}}${path}`, url: `{{SITE}}${path}`, name: title, description,
    inLanguage: "en-US", dateModified: modified, isPartOf: { "@id": "{{SITE}}/#website" },
    publisher: { "@id": "{{SITE}}/#org" }, primaryImageOfPage: `{{SITE}}${image}`,
  });
  const nav = NAV.map(([href, label]) => `<a href="${href}"${href === section ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />${head}
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="{{SITE}}${path}" />
  <meta name="theme-color" content="#081014" />
  <script>try{var t=localStorage.getItem("cc-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
  <meta property="og:type" content="${ogType}" />
  <meta property="og:site_name" content="CardCove" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="{{SITE}}${path}" />
  <meta property="og:image" content="{{SITE}}${image}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(imageAlt)}" />
  <meta property="og:locale" content="en_US" />
  <meta property="article:modified_time" content="${modified}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="{{SITE}}${image}" />
  <meta name="twitter:image:alt" content="${esc(imageAlt)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="preload" href="/fonts/schibsted-grotesk.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/fonts/newsreader.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/base.css" />
  <link rel="stylesheet" href="/page.css" />
  <script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>
</head>
<body>
  <header class="top">
    <a class="brand" href="/">${CC.icon("brandmark", "glyph")} <b>Card<i>Cove</i></b></a>
    <nav class="sitenav" aria-label="CardCove">${nav}</nav>
    <span class="top-sp"></span>
    ${THEME_BTN}
    <a class="cta-top" href="/calculator/">${CC.icon("sliders")} <span class="label-long">Try it with your spending</span><span class="label-short">Try it</span></a>
  </header>
  <nav class="mnav" aria-label="CardCove sections">${nav}</nav>
  <main class="wrap${wide ? " wide" : ""}${mainClass ? " " + mainClass : ""}">
${body}
  </main>
  <footer class="wrap${wide ? " wide" : ""} foot">
    <nav aria-label="Best cards by category"><h2>Best cards for…</h2>${LIST.map((l) => `<a href="/best/${l.slug}/">${esc(l.short)}</a>`).join("")}</nav>
    <p>Offers checked ${esc(CC.AS_OF)}${UPDATED !== CC.AS_OF ? ` (newest cards ${esc(UPDATED)})` : ""}. Terms change often and many vary by applicant, so confirm with the issuer before applying. Values are estimates using our point valuations and a realistic share of each card's credits. CardCove never checks your credit. Not financial advice.</p>
    <p class="links"><a href="/">Home</a> · <a href="/calculator/">Calculator</a> · <a href="/wallet/">Wallet builder</a> · <a href="/compare/">Compare cards</a> · <a href="/offers/">Offer watch</a> · <a href="/stories/">Stories</a> · <a href="/about/">About &amp; how we rank</a> · <a href="/privacy/">Privacy</a></p>
  </footer>
${[...scripts, "/theme.js"].map((s) => `  <script src="${s}"></script>`).join("\n")}
</body>
</html>
`;
}
const crumbs = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `{{SITE}}${path}` })),
});
const cardSchema = (c, v) => ({
  "@type": "CreditCard",
  name: fullName(c),
  url: `{{SITE}}/cards/${c.id}/`,
  provider: { "@type": "BankOrCreditUnion", name: c.issuer },
  feesAndCommissionsSpecification: `Annual fee ${usd(c.annualFee)}${c.firstYearFee === 0 && c.annualFee ? " ($0 the first year)" : ""}; foreign transaction fee ${c.ftf ? c.ftfRate || "3%" : "none"}.`,
  description: `${c.bestFor[0]}. Estimated ${usd(v.year1)} net value in year one on typical spending.`,
  image: `{{SITE}}/og/${c.id}.png`,
});

// ---------- card pages ----------
// Facts CardCove works out for a card that a terms sheet doesn't say.
function cardFacts(c) {
  const facts = [];
  const peers = peersOf(c);
  const kind = c.business ? "business cards" : "personal cards";
  const ranks = Object.entries(PROFILES).map(([p, s]) => ({ p, ...CC.rankFor(c, s, "ongoing", peers) }));
  const bestRank = ranks.slice().sort((a, b) => a.rank - b.rank)[0];
  const typical = ranks.find((r) => r.p === "Typical");
  facts.push(`<b>Ranks #${typical.rank} of ${typical.of}</b> ${kind} for typical spending, year after year${bestRank.rank < typical.rank ? `, and <b>#${bestRank.rank}</b> for a ${bestRank.p.toLowerCase()} household` : ""}.`);
  if (c.annualFee) {
    const be = CC.breakEven(c, DEFAULT_SPEND, { pool: peers });
    if (be === 0) facts.push(`<b>Beats every no-fee card at any spending level.</b> Its credits (counted at ≈${usd(CC.creditsValue(c))}/yr) more than cover the ${usd(c.annualFee)} fee, if you'd really use them.`);
    else if (be == null) facts.push(`<b>Never beats the best no-fee card</b> on a typical spending mix (we checked up to $25,000 a month). It only makes sense if you spend far more in its bonus categories or value its perks.`);
    else facts.push(`<b>Pays for itself once you spend about ${usd(round50(be))} a month</b> in a typical mix. Below that, the best no-fee card earns more each year. The typical household here spends ${usd(TOTAL)}.`);
  }
  const face = CC.creditsFace(c), counted = CC.creditsValue(c);
  if (face && face - counted >= 50) facts.push(`<b>Lists ${usd(face)} a year in credits; we count ${usd(counted)}</b> (${Math.round((counted / face) * 100)}%), because most come with conditions: specific merchants, monthly slices or bookings through the issuer.`);
  const partner = CC.bestCombos({ pool: peers.filter((x) => x.id !== c.id), size: 1, keep: [c], limit: 1 })[0];
  if (partner?.cards[0]) {
    const p = partner.cards[0];
    const gain = partner.score - CC.ongoingValue(c);
    const wr = CC.walletRewards(partner.group);
    const pCats = CATS.filter((k) => wr.cats[k][0]?.card === p && DEFAULT_SPEND[k]).map(lc);
    const hub = CC.poolHub(c, partner.group) || CC.poolHub(p, partner.group);
    facts.push(`<b>Best partner: <a href="/cards/${p.id}/">${esc(fullName(p))}</a>.</b> Together they're worth ≈${usd(partner.score)}/yr, ${usd(gain)} more than this card alone${pCats.length ? `; use it for ${list(pCats)}` : ""}${hub ? ` (its points pool into the ${esc(hub.name)})` : ""}.`);
  }
  const pool = CC.poolOf(c);
  if (pool && !CC.isHub(c)) {
    const hubs = CC.POOLS[pool].hubs.map(CC.byId).filter(Boolean);
    const best = hubs.sort((a, b) => b.pointValue - a.pointValue)[0];
    facts.push(`<b>Worth more next to a ${esc(best.name)}:</b> ${esc(CC.POOLS[pool].how)} That turns its ${CC.rateLabel(c, "other")} on everything else into about ${(CC.rate(c, "other") * best.pointValue).toFixed(2)}¢ per dollar.`);
  }
  if (pool && CC.isHub(c)) {
    const feeders = CC.POOLS[pool].feeders.map(CC.byId).filter((x) => x && !!x.business === !!c.business);
    if (feeders.length) facts.push(`<b>Makes other cards' points worth more:</b> ${esc(CC.POOLS[pool].how)} With this card, ${list(feeders.map((f) => `<a href="/cards/${f.id}/">${esc(f.name)}</a>`))} rewards are worth ${c.pointValue}¢ a point instead of ${feeders[0].pointValue}¢.`);
  }
  if (c.bonus.spend) {
    const need = CC.bonusMonthly(c);
    facts.push(need > TOTAL
      ? `<b>The bonus needs ≈${usd(need)}/mo of spending</b> for ${c.bonus.months} months, more than a typical household's ${usd(TOTAL)}, so time it with a big purchase.`
      : `<b>The bonus needs ≈${usd(need)}/mo</b> for ${c.bonus.months} months, which typical spending reaches.`);
  }
  return facts;
}
function cardPage(c) {
  const v = value(c);
  const peers = peersOf(c);
  const nf = bestNoFee(DEFAULT_SPEND, c.id, !!c.business);
  const name = fullName(c);
  const feeLine = c.annualFee ? `${usd(c.annualFee)} annual fee${c.firstYearFee === 0 ? " ($0 the first year)" : ""}` : "no annual fee";
  let verdict;
  if (!c.annualFee) verdict = `<p class="verdict good"><b>No annual fee.</b> Nothing to lose by keeping it open, which also helps your credit history.</p>`;
  else if (v.ongoing > nf.v.ongoing)
    verdict = `<p class="verdict good"><b>Worth keeping after year one</b> for typical spending: it nets about ${usd(v.ongoing - nf.v.ongoing)} a year more than the ${esc(fullName(nf.c))}, the best no-fee card for the same spending.</p>`;
  else
    verdict = `<p class="verdict warn"><b>Probably not worth the fee after year one</b> for typical spending: the no-fee ${esc(fullName(nf.c))} would net about ${usd(nf.v.ongoing - v.ongoing)} a year more. It can still make sense if you spend more in its bonus categories or use more of its credits.</p>`;
  const be = c.annualFee ? CC.breakEven(c, DEFAULT_SPEND, { pool: peers }) : null;
  const maxX = Math.min(15000, Math.max(6000, be ? Math.ceil((be * 1.6) / 1000) * 1000 : 0));
  const chart = curveChart({
    title: c.annualFee ? `${c.name} vs. the best no-fee card, by how much you spend` : `${c.name} vs. the best other no-fee card, by how much you spend`,
    maxX,
    series: [
      { label: c.name, cls: "a", fn: cardCurve(c) },
      { label: c.business ? "Best no-fee business card" : "Best no-fee card", cls: "b", fn: noFeeCurve(c.id, !!c.business) },
    ],
    marks: [{ x: TOTAL, label: "typical", cls: "typ" }, ...(be ? [{ x: be, label: `pays off ≈${usd(round50(be))}/mo`, cls: "be", dy: 16 }] : [])],
  });
  const rankRows = Object.entries(PROFILES).map(([p, s]) => {
    const r = CC.rankFor(c, s, "ongoing", peers), r1 = CC.rankFor(c, s, "year1", peers), vv = value(c, s);
    return `<tr><td><a href="${appLink(s, { card: c.id })}">${esc(p)}</a></td><td>${usd(CC.monthlyTotal(s))}</td><td>${usd(vv.year1)}</td><td>#${r1.rank}</td><td>${usd(vv.ongoing)}</td><td>#${r.rank}</td></tr>`;
  }).join("");
  const similar = CARDS.filter((x) => x.id !== c.id && x.rewardType === c.rewardType && !!x.business === !!c.business)
    .sort((a, b) => Math.abs(a.annualFee - c.annualFee) - Math.abs(b.annualFee - c.annualFee)).slice(0, 4);
  const vs = pairsFor(c);
  const title = fit(`${name}: is it worth it? Real value calculator`, `${name}: is it worth it? Real value`, `${name}: is it worth it?`);
  const shortFee = c.annualFee ? `${usd(c.annualFee)} fee${c.firstYearFee === 0 ? " ($0 year 1)" : ""}` : "No annual fee";
  const description = `${name}: ${shortFee}, ${CC.bonusValue(c) ? `≈${usd(CC.bonusValue(c))} sign-up bonus` : "no sign-up bonus"}, ≈${usd(v.year1)} net value in year one. See what it's worth for your spending.`;
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <a href="/best/">Cards</a> › <span>${esc(name)}</span></nav>
    <article>
      <div class="chero contours">
        <div class="chero-copy">
          <p class="eyebrow">${c.business ? "Business card · " : ""}${esc(c.issuer)} · ${REWARD_TYPES[c.rewardType]} · ${esc(c.network)}</p>
          <h1 class="display">${esc(name)}: what it's <em>really</em> worth</h1>
          <p class="lead">The ${esc(name)} has a ${feeLine}. For a typical household spending ${usd(TOTAL)} a month, it's worth about <b>${usd(v.year1)}</b> in year one and <b>${usd(v.ongoing)}</b> each year after.</p>
        </div>
        <div class="chero-art">${CC.cardArt(c, "lg", "tilt")}</div>
      </div>
      <div class="stats">
        <div><span>Annual fee</span><b>${usd(c.annualFee)}</b>${c.firstYearFee === 0 && c.annualFee ? "<small>$0 the first year</small>" : ""}</div>
        <div><span>Sign-up bonus</span><b>${CC.bonusValue(c) ? usd(CC.bonusValue(c)) : "None"}</b>${c.bonus.amount ? `<small>${esc(CC.bonusLabel(c))} ${CC.bonusTerms(c, true)}</small>` : ""}</div>
        <div><span>Net value · year 1</span><b class="lime">${usd(v.year1)}</b></div>
        <div><span>Net value · each year after</span><b>${usd(v.ongoing)}</b></div>
      </div>
      ${CC.offerNotes(c).map((n) => `<p class="note">${esc(n)}</p>`).join("")}
      ${v.bonus && !v.reachable ? `<p class="note">The bonus needs about ${usd(CC.bonusMonthly(c))} a month of spending, more than the typical ${usd(TOTAL)}, so it isn't counted in the year-one value above.</p>` : ""}
      <a class="cta" href="${appLink(DEFAULT_SPEND, { card: c.id })}">${CC.icon("sliders")} Calculate it with your own spending</a>

      <section class="stands" aria-labelledby="stands-h">
        <h2 id="stands-h">What stands out</h2>
        <ul>${cardFacts(c).map((f) => `<li>${f}</li>`).join("")}</ul>
      </section>

      <h2>Is the annual fee worth it?</h2>
      ${verdict}
      ${chart}

      <h2>How you earn</h2>
      <table class="t">
        <thead><tr><th>Category</th><th>Rate</th><th>Value per $1</th><th>Per year*</th></tr></thead>
        <tbody>${CATS.map((k) => `<tr><td>${CC.icon(CATEGORIES[k].icon)} ${CATEGORIES[k].label}</td><td>${CC.rateLabel(c, k)}</td><td>${(cents(c, k)).toFixed(1)}¢</td><td>${usd(CC.yearlyRewards(c, { [k]: DEFAULT_SPEND[k] }))}</td></tr>`).join("")}</tbody>
      </table>
      <p class="small">*At typical monthly spending: ${CATS.map((k) => `${lc(k)} ${usd(DEFAULT_SPEND[k])}`).join(", ")}. ${c.earnNote ? esc(c.earnNote) : ""}</p>

      <h2>How it ranks for different spenders</h2>
      <div class="tscroll"><table class="t ranks">
        <thead><tr><th>Household</th><th>Spends/mo</th><th>Year 1</th><th>Rank</th><th>Each year after</th><th>Rank</th></tr></thead>
        <tbody>${rankRows}</tbody>
      </table></div>
      <p class="small">Ranked among ${peers.length} ${c.business ? "business" : "personal"} cards on CardCove. Tap a household to open the calculator with that spending.</p>

      ${c.credits.length || c.perks.length ? `<h2>Credits and perks</h2>
      <ul class="list">
        ${c.credits.map((x) => `<li><b>${usd(x.amount)} ${esc(CC.midSentence(x.label))}</b>: ${esc(x.ease)}. <span class="muted">We count about ${usd(x.value)} a year, since most people don't use every dollar.</span></li>`).join("")}
        ${c.perks.map((p) => `<li>${esc(PERKS[p])}</li>`).join("")}
        <li>Foreign transaction fee: ${c.ftf ? c.ftfRate || "3%" : "none"}</li>
      </ul>` : ""}

      <h2>Who it's for</h2>
      <ul class="list pros">${c.bestFor.map((x) => `<li>${CC.icon("check")} ${esc(x)}</li>`).join("")}${c.notFor.map((x) => `<li class="con">${CC.icon("x")} Not ideal: ${esc(x)}</li>`).join("")}</ul>

      <h2>Can I get it?</h2>
      <ul class="list">
        <li><b>Recommended credit:</b> ${CREDIT_TIERS[c.creditTier]}${c.secured ? ` · ${esc(c.secured)}` : ""}</li>
        ${c.business ? `<li><b>Business card:</b> you apply as a business owner. Freelancers and sole proprietors can usually apply with their own name and Social Security number.</li>` : ""}
        <li><b>${esc(c.issuer)} rules:</b> ${esc(CC.issuerRule(c))}</li>
        <li><b>${esc(c.network)}:</b> ${esc(CC.networkNote(c))}</li>
      </ul>
      <p><a class="out" href="${CC.issuerUrl(c)}" rel="nofollow noopener" target="_blank">Check the current offer at ${esc(c.issuer)} ${CC.icon("external")}</a></p>

      ${vs.length ? `<h2>Compare it with</h2><div class="vslinks">${vs.map((p) => { const o = CC.byId(p[0] === c.id ? p[1] : p[0]); return `<a href="/compare/${pairSlug(p)}/">${chip(c)}${chip(o)}<span>${esc(c.name)} <i>vs</i> ${esc(o.name)}</span></a>`; }).join("")}</div>` : ""}
      ${similar.length ? `<h2>Similar cards</h2><div class="similar">${similar.map((x) => `<a href="/cards/${x.id}/">${chip(x)}<span><b>${esc(fullName(x))}</b><small>${usd(value(x).year1)} year 1 · ${usd(x.annualFee)} fee</small></span></a>`).join("")}</div>` : ""}
      <section class="faq cardfaq" aria-labelledby="cq-h">
        <h2 id="cq-h">Common questions</h2>
        ${cardQA(c, v, nf, be).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
      </section>
      <p class="small">Offer checked ${esc(CC.checkedOn(c))}. More cards from this issuer: ${ISSUER_PAGES.find((x) => x.issuer === c.issuer) ? `<a href="/issuers/${ISSUER_PAGES.find((x) => x.issuer === c.issuer).slug}/">${esc(c.issuer)} credit cards</a>` : `<a href="/best/">all rankings</a>`}.</p>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [cardSchema(c, v), crumbs([["CardCove", "/"], ["Cards", "/best/"], [name, `/cards/${c.id}/`]]),
    { "@type": "FAQPage", mainEntity: cardQA(c, v, nf, be).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] };
  const checked = new Date(CC.checkedOn(c) + " 12:00 UTC").toISOString().slice(0, 10);
  return page({ path: `/cards/${c.id}/`, title, description, image: `/og/${c.id}.png`, imageAlt: `${name}: ${usd(v.year1)} estimated net value in year one`, jsonld, body, section: "/best/", modified: checked });
}

// Questions people search about a card, answered from its data (shown on the card page).
function cardQA(c, v, nf, be) {
  const name = fullName(c);
  const qa = [];
  if (!c.annualFee) qa.push([`Is the ${name} worth it?`, `It has no annual fee, so it costs nothing to keep. For a typical household spending ${usd(TOTAL)} a month it's worth about ${usd(v.year1)} in year one and ${usd(v.ongoing)} a year after that.`]);
  else {
    const verdict = nf && v.ongoing > nf.v.ongoing
      ? `For a typical household spending ${usd(TOTAL)} a month, yes: it's worth about ${usd(v.year1)} in year one and ${usd(v.ongoing)} a year after, about ${usd(v.ongoing - nf.v.ongoing)} a year more than the best no-fee card (the ${fullName(nf.c)}).`
      : `For a typical household spending ${usd(TOTAL)} a month, it's worth about ${usd(v.year1)} in year one thanks to the bonus, but after that the no-fee ${nf ? fullName(nf.c) : "alternative"} earns more each year.`;
    const beLine = be === 0 ? " Its credits cover the fee at any spending level, if you'd really use them." : be ? ` It starts beating the best no-fee card at about ${usd(round50(be))} a month of spending in a typical mix.` : " On a typical spending mix it doesn't overtake the best no-fee card at any spending level we checked.";
    qa.push([`Is the ${name} worth the ${usd(c.annualFee)} annual fee?`, verdict + beLine]);
  }
  qa.push([`What credit score do you need for the ${name}?`, `${c.issuer} recommends ${CREDIT_TIERS[c.creditTier].toLowerCase()} credit for this card${c.creditTier === "excellent" ? " (usually a FICO score around 740 or higher)" : c.creditTier === "good" ? " (usually a FICO score around 670 or higher)" : " (it's designed for people with limited or damaged credit)"}${c.secured ? `. ${c.secured}` : ""}. ${CC.issuerRule(c)}`]);
  if (c.bonus.amount) qa.push([`What is the ${name} sign-up bonus?`, `${CC.bonusSentence(c)}.${c.offerNote ? " " + c.offerNote : ""} Offers change, so check ${c.issuer}'s site before you apply.`]);
  qa.push([`Does the ${name} charge foreign transaction fees?`, c.ftf ? `Yes: ${c.ftfRate || "3%"} of each purchase made abroad or with a foreign merchant, so it's not the card to use when traveling.` : `No. It has no foreign transaction fee, so it works well abroad. ${CC.networkNote(c)}`]);
  return qa;
}

// ---------- issuer hub pages ----------
const ISSUER_PAGES = [...new Set(CARDS.map((c) => c.issuer))]
  .map((issuer) => ({ issuer, slug: issuer.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, ""), cards: CARDS.filter((c) => c.issuer === issuer) }))
  .filter((x) => x.cards.length >= 4)
  .sort((a, b) => b.cards.length - a.cards.length);
function issuerPage(ip) {
  const personal = ip.cards.filter((c) => !c.business), business = ip.cards.filter((c) => c.business);
  const rows = (list) => list.map((c) => ({ c, v: value(c) })).sort((a, b) => b.v.year1 - a.v.year1);
  const pr = rows(personal), br = rows(business);
  const pool = Object.values(CC.POOLS).find((p) => ip.cards.some((c) => p.hubs.includes(c.id)));
  const size = Math.min(3, personal.length);
  const [combo] = CC.bestCombos({ pool: personal, size, limit: 1 });
  const wr = combo && CC.walletRewards(combo.group);
  const single = pr.slice().sort((a, b) => b.v.ongoing - a.v.ongoing)[0];
  const list = (r) => `<ol class="rank">${r.map(({ c, v }, i) => `<li><span class="n">${i + 1}</span>${chip(c)}<div class="who"><a href="/cards/${c.id}/"><b>${esc(fullName(c))}</b></a><small>${esc(c.bestFor[0])}</small></div><dl><div><dt>Fee</dt><dd>${usd(c.annualFee)}</dd></div><div><dt>Year 1</dt><dd class="lime">${usd(v.year1)}</dd></div><div><dt>Yr 2+</dt><dd>${usd(v.ongoing)}</dd></div></dl></li>`).join("")}</ol>`;
  const name = `${ip.issuer} credit cards`;
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <a href="/best/">Best cards</a> › <span>${esc(ip.issuer)}</span></nav>
    <article>
      <p class="eyebrow">${ip.cards.length} ${esc(ip.issuer)} cards, checked ${esc(CC.AS_OF)}</p>
      <h1 class="display">The best ${esc(name)}, ranked by what they're worth</h1>
      <p class="lead">Every ${esc(ip.issuer)} card on CardCove, priced in dollars for a typical household spending ${usd(TOTAL)} a month. The best one in year one is the ${esc(fullName(pr[0].c))} (${usd(pr[0].v.year1)}); the best to keep year after year is the ${esc(fullName(single.c))} (${usd(single.v.ongoing)} a year).</p>
      <a class="cta" href="${appLink(DEFAULT_SPEND)}">${CC.icon("sliders")} Rank them with your own spending</a>
      <h2>Personal cards</h2>
      ${list(pr)}
      ${br.length ? `<h2>Business cards</h2>${list(br)}` : ""}
      ${combo && combo.cards.length > 1 ? `<h2>The best ${esc(ip.issuer)} combination</h2>
      <p>Held together, the ${list2(combo.cards.map((c) => esc(c.name)))} are worth about <b>${usd(combo.score)} a year</b> on typical spending, versus ${usd(single.v.ongoing)} for the best single ${esc(ip.issuer)} card.${pool ? ` ${esc(pool.how)}` : ""}</p>
      <table class="t cheat"><thead><tr><th>When you spend on</th><th>Use</th><th>Rate</th><th>Per $1</th></tr></thead><tbody>
        ${CATS.filter((k) => DEFAULT_SPEND[k] && wr.cats[k][0]).map((k) => { const u = wr.cats[k][0]; return `<tr><td>${CC.icon(CATEGORIES[k].icon)} ${CATEGORIES[k].label}</td><td><span class="use">${chip(u.card)}<b>${esc(u.card.name)}</b></span></td><td>${CC.rateLabel(u.card, k)}</td><td>${u.cents.toFixed(1)}¢</td></tr>`; }).join("")}
      </tbody></table>
      <p class="small"><a href="/wallet/">Build a wallet from every issuer</a> to see whether mixing issuers beats this.</p>` : ""}
      <h2>Applying for ${esc(ip.issuer)} cards</h2>
      <p>${esc(CC.issuerRule(ip.cards[0]))}</p>
      <p class="small">Rules like these are widely reported by applicants, not official policy. Values use our point estimates and a realistic share of each card's credits.</p>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [
    { "@type": "ItemList", name: `Best ${name}`, itemListOrder: "https://schema.org/ItemListOrderDescending", itemListElement: [...pr, ...br].map(({ c, v }, i) => ({ "@type": "ListItem", position: i + 1, item: cardSchema(c, v) })) },
    crumbs([["CardCove", "/"], ["Best cards", "/best/"], [ip.issuer, `/issuers/${ip.slug}/`]]),
  ] };
  return page({ path: `/issuers/${ip.slug}/`, title: fit(`Best ${name} (${MONTH_YEAR})`, `Best ${name} (${YEAR})`), description: fit155(`All ${ip.cards.length} ${name} ranked by real dollar value for typical spending, the best ${ip.issuer} combination, and ${ip.issuer}'s application rules.`), jsonld, body, section: "/best/" });
}
const list2 = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "");

// ---------- best-for pages ----------
function listPage(l) {
  const rows = listRows(l);
  const total = CC.monthlyTotal(l.spend);
  const top = rows[0];
  const title = fit(`${l.title} (${MONTH_YEAR})`, `${l.title} (${YEAR})`, l.title);
  const description = `${l.title}, ranked by real dollar value. #1: ${fullName(top.c)}. Rerun the ranking with your own spending.`;
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <a href="/best/">Best cards</a> › <span>${esc(l.short)}</span></nav>
    <article>
      <h1 class="display">${esc(l.title)}</h1>
      <p class="lead">${esc(l.intro)}</p>
      <p class="small">Based on ${usd(total)}/month spending: ${CATS.filter((k) => l.spend[k]).map((k) => `${lc(k)} ${usd(l.spend[k])}`).join(", ")}.</p>
      <a class="cta" href="${appLink(l.spend)}">${CC.icon("sliders")} Rerun this ranking with your spending</a>
      <ol class="rank">
        ${rows.map(({ c, v }, i) => `
        <li>
          <span class="n">${i + 1}</span>
          ${chip(c)}
          <div class="who"><a href="/cards/${c.id}/"><b>${esc(fullName(c))}</b></a><small>${esc(c.bestFor[0])}${v.bonus && !v.reachable ? ` · bonus needs ≈${usd(CC.bonusMonthly(c))}/mo of spending` : ""}</small></div>
          <dl>
            <div><dt>Fee</dt><dd>${usd(c.annualFee)}</dd></div>
            ${l.sort === "apr" ? `<div><dt>0% APR</dt><dd>${c.introApr} mo</dd></div>` : `<div><dt>Bonus</dt><dd>${v.bonus ? usd(v.bonus) : "—"}</dd></div>`}
            <div><dt>Year 1</dt><dd class="lime">${usd(v.year1)}</dd></div>
            <div><dt>Yr 2+</dt><dd>${usd(v.ongoing)}</dd></div>
          </dl>
        </li>`).join("")}
      </ol>
      <h2>How we rank</h2>
      <p>CardCove adds up each card's sign-up bonus, the rewards it earns on the spending above (respecting caps), and a realistic share of its credits, then subtracts the annual fee. Points are valued at our estimates; in the calculator you can switch to cash-out (≈1¢) or transfer-partner (≈2¢) values, add the cards you already have, and see which new card adds the most. The <a href="/wallet/">wallet builder</a> finds the best two or three cards to carry together.</p>
      <p class="small">Updated ${esc(UPDATED)}.</p>
    </article>`;
  const jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "ItemList", name: l.title, itemListOrder: "https://schema.org/ItemListOrderDescending",
        itemListElement: rows.map(({ c, v }, i) => ({ "@type": "ListItem", position: i + 1, item: cardSchema(c, v) })) },
      crumbs([["CardCove", "/"], ["Best cards", "/best/"], [l.short, `/best/${l.slug}/`]]),
    ],
  };
  return page({ path: `/best/${l.slug}/`, title, description, jsonld, body, section: "/best/" });
}
function bestIndexPage() {
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>Best cards</span></nav>
    <article>
      <h1 class="display">Best credit cards of ${YEAR}, <em>by what you need</em></h1>
      <p class="lead">Every ranking below is worked out from each card's real terms and a stated spending pattern. No issuer pays to be listed. Open any one in the calculator to rerun it with your own spending.</p>
      <div class="bestgrid">
        ${LIST.map((l) => { const [first, second] = listRows(l); return `<a href="/best/${l.slug}/" class="bestcell">
          <span class="bc-ic">${CC.icon(l.icon)}</span>
          <span class="bc-t"><b>${esc(l.short)}</b><small>#1 ${esc(fullName(first.c))}${second ? ` · #2 ${esc(second.c.name)}` : ""}</small></span>
          <span class="bc-v mono">${l.sort === "apr" ? `0% · ${first.c.introApr} mo` : l.sort === "bonus" ? usd(first.v.bonus) : l.sort === "ongoing" ? `${usd(first.v.ongoing)}<small>/yr</small>` : `${usd(first.v.year1)}<small> yr 1</small>`}</span>
        </a>`; }).join("")}
      </div>
      <h2>By issuer</h2>
      <div class="issuerlinks">${ISSUER_PAGES.map((ip) => `<a href="/issuers/${ip.slug}/">${CC.cardArt(ip.cards[0], "xs")}<span><b>${esc(ip.issuer)}</b><small>${ip.cards.length} cards</small></span></a>`).join("")}</div>
      <h2>All ${CARDS.length} cards</h2>
      <div class="allcards">
        ${[...PERSONAL, ...BUSINESS].sort((a, b) => fullName(a).localeCompare(fullName(b))).map((c) => `<a href="/cards/${c.id}/">${chip(c)}<span>${esc(fullName(c))}${c.business ? " <i>business</i>" : ""}</span></a>`).join("")}
      </div>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [crumbs([["CardCove", "/"], ["Best cards", "/best/"]])] };
  return page({ path: "/best/", title: `Best credit cards of ${MONTH_YEAR}, by category`, description: `The best credit cards of ${YEAR} for groceries, dining, travel, cash back, no annual fee and more, ranked by real dollar value. Plus all ${CARDS.length} cards we track.`, jsonld, body, section: "/best/" });
}

// ---------- compare pages ----------
// The most extra monthly spending in a category we'd call a realistic change of habits.
const PLAUSIBLE = { dining: 1500, groceries: 1500, hotels: 1500, airfare: 1500, gas: 500, streaming: 120, other: 5000 };
function flipPoints(win, lose, mix) {
  // Extra monthly spending in one category that would make `lose` pull ahead every year.
  const gap = CC.ongoingValue(win, mix) - CC.ongoingValue(lose, mix);
  const out = [];
  for (const k of CATS) {
    const perDollar = ((cents(lose, k) - cents(win, k)) * 12) / 100;
    if (perDollar <= 0) continue;
    const extra = gap / perDollar;
    // Re-check with caps applied.
    const s = { ...mix, [k]: (mix[k] || 0) + extra * 1.02 };
    if (CC.ongoingValue(lose, s) < CC.ongoingValue(win, s)) continue;
    if (extra <= PLAUSIBLE[k]) out.push({ k, extra });
  }
  return out.sort((a, b) => a.extra - b.extra);
}
function comparePage(pair) {
  const [A, B] = pair.map(CC.byId);
  const nA = fullName(A), nB = fullName(B);
  const vA = value(A), vB = value(B);
  const onWin = vA.ongoing >= vB.ongoing ? A : B, onLose = onWin === A ? B : A;
  const y1Win = vA.year1 >= vB.year1 ? A : B;
  const gapOn = Math.abs(vA.ongoing - vB.ongoing), gapY1 = Math.abs(vA.year1 - vB.year1);
  const both = [A, B];
  const together = CC.walletOngoing(both);
  const wr = CC.walletRewards(both);
  const useFor = (c) => CATS.filter((k) => wr.cats[k][0]?.card === c && DEFAULT_SPEND[k]).map(lc);
  const hub = CC.poolHub(A, both) || CC.poolHub(B, both);
  const flips = flipPoints(onWin, onLose, DEFAULT_SPEND);
  const profRows = Object.entries(PROFILES).map(([p, s]) => {
    const a = value(A, s), b = value(B, s);
    const w = a.ongoing >= b.ongoing ? A : B;
    return `<tr><td><a href="${appLink(s, { cmp: `${A.id},${B.id}` })}">${esc(p)}</a> <small>${usd(CC.monthlyTotal(s))}/mo</small></td><td class="${a.year1 >= b.year1 ? "win" : ""}">${usd(a.year1)}</td><td class="${b.year1 > a.year1 ? "win" : ""}">${usd(b.year1)}</td><td class="${w === A ? "win" : ""}">${usd(a.ongoing)}</td><td class="${w === B ? "win" : ""}">${usd(b.ongoing)}</td></tr>`;
  }).join("");
  const winsProfiles = Object.values(PROFILES).filter((s) => CC.ongoingValue(onWin, s) >= CC.ongoingValue(onLose, s)).length;
  const line = (label, f, better) => {
    const a = f(A), b = f(B);
    const fmt = (x) => (typeof x === "number" ? usd(x) : x);
    const win = better && typeof a === "number" && a !== b ? ((better === "high") === (a > b) ? "a" : "b") : "";
    return `<tr><td>${label}</td><td class="${win === "a" ? "win" : ""}">${fmt(a)}</td><td class="${win === "b" ? "win" : ""}">${fmt(b)}</td></tr>`;
  };
  const termRows = [
    line("Annual fee", (c) => c.annualFee, "low"),
    line("Sign-up bonus (est.)", (c) => CC.bonusValue(c), "high"),
    line("Bonus terms", (c) => (c.bonus.amount ? `${esc(CC.bonusLabel(c))} ${CC.bonusTerms(c, true)}` : "none")),
    ...CATS.map((k) => `<tr><td>${CC.icon(CATEGORIES[k].icon)} ${CATEGORIES[k].label}</td>${[A, B].map((c, i) => { const o = [A, B][1 - i]; return `<td class="${cents(c, k) > cents(o, k) ? "win" : ""}">${CC.rateLabel(c, k)} <small>${cents(c, k).toFixed(1)}¢</small></td>`; }).join("")}</tr>`),
    line("Credits (face value)", (c) => CC.creditsFace(c), "high"),
    line("Credits we count", (c) => CC.creditsValue(c), "high"),
    line("Lounge access", (c) => (c.perks.includes("lounge") ? "Yes" : "—")),
    line("Foreign transaction fee", (c) => (c.ftf ? c.ftfRate || "3%" : "None")),
    line("0% intro APR", (c) => (c.introApr ? `${c.introApr} months` : "—")),
    line("Network", (c) => esc(c.network)),
    line("Recommended credit", (c) => CREDIT_TIERS[c.creditTier]),
  ].join("");
  const chart = curveChart({
    title: `Yearly value of each card by how much you spend`,
    maxX: 8000,
    series: [{ label: A.name, cls: "a", fn: cardCurve(A) }, { label: B.name, cls: "b", fn: cardCurve(B) }],
    marks: [{ x: TOTAL, label: "typical", cls: "typ" }],
  });
  const verdictLead = onWin === y1Win
    ? `For a typical household spending ${usd(TOTAL)} a month, the <b>${esc(fullName(onWin))}</b> comes out ahead both in year one (by ${usd(gapY1)}) and every year after (by ${usd(gapOn)}).`
    : `For a typical household spending ${usd(TOTAL)} a month, the <b>${esc(fullName(y1Win))}</b> wins year one by ${usd(gapY1)} thanks to its bonus, but the <b>${esc(fullName(onWin))}</b> nets ${usd(gapOn)} more every year after.`;
  const title = fit(`${A.name} vs ${B.name}: which is worth more?`, `${A.name} vs ${B.name}: which is better?`, `${A.name} vs ${B.name}`);
  const description = fit155(`${A.name} vs ${B.name}: the ${onWin.name} nets ${usd(gapOn)} a year more on typical spending. See who wins for yours and what would flip it.`, `${A.name} vs ${B.name}: the ${onWin.name} nets ${usd(gapOn)} a year more on typical spending.`);
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <a href="/compare/">Compare</a> › <span>${esc(A.name)} vs ${esc(B.name)}</span></nav>
    <article>
      <div class="vshero contours">
        <div class="vs-art"><a href="/cards/${A.id}/" aria-label="${esc(nA)}">${CC.cardArt(A, "lg", "tilt")}</a><b class="vs">vs</b><a href="/cards/${B.id}/" aria-label="${esc(nB)}">${CC.cardArt(B, "lg", "tilt-r")}</a></div>
      </div>
      <h1 class="display">${esc(A.name)} <em>vs</em> ${esc(B.name)}: which is worth more?</h1>
      <p class="lead">${verdictLead}</p>
      <div class="stats two">
        ${[A, B].map((c) => { const v = c === A ? vA : vB; return `<div class="${c === onWin ? "won" : ""}"><span>${esc(c.name)}</span><b class="${c === onWin ? "lime" : ""}">${usd(v.ongoing)}<small> /yr after year one</small></b><small>${usd(v.year1)} in year one · ${usd(c.annualFee)} fee</small></div>`; }).join("")}
      </div>
      <a class="cta" href="${appLink(DEFAULT_SPEND, { cmp: `${A.id},${B.id}` })}">${CC.icon("sliders")} Compare them with your own spending</a>

      <section class="stands" aria-labelledby="stands-h">
        <h2 id="stands-h">What decides it</h2>
        <ul>
          <li><b>${esc(onWin.name)} wins every year for ${winsProfiles} of ${Object.keys(PROFILES).length} household types</b> we test (light to big spender).</li>
          ${flips.length ? flips.slice(0, 3).map((f) => `<li><b>${esc(onLose.name)} pulls ahead</b> if you spend about <b>${usd(round10(f.extra))}/mo more on ${lc(f.k)}</b> than the typical ${usd(DEFAULT_SPEND[f.k])}.</li>`).join("") : `<li><b>No realistic change in one category flips it.</b> ${esc(onLose.name)} would need an unrealistic jump in one category's spending.</li>`}
          ${CC.creditsFace(A) || CC.creditsFace(B) ? `<li><b>Credits matter:</b> ${[A, B].filter((c) => CC.creditsFace(c)).map((c) => `${esc(c.name)} lists ${usd(CC.creditsFace(c))}/yr and we count ${usd(CC.creditsValue(c))}`).join("; ")}. Use more (or less) and the gap moves dollar for dollar.</li>` : ""}
          <li><b>Holding both</b> is worth ≈${usd(together)}/yr, ${together > Math.max(vA.ongoing, vB.ongoing) + 1 ? `${usd(together - Math.max(vA.ongoing, vB.ongoing))} more than the better card alone` : "no more than the better card alone"}${useFor(A).length && useFor(B).length ? `: use ${esc(A.name)} for ${list(useFor(A))} and ${esc(B.name)} for ${list(useFor(B))}` : ""}${hub ? `, with points pooled into the ${esc(hub.name)}` : ""}.</li>
        </ul>
      </section>

      <h2>Who wins for different spenders</h2>
      <div class="tscroll"><table class="t vt">
        <thead><tr><th>Household</th><th>${esc(A.name)}<br><small>year 1</small></th><th>${esc(B.name)}<br><small>year 1</small></th><th>${esc(A.name)}<br><small>each year after</small></th><th>${esc(B.name)}<br><small>each year after</small></th></tr></thead>
        <tbody>${profRows}</tbody>
      </table></div>
      ${chart}

      <h2>Side by side</h2>
      <div class="tscroll"><table class="t vt">
        <thead><tr><th></th><th>${esc(A.name)}</th><th>${esc(B.name)}</th></tr></thead>
        <tbody>${termRows}</tbody>
      </table></div>
      <p class="small">Rates show what each card earns and what that's worth per dollar at our point values. ${[A, B].filter((c) => c.earnNote).map((c) => `<b>${esc(c.name)}:</b> ${esc(c.earnNote)}`).join(" ")}</p>

      <h2>Can you get them?</h2>
      <ul class="list">
        ${[...new Set([A.issuer, B.issuer])].map((iss) => `<li><b>${esc(iss)}:</b> ${esc(CC.issuerRule([A, B].find((c) => c.issuer === iss)))}</li>`).join("")}
      </ul>
      <p class="vsout">${[A, B].map((c) => `<a class="out" href="${CC.issuerUrl(c)}" rel="nofollow noopener" target="_blank">${esc(c.name)} at ${esc(c.issuer)} ${CC.icon("external")}</a>`).join(" ")}</p>
      ${[A, B].some((c) => c.offerNote) ? `<p class="note">${[A, B].filter((c) => c.offerNote).map((c) => `<b>${esc(c.name)}:</b> ${esc(c.offerNote)}`).join(" ")}</p>` : ""}
      <p class="small">Offers checked ${esc(CC.checkedOn(A))}${CC.checkedOn(A) !== CC.checkedOn(B) ? ` and ${esc(CC.checkedOn(B))}` : ""}. Full breakdowns: <a href="/cards/${A.id}/">${esc(nA)}</a> · <a href="/cards/${B.id}/">${esc(nB)}</a>.</p>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [cardSchema(A, vA), cardSchema(B, vB), crumbs([["CardCove", "/"], ["Compare", "/compare/"], [`${A.name} vs ${B.name}`, `/compare/${pairSlug(pair)}/`]])] };
  return page({ path: `/compare/${pairSlug(pair)}/`, title, description, image: `/og/compare/${pairSlug(pair)}.png`, imageAlt: `${nA} vs ${nB}: yearly value compared`, jsonld, body, section: "/compare/" });
}
function compareIndexPage() {
  const groups = [
    ["Travel cards", (c) => c.rewardType === "points" && !c.business],
    ["Cash back", (c) => c.rewardType === "cashback" && !c.business],
    ["Hotel and airline", (c) => (c.rewardType === "hotel" || c.rewardType === "airline") && !c.business],
    ["Business", (c) => c.business],
  ];
  const opt = (c) => `<option value="${c.id}">${esc(fullName(c))}</option>`;
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>Compare</span></nav>
    <article>
      <h1 class="display">Compare credit cards <em>head to head</em></h1>
      <p class="lead">Pick any two cards to see which is worth more for your spending, where each one earns more, and what spending would flip the result.</p>
      <form class="picker" id="cmp-form">
        <label><span>First card</span><select id="cmp-a" required><option value="">Choose a card…</option>${CARDS.map(opt).join("")}</select></label>
        <b class="vs">vs</b>
        <label><span>Second card</span><select id="cmp-b" required><option value="">Choose a card…</option>${CARDS.map(opt).join("")}</select></label>
        <button class="cta" type="submit">Compare</button>
      </form>
      <h2>Popular matchups</h2>
      ${groups.map(([label, f]) => { const ps = PAIRS.filter(([a, b]) => f(CC.byId(a)) || f(CC.byId(b))).filter((p, i, arr) => arr.indexOf(p) === i); return ps.length ? `<h3>${label}</h3><div class="vslinks">${ps.map((p) => { const [a, b] = p.map(CC.byId); return `<a href="/compare/${pairSlug(p)}/">${chip(a)}${chip(b)}<span>${esc(a.name)} <i>vs</i> ${esc(b.name)}</span></a>`; }).join("")}</div>` : ""; }).join("")}
    </article>
    <script>window.CMP_PAIRS = ${JSON.stringify(PAIRS.map(pairSlug))};</script>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [crumbs([["CardCove", "/"], ["Compare", "/compare/"]])] };
  return page({ path: "/compare/", title: "Compare credit cards head to head, in dollars", description: `Compare any two of ${CARDS.length} credit cards in dollars for your spending: yearly value, where each earns more, and what would flip the winner.`, jsonld, body, section: "/compare/", scripts: ["/compare.js"] });
}

// ---------- wallet builder ----------
function walletPage() {
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>Wallet builder</span></nav>
    <h1 class="display">Build your <em>wallet</em></h1>
    <p class="lead">The best one to four credit cards to carry together for your spending, and exactly which card to use for what. Cards you already have stay in, and points that can be pooled (like Chase Freedom into Sapphire) are counted at their pooled value.</p>
    <div class="wlayout">
      <aside class="wpanel" aria-label="Your spending and limits">
        <div class="wph"><h2>Monthly spending</h2><b class="mono lime" id="w-total"></b></div>
        <div class="presets" id="w-presets"></div>
        <div class="wspend" id="w-spend"></div>
        <div class="wph"><h2>How many new cards</h2></div>
        <div class="seg" id="w-k" role="group" aria-label="Number of new cards"></div>
        <div class="wph"><h2>Cards I already have</h2></div>
        <p class="small muted" id="w-have-hint">Optional. They're always kept, and the builder finds what to add.</p>
        <select id="w-have" aria-label="Add a card you already have"></select>
        <div class="wwallet" id="w-wallet"></div>
        <div class="wph"><h2>Limits &amp; assumptions</h2></div>
        <label class="wf"><span>Optimize for</span><select id="w-goal"><option value="ongoing">Every year (long run)</option><option value="year1">Year one (with bonuses)</option></select></label>
        <label class="wf"><span>Total annual fees for new cards</span><select id="w-fee"><option value="-1">Any</option><option value="0">$0 (no-fee cards only)</option><option value="100">Up to $100</option><option value="250">Up to $250</option><option value="400">Up to $400</option><option value="800">Up to $800</option></select></label>
        <label class="wf"><span>Value points at</span><select id="w-pv"><option value="cash">Simple redemptions (≈1¢)</option><option value="typical">Our estimate (1.4–1.5¢)</option><option value="optimistic">Transfer partners (≈2¢)</option></select></label>
        <label class="wf"><span>Count card credits</span><select id="w-cm"><option value="none">Ignore them</option><option value="realistic">Realistic share</option><option value="full">Full face value</option></select></label>
        <label class="wcheck"><input type="checkbox" id="w-biz" /> Include small-business cards</label>
      </aside>
      <div class="wresults" id="w-results" aria-live="polite"><noscript><p class="note">The wallet builder needs JavaScript.</p></noscript></div>
    </div>`;
  const jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebApplication", name: "CardCove wallet builder", url: "{{SITE}}/wallet/", applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: "Finds the best combination of credit cards for your spending and shows which card to use for each purchase." },
      crumbs([["CardCove", "/"], ["Wallet builder", "/wallet/"]]),
    ],
  };
  return page({ path: "/wallet/", title: "Wallet builder: the best credit card combination for you", description: "Find the best 2, 3 or 4 credit cards to carry together for your spending, which one to use for each purchase, and which points pool together.", image: "/og/wallet.png", jsonld, body, section: "/wallet/", wide: true, scripts: ["/cards.js", "/wallet.js"], ogType: "website" });
}

// ---------- stories ----------
const STORIES = [];
function feeLineStory() {
  const slug = "fee-line";
  const fee = PERSONAL.filter((c) => c.annualFee > 0);
  const rows = fee.map((c) => {
    const be = CC.breakEven(c, DEFAULT_SPEND, { pool: PERSONAL });
    const bare = { ...c, credits: c.credits.map((x) => ({ ...x, value: 0 })) };
    const beBare = CC.breakEven(bare, DEFAULT_SPEND, { pool: PERSONAL });
    return { c, be, beBare };
  }).sort((a, b) => (a.be ?? 1e9) - (b.be ?? 1e9) || a.c.annualFee - b.c.annualFee);
  const CAP = 10000;
  const W = 760, rowH = 26, L = 210, R = 70, T = 30;
  const H = T + rows.length * rowH + 30;
  const sx = (m) => L + ((W - L - R) * Math.min(m, CAP)) / CAP;
  let svg = "";
  for (let m = 0; m <= CAP; m += 2000) svg += `<line class="ch-grid" x1="${sx(m)}" x2="${sx(m)}" y1="${T - 8}" y2="${H - 26}"/><text class="ch-x" x="${sx(m)}" y="${T - 14}">${kmoney(m)}</text>`;
  svg += `<line class="ch-mark typ" x1="${sx(TOTAL)}" x2="${sx(TOTAL)}" y1="${T - 8}" y2="${H - 26}"/><text class="ch-marklabel typ" x="${sx(TOTAL) + 5}" y="${H - 12}">typical household ${usd(TOTAL)}/mo</text>`;
  rows.forEach((r, i) => {
    const y = T + i * rowH + rowH / 2;
    svg += `<a href="/cards/${r.c.id}/"><text class="fl-name" x="${L - 10}" y="${y + 4}">${esc(r.c.name)}</text></a><text class="fl-fee" x="${W - R + 8}" y="${y + 4}">${usd(r.c.annualFee)}</text>`;
    if (r.be == null || r.be > CAP) {
      svg += `<text class="fl-off a" x="${sx(CAP)}" y="${y + 4}">${r.be == null ? "never" : kmoney(CAP) + "+"} ›</text>`;
      return;
    }
    const x1 = sx(r.be);
    if (r.c.credits.length) {
      const off = r.beBare == null || r.beBare > CAP;
      const x2 = off ? sx(CAP) : sx(r.beBare);
      svg += `<line class="fl-link" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>`;
      svg += off ? `<text class="fl-off" x="${sx(CAP) + 2}" y="${y + 4}" text-anchor="start">›</text>` : `<circle class="fl-bare" cx="${x2}" cy="${y}" r="5"/>`;
    }
    svg += `<circle class="fl-dot" cx="${x1}" cy="${y}" r="6"/>`;
  });
  const chart = `<figure class="chart story-fig" id="infographic">
    <figcaption>Monthly spending at which each annual-fee card starts beating the best no-fee card</figcaption>
    <div class="legend"><span><i class="sw a"></i>Counting a realistic share of credits</span><span><i class="sw ring"></i>Counting no credits</span><span class="muted">Right column: annual fee</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Break-even monthly spending for ${rows.length} annual-fee cards">${svg}</svg>
  </figure>`;
  const ok = rows.filter((r) => r.be != null && r.be <= TOTAL);
  const zero = rows.filter((r) => r.be === 0);
  const never = rows.filter((r) => r.be == null);
  const creditDep = rows.filter((r) => r.c.credits.length && r.be != null && (r.beBare == null || r.beBare > 2 * Math.max(r.be, 500)));
  const med = (() => { const xs = rows.map((r) => r.be ?? Infinity).sort((a, b) => a - b); return xs[Math.floor(xs.length / 2)]; })();
  const top = rows.find((r) => r.be != null && r.be > 0 && r.c.annualFee >= 300);
  const findings = [
    `<b>${ok.length} of ${rows.length}</b> annual-fee personal cards pay for themselves at typical spending of ${usd(TOTAL)} a month.${zero.length ? ` ${zero.length} of them (${list(zero.slice(0, 4).map((r) => esc(r.c.name)))}${zero.length > 4 ? " and others" : ""}) do at any spending, but only because of their credits.` : ""}`,
    `<b>The median card needs ${isFinite(med) ? `about ${usd(round50(med))} a month` : "more than we can chart"}</b> before its fee is worth paying, compared with simply carrying the best no-fee card.`,
    creditDep.length ? `<b>Credits carry ${creditDep.length} cards.</b> Ignore them and the break-even point for ${list(creditDep.slice(0, 3).map((r) => esc(r.c.name)))}${creditDep.length > 3 ? " and others" : ""} at least doubles, or disappears.` : "",
    never.length ? `<b>${never.length} card${never.length > 1 ? "s" : ""} never beat${never.length > 1 ? "" : "s"} the best no-fee card</b> on a typical mix, even at $25,000 a month: ${list(never.map((r) => `<a href="/cards/${r.c.id}/">${esc(r.c.name)}</a>`))}. They make sense for loyalty perks or lopsided spending, not everyday value.` : "",
    top ? `<b>Among premium cards (fee $300+), the ${esc(top.c.name)}</b> pays off soonest, at about ${usd(round50(top.be))} a month.` : "",
  ].filter(Boolean);
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <a href="/stories/">Stories</a> › <span>The fee line</span></nav>
    <article class="story">
      <p class="eyebrow">Story · ${esc(UPDATED)}</p>
      <h1 class="display">The fee line: how much you have to spend before an annual fee <em>pays off</em></h1>
      <p class="lead">Every annual-fee card promises to be worth it. We worked out, for each of ${rows.length} personal cards, the monthly spending at which it starts earning more each year than simply carrying the best no-fee card: once with a realistic share of its credits, once with none.</p>
      <section class="stands"><h2>What we found</h2><ul>${findings.map((f) => `<li>${f}</li>`).join("")}</ul></section>
      ${chart}
      <h2>How we worked it out</h2>
      <p>For every spending level from $0 to $25,000 a month, we scale a typical household's mix (${CATS.filter((k) => DEFAULT_SPEND[k]).map((k) => `${Math.round((DEFAULT_SPEND[k] / TOTAL) * 100)}% ${lc(k)}`).join(", ")}) and compare each card's yearly value after the bonus year (rewards plus credits minus the fee) with the best no-fee card at that same spending. The break-even point is where the fee card pulls ahead. Points use our estimated values (1.4–1.5¢ for flexible points); credits count at the share most people actually use. Sign-up bonuses are left out on purpose: they're a one-time reason to open a card, not to keep paying for it.</p>
      <p>Your own mix matters more than your total: a card heavy on dining or travel breaks even much sooner if that's where your money goes. <a href="/calculator/">Run your own numbers</a> or <a href="/wallet/">build a wallet</a>.</p>
      <h2>The numbers</h2>
      <div class="tscroll"><table class="t">
        <thead><tr><th>Card</th><th>Fee</th><th>Break-even</th><th>Without credits</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td><a href="/cards/${r.c.id}/">${esc(fullName(r.c))}</a></td><td>${usd(r.c.annualFee)}</td><td>${r.be == null ? "never" : r.be === 0 ? "any spending" : usd(round50(r.be)) + "/mo"}</td><td>${!r.c.credits.length ? "—" : r.beBare == null ? "never" : r.beBare === 0 ? "any spending" : usd(round50(r.beBare)) + "/mo"}</td></tr>`).join("")}</tbody>
      </table></div>
      <p class="small">Data: card terms as of ${esc(CC.AS_OF)}${UPDATED !== CC.AS_OF ? ` (newest cards ${esc(UPDATED)})` : ""}. You may share this chart with a link to this page.</p>
    </article>`;
  STORIES.push({ slug, title: "The fee line", dek: `How much you have to spend before each of ${rows.length} annual-fee cards beats a no-fee card.`, date: UPDATED, image: `/og/stories/${slug}.png` });
  const jsonld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Article", headline: "The fee line: how much you have to spend before an annual fee pays off", datePublished: UPDATED_ISO, dateModified: UPDATED_ISO, author: { "@type": "Organization", name: "CardCove", url: "{{SITE}}/" }, publisher: { "@id": "{{SITE}}/#org" }, image: `{{SITE}}/og/stories/${slug}.png` },
    crumbs([["CardCove", "/"], ["Stories", "/stories/"], ["The fee line", `/stories/${slug}/`]]),
  ] };
  return [slug, page({ path: `/stories/${slug}/`, title: "The fee line: when does a credit card's annual fee pay off?", description: `The monthly spending at which each of ${rows.length} annual-fee credit cards starts beating a no-fee card, with and without their credits.`, image: `/og/stories/${slug}.png`, imageAlt: "Break-even spending for every annual-fee card", jsonld, body, section: "/stories/" })];
}
function creditsStory() {
  const slug = "credits-gap";
  const rows = PERSONAL.filter((c) => CC.creditsFace(c) >= 100).map((c) => ({ c, face: CC.creditsFace(c), real: CC.creditsValue(c) })).sort((a, b) => b.face - a.face);
  const max = Math.max(...rows.map((r) => Math.max(r.face, r.c.annualFee)));
  const W = 760, rowH = 34, L = 190, R = 20, T = 34;
  const H = T + rows.length * rowH + 10;
  const sx = (v) => L + ((W - L - R) * v) / max;
  let svg = "";
  for (let v = 0; v <= max; v += 500) svg += `<line class="ch-grid" x1="${sx(v)}" x2="${sx(v)}" y1="${T - 8}" y2="${H - 6}"/><text class="ch-x" x="${sx(v)}" y="${T - 14}">${kmoney(v)}</text>`;
  rows.forEach((r, i) => {
    const y = T + i * rowH;
    svg += `<a href="/cards/${r.c.id}/"><text class="fl-name" x="${L - 10}" y="${y + 18}">${esc(r.c.name)}</text></a>`;
    svg += `<rect class="cg-face" x="${L}" y="${y + 6}" width="${sx(r.face) - L}" height="18" rx="3"/>`;
    svg += `<rect class="cg-real" x="${L}" y="${y + 6}" width="${sx(r.real) - L}" height="18" rx="3"/>`;
    svg += `<line class="cg-fee" x1="${sx(r.c.annualFee)}" x2="${sx(r.c.annualFee)}" y1="${y + 2}" y2="${y + 28}"/>`;
  });
  const chart = `<figure class="chart story-fig" id="infographic">
    <figcaption>Advertised credits vs. what we count, against each card's annual fee</figcaption>
    <div class="legend"><span><i class="sw face"></i>Credits as advertised</span><span><i class="sw a"></i>Share most people use (our estimate)</span><span><i class="sw feeline"></i>Annual fee</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Credits as advertised and as used for ${rows.length} cards">${svg}</svg>
  </figure>`;
  const totalFace = rows.reduce((s, r) => s + r.face, 0), totalReal = rows.reduce((s, r) => s + r.real, 0);
  const coverAd = rows.filter((r) => r.c.annualFee && r.face >= r.c.annualFee);
  const coverReal = rows.filter((r) => r.c.annualFee && r.real >= r.c.annualFee);
  const biggest = rows.slice().sort((a, b) => b.face - b.real - (a.face - a.real))[0];
  const findings = [
    `<b>Advertised credits on these ${rows.length} cards add up to ${usd(totalFace)} a year; we count ${usd(totalReal)} (${Math.round((totalReal / totalFace) * 100)}%).</b> Most credits come in monthly or half-yearly slices, at named merchants, or only through the issuer's own travel site.`,
    `<b>On paper, ${coverAd.length} of these cards' credits cover the annual fee. Counted realistically, ${coverReal.length} do</b>${coverReal.length ? ` (${list(coverReal.map((r) => esc(r.c.name)))})` : ""}.`,
    `<b>The biggest gap is the ${esc(biggest.c.name)}:</b> ${usd(biggest.face)} advertised, about ${usd(biggest.real)} counted. That ${usd(biggest.face - biggest.real)} difference that decides whether its ${usd(biggest.c.annualFee)} fee is worth paying.`,
  ];
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <a href="/stories/">Stories</a> › <span>The credits gap</span></nav>
    <article class="story">
      <p class="eyebrow">Story · ${esc(UPDATED)}</p>
      <h1 class="display">The credits gap: what premium cards advertise vs. what people <em>use</em></h1>
      <p class="lead">Premium cards justify big fees with long lists of credits. We compared the advertised value of every card's credits with the share we think most cardholders actually get, and with the fee itself.</p>
      <section class="stands"><h2>What we found</h2><ul>${findings.map((f) => `<li>${f}</li>`).join("")}</ul></section>
      ${chart}
      <h2>The numbers</h2>
      <div class="tscroll"><table class="t">
        <thead><tr><th>Card</th><th>Fee</th><th>Advertised</th><th>We count</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td><a href="/cards/${r.c.id}/">${esc(fullName(r.c))}</a></td><td>${usd(r.c.annualFee)}</td><td>${usd(r.face)}</td><td>${usd(r.real)}</td></tr>`).join("")}</tbody>
      </table></div>
      <h2>How we count credits</h2>
      <p>Each credit gets a "realistic" value: a travel credit that applies automatically to almost any trip counts in full; one that's split into monthly slices at specific merchants, needs a booking through the issuer, or covers something most people wouldn't otherwise buy counts for less. These are judgment calls. In the <a href="/calculator/">calculator</a> you can count credits in full or ignore them, and every card page lists each credit with the value we use.</p>
      <p class="small">Data: card terms as of ${esc(CC.AS_OF)}${UPDATED !== CC.AS_OF ? ` (newest cards ${esc(UPDATED)})` : ""}.</p>
    </article>`;
  STORIES.push({ slug, title: "The credits gap", dek: `${usd(totalFace)} of advertised credits on ${rows.length} cards, and the ${Math.round((totalReal / totalFace) * 100)}% people realistically use.`, date: UPDATED, image: `/og/stories/${slug}.png` });
  const jsonld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Article", headline: "The credits gap: what premium cards advertise vs. what people use", datePublished: UPDATED_ISO, dateModified: UPDATED_ISO, author: { "@type": "Organization", name: "CardCove", url: "{{SITE}}/" }, publisher: { "@id": "{{SITE}}/#org" }, image: `{{SITE}}/og/stories/${slug}.png` },
    crumbs([["CardCove", "/"], ["Stories", "/stories/"], ["The credits gap", `/stories/${slug}/`]]),
  ] };
  return [slug, page({ path: `/stories/${slug}/`, title: "The credits gap: premium card credits vs. what people use", description: `Advertised credits on ${rows.length} credit cards add up to ${usd(totalFace)} a year. Here's the share people realistically use, card by card, against each annual fee.`, image: `/og/stories/${slug}.png`, imageAlt: "Advertised vs. realistic credits for premium cards", jsonld, body, section: "/stories/" })];
}
function storiesIndexPage() {
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>Stories</span></nav>
    <article>
      <h1 class="display">Stories</h1>
      <p class="lead">What the numbers behind ${CARDS.length} credit cards say when you line them all up. Charts are free to share with a link back.</p>
      <div class="storylist">${STORIES.map((s) => `<a href="/stories/${s.slug}/"><img src="${s.image}" alt="" loading="lazy" width="1200" height="630" /><span><small>${esc(s.date)}</small><b>${esc(s.title)}</b><span>${esc(s.dek)}</span></span></a>`).join("")}</div>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [crumbs([["CardCove", "/"], ["Stories", "/stories/"]])] };
  return page({ path: "/stories/", title: "Credit card data stories: what the numbers say", description: "Data stories from CardCove: when annual fees pay off, how much card credits are really worth, and more.", jsonld, body, section: "/stories/" });
}

// ---------- offer watch ----------
const KIND = {
  up: ["Better", "up"], down: ["Worse", "down"], easier: ["Easier to earn", "up"], harder: ["Harder to earn", "down"], new: ["New on CardCove", "new"],
};
function offerRow(e, { compact = false } = {}) {
  const c = CC.byId(e.id);
  const [label, tone] = KIND[e.kind];
  const v = CC.bonusValue(c);
  return `<li class="ow-row">
    <span class="ow-badge ${tone}">${CC.icon(tone === "up" ? "up" : tone === "down" ? "down" : "new")} ${label}</span>
    <a class="ow-card" href="/cards/${c.id}/">${CC.cardArt(c, "xs")}<b>${esc(fullName(c))}</b></a>
    <span class="ow-terms">${e.was ? `<s>${esc(e.was)}</s> <i aria-hidden="true">${CC.icon("arrow")}</i> ` : ""}<span>${esc(e.now)}</span></span>
    ${compact ? "" : `<span class="ow-val mono">${v ? "≈" + usd(v) : "—"}</span>`}
  </li>`;
}
function offersPage() {
  const dates = [...new Set(CC.OFFER_LOG.map((e) => e.date))];
  const counts = (d) => { const es = CC.OFFER_LOG.filter((e) => e.date === d); return { up: es.filter((e) => KIND[e.kind][1] === "up").length, down: es.filter((e) => KIND[e.kind][1] === "down").length, n: es.length }; };
  const latest = counts(dates[0]);
  const biggest = PERSONAL.map((c) => ({ c, v: CC.bonusValue(c) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>Offer watch</span></nav>
    <article>
      <p class="eyebrow">Last checked ${esc(dates[0])}</p>
      <h1 class="display">Offer watch: welcome offers that <em>just changed</em></h1>
      <p class="lead">We re-check every card's offer on its issuer's own page about once a month. On ${esc(dates[0])}, ${latest.up} offer${latest.up === 1 ? "" : "s"} got better and ${latest.down} got worse. Values are our estimates in dollars; offers vary by applicant, so confirm with the issuer before you apply.</p>
      ${dates.map((d) => `<section class="ow-day"><h2>${esc(d)}</h2><ul class="ow-list">${CC.OFFER_LOG.filter((e) => e.date === d).map((e) => offerRow(e)).join("")}</ul></section>`).join("")}
      <h2>The biggest offers right now</h2>
      <ol class="rank">
        ${biggest.map(({ c, v }, i) => `<li><span class="n">${i + 1}</span>${chip(c)}<div class="who"><a href="/cards/${c.id}/"><b>${esc(fullName(c))}</b></a><small>${esc(CC.bonusLabel(c))} ${CC.bonusTerms(c, true)}${CC.bonusMonthly(c) > TOTAL ? ` · needs ≈${usd(CC.bonusMonthly(c))}/mo` : ""}</small></div><dl><div><dt>Fee</dt><dd>${usd(c.annualFee)}</dd></div><div><dt>Bonus</dt><dd class="lime">${usd(v)}</dd></div></dl></li>`).join("")}
      </ol>
      <p><a href="/best/sign-up-bonus/">See every sign-up bonus, ranked</a></p>
      <p class="small">Bonuses are valued at our point estimates (1.4–1.5¢ for flexible points). A bonus only pays off if you can reach its spending requirement in time with spending you'd do anyway.</p>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [crumbs([["CardCove", "/"], ["Offer watch", "/offers/"]])] };
  return page({ path: "/offers/", title: `Credit card welcome offers that changed, ${dates[0]}`, description: `Which credit card welcome offers went up or down this month: ${latest.up} better, ${latest.down} worse, checked on each issuer's page ${dates[0]}.`, jsonld, body, section: "/offers/", modified: new Date(dates[0] + " 12:00 UTC").toISOString().slice(0, 10) });
}

// ---------- home page ----------
const ISSUERS = new Set(CARDS.map((c) => c.issuer)).size;
const FAQ = [
  ["How does CardCove work out what a credit card is worth?", "It adds up the card's sign-up bonus, the rewards it earns on the monthly spending you enter (respecting category caps), and a realistic share of its credits, then subtracts the annual fee. Points are valued at our estimates, and you can switch to cash-out (about 1¢) or transfer-partner (about 2¢) values."],
  ["Is an annual-fee card worth it after the first year?", "The calculator's Yr 2+ column shows each card's value every year after the bonus, and every card page shows the monthly spending at which its fee starts paying for itself compared with the best no-fee card."],
  ["Which card should I get next if I already have some?", "Add the cards you already have in the calculator or the wallet builder. CardCove then ranks each new card by what it adds on top of your wallet, including points you can pool (like Chase Freedom points moved to a Sapphire card). It also flags cards you're unlikely to be approved for, such as under Chase's 5/24 rule."],
  ["How does CardCove make money?", "It doesn't. No card issuer pays to be listed or ranked, and every “check the current offer” link goes straight to the issuer with no affiliate tracking."],
  ["Does CardCove check my credit or store my spending?", "No. CardCove is free, runs in your browser and never checks your credit. Your spending is saved only in your own browser and in the page address when you share a link."],
];
function homePage() {
  const S = DEFAULT_SPEND;
  const personal = PERSONAL.map((c) => ({ c, v: value(c) }));
  const best1 = personal.slice().sort((a, b) => b.v.year1 - a.v.year1)[0];
  const keeper = personal.slice().sort((a, b) => b.v.ongoing - a.v.ongoing)[0];
  const nofee = personal.filter((x) => !x.c.annualFee).sort((a, b) => b.v.ongoing - a.v.ongoing)[0];
  const [pair] = CC.bestCombos({ pool: PERSONAL, size: 2, limit: 1 });
  const pwr = CC.walletRewards(pair.group);
  const useFor = (c) => CATS.filter((k) => pwr.cats[k][0]?.card === c && S[k]).map(lc);
  const pick = (label, c, val, sub, href, cls = "") => `<a class="hpick ${cls}" href="${href}"><span class="pk-label">${label}</span><span class="hp-card">${CC.cardArt(c, "xs")}<b>${esc(c.name)}</b></span><span class="hp-val">${val}</span><span class="pk-sub">${sub}</span></a>`;
  const latest = CC.OFFER_LOG.filter((e) => e.kind !== "new").slice(0, 6);
  const top4 = personal.slice().sort((a, b) => b.v.year1 - a.v.year1).slice(0, 4);
  const max4 = top4[0].v.year1;
  // The worked example: one popular card, added up the way every card on the site is.
  const ex = CC.byId("chase-sapphire-preferred");
  const exv = value(ex);
  const exCredits = ex.credits.reduce((t, x) => t + x.amount, 0);
  const body = `
    <section class="route-lab" aria-labelledby="route-heading">
      <div class="route-intro">
        <div><h1 class="display" id="route-heading">Where should your next dollar go?</h1><p>Try a few credit cards together. See which one earns the most on each purchase, where spending caps kick in, and what is left after fees.</p></div>
        <a href="/calculator/">Compare every card →</a>
      </div>
      <div id="route-fallback" class="route-fallback"><p>Explore your spending and cards in the <a href="/wallet/">wallet builder</a> or <a href="/calculator/">calculator</a>.</p></div>
      <div id="route-interactive" hidden>
        <div class="route-toolbar">
          <label>Start with <select id="route-profile" aria-label="Spending profile"><option value="">Custom spending</option></select></label>
          <button type="button" id="route-reset">Reset example</button>
          <span id="route-monthly" class="route-monthly"></span>
        </div>
        <div class="route-columnheads" aria-hidden="true"><span>Monthly spending</span><span>Where it goes</span><span>Try these cards</span></div>
        <div class="route-board">
          <div class="route-categories" id="route-categories" aria-label="Monthly spending categories"></div>
          <div class="route-rivers" aria-hidden="true"><svg id="route-svg" viewBox="0 0 240 420" preserveAspectRatio="none"></svg><span>Line width = spending routed</span></div>
          <div class="route-cards" id="route-cards" aria-label="Example wallet cards"></div>
        </div>
        <div class="route-detail" id="route-detail">
          <div class="route-detail-control"><h2 id="route-detail-title">Groceries</h2><label for="route-range">Adjust this category <output for="route-range" id="route-range-out"></output></label><input type="range" id="route-range" min="0" max="1500" step="10" value="500" /><p>Try moving groceries above $500/month with Blue Cash Everyday to see its modeled annual cap.</p></div>
          <div class="route-detail-result"><h3>Allocation in this category</h3><div id="route-allocations"></div><p id="route-detail-note"></p></div>
        </div>
        <div class="route-results">
          <div class="route-net"><span>Estimated annual value</span><strong id="route-net"></strong><small>After fees · no welcome bonuses</small></div>
          <dl class="route-math"><div><dt>Rewards</dt><dd id="route-rewards"></dd></div><div><dt>Credits counted</dt><dd id="route-credits"></dd></div><div><dt>Annual fees</dt><dd id="route-fees"></dd></div></dl>
          <div class="route-actions"><label><input type="checkbox" id="route-credit-toggle"/> Include estimated usable credits</label><a class="cta" id="route-next" href="/wallet/">Explore additions to this wallet →</a></div>
        </div>
        <p class="route-fine">Example wallet, not a recommendation to apply. Estimates assume steady monthly spending and typical redemption values. Some merchant, portal, payment and credit conditions are not modeled. <a href="/about/">How the math works</a>.</p>
        <p class="route-sr" id="route-status" role="status"></p>
      </div>
    </section>

    <p class="trustline">${CARDS.length} cards from ${ISSUERS} issuers, with issuer links and estimated values. No affiliate links or paid placements. Your spending stays in your browser. <a href="https://github.com/BuggsA/Creditcard">View source or report an issue.</a></p>

    <section class="hsec">
      <div class="hsec-head"><h2>A few starting points</h2><p>That's ${usd(TOTAL)} a month: ${CATS.filter((k) => S[k]).map((k) => `${lc(k)} ${usd(S[k])}`).join(", ")}. <a href="/calculator/">Use your own numbers</a>.</p></div>
      <div class="hpicks">
        ${pick("Most in year one", best1.c, usd(best1.v.year1), `incl. ${usd(best1.v.bonus)} bonus, ${usd(best1.c.annualFee)} fee`, `/cards/${best1.c.id}/`, "lead")}
        ${pick("Best to keep", keeper.c, `${usd(keeper.v.ongoing)}<small>/yr</small>`, `every year after the bonus, ${usd(keeper.c.annualFee)} fee`, `/cards/${keeper.c.id}/`)}
        ${pick("Best with no annual fee", nofee.c, `${usd(nofee.v.ongoing)}<small>/yr</small>`, `${esc(nofee.c.issuer)}, costs nothing to keep`, `/cards/${nofee.c.id}/`)}
        <a class="hpick" href="/wallet/"><span class="pk-label">Best pair of cards</span><span class="hp-card">${pair.cards.map((c) => CC.cardArt(c, "xs")).join("")}<b>${pair.cards.map((c) => esc(c.name)).join(" + ")}</b></span><span class="hp-val">${usd(pair.score)}<small>/yr</small></span><span class="pk-sub">${pair.cards.map((c) => `<b>${esc(c.name)}</b> for ${useFor(c).slice(0, 2).join(" and ") || "its perks"}`).join("; ")}</span></a>
      </div>
    </section>

    <section class="hsec">
      <div class="hsec-head"><h2>More ways to explore</h2></div>
      <div class="toolrows">
        <a class="toolrow" href="/calculator/">
          <div class="tr-copy"><h3>Calculator</h3><p>Every card priced for your spending, side by side. Add the cards you already have and it shows what each new card would add.</p><span class="go">Open the calculator</span></div>
          <div class="tool-vis vis-calc">${top4.map(({ c, v }) => `<div>${CC.cardArt(c, "xs")}<i style="width:${Math.round((v.year1 / max4) * 100)}%"></i><b>${usd(v.year1)}</b></div>`).join("")}</div>
        </a>
        <a class="toolrow" href="/wallet/">
          <div class="tr-copy"><h3>Wallet builder</h3><p>The best two, three or four cards to carry together, and a cheat sheet of which one to use for what. Points that pool, like Chase Freedom into Sapphire, count at their pooled value.</p><span class="go">Build my wallet</span></div>
          <div class="tool-vis vis-wallet">${CATS.filter((k) => S[k] && pwr.cats[k][0]).sort((a, b) => pwr.cats[b][0].cents - pwr.cats[a][0].cents).slice(0, 3).map((k) => { const u = pwr.cats[k][0]; return `<div><span>${CATEGORIES[k].label}</span>${CC.cardArt(u.card, "xs")}<b>${esc(u.card.name)}</b><em>${CC.rateLabel(u.card, k)}</em></div>`; }).join("")}</div>
        </a>
        <a class="toolrow" href="/compare/">
          <div class="tr-copy"><h3>Compare</h3><p>Any two cards head to head: who wins for your spending, and how much more you'd have to spend in one category to flip the result.</p><span class="go">Compare two cards</span></div>
          <div class="tool-vis vis-vs">${CC.cardArt(CC.byId("chase-sapphire-preferred"), "md", "tilt")}<b class="vs">vs</b>${CC.cardArt(CC.byId("amex-gold"), "md", "tilt-r")}</div>
        </a>
      </div>
    </section>

    <section class="hsec">
      <div class="hsec-head"><h2>Offer watch</h2><p>Welcome offers that changed at our last check on ${esc(CC.OFFER_LOG[0].date)}. <a href="/offers/">See every change</a>.</p></div>
      <ul class="ow-list compact">${latest.map((e) => offerRow(e, { compact: true })).join("")}</ul>
    </section>

    <section class="hsec two-col">
      <div>
        <div class="hsec-head"><h2>Best cards for…</h2></div>
        <ul class="bestlist">
          ${LIST.filter((l) => !l.business).slice(0, 10).map((l) => { const [first] = listRows(l); return `<li><a href="/best/${l.slug}/">${CC.icon(l.icon)}<b>${esc(l.short)}</b><span>${esc(fullName(first.c))}</span></a></li>`; }).join("")}
        </ul>
        <p class="more"><a href="/best/">All ${LIST.length} rankings and every card</a></p>
      </div>
      <div>
        <div class="hsec-head"><h2>Popular comparisons</h2></div>
        <ul class="bestlist pairs">
          ${PAIRS.slice(0, 8).map((p) => { const [a, b] = p.map(CC.byId); return `<li><a href="/compare/${pairSlug(p)}/">${CC.cardArt(a, "xs")}${CC.cardArt(b, "xs")}<b>${esc(a.name)} vs ${esc(b.name)}</b></a></li>`; }).join("")}
        </ul>
        <p class="more"><a href="/compare/">Compare any two cards</a></p>
      </div>
    </section>

    <section class="hsec worked">
      <div class="hsec-head"><h2>How we work out what a card is worth</h2></div>
      <div class="wk">
        <div class="wk-copy">
          <p>Every number on CardCove is added up the same way. Here's the ${esc(fullName(ex))} for the typical household above.</p>
          <p>The sign-up bonus only counts if your spending reaches its requirement in time. Credits count at the share most people actually use, not the total on the brochure. Points are valued at our estimate for each program, and you can change that in the calculator.</p>
          <p><a href="/about/">More about our method</a></p>
        </div>
        <div class="receipt" aria-label="Worked example">
          <div class="rc-head">${CC.cardArt(ex, "xs")}<b>${esc(fullName(ex))}</b><small>${usd(TOTAL)} a month of spending</small></div>
          <div class="rc-line"><span>Sign-up bonus<small>${esc(CC.bonusLabel(ex))} ${CC.bonusTerms(ex, true)}</small></span><b>+${usd(exv.bonus)}</b></div>
          <div class="rc-line"><span>Rewards for a year<small>${CC.topEarn(ex, 3).join(", ")}</small></span><b>+${usd(exv.rewards)}</b></div>
          <div class="rc-line"><span>Credits you'd use<small>${usd(exCredits)} listed, ${usd(exv.credits)} counted</small></span><b>+${usd(exv.credits)}</b></div>
          <div class="rc-line"><span>Annual fee</span><b class="neg">−${usd(ex.annualFee)}</b></div>
          <div class="rc-total"><span>Year one</span><b>${usd(exv.year1)}</b></div>
          <div class="rc-sub"><span>Each year after (no bonus)</span><b>${usd(exv.ongoing)}</b></div>
        </div>
      </div>
    </section>

    <section class="hsec two-col">
      <div>
        <div class="hsec-head"><h2>Stories</h2></div>
        <div class="storylist one">${STORIES.map((st) => `<a href="/stories/${st.slug}/"><img src="${st.image}" alt="" loading="lazy" width="1200" height="630" /><span><b>${esc(st.title)}</b><span>${esc(st.dek)}</span></span></a>`).join("")}</div>
      </div>
      <div class="faq" aria-labelledby="faq-h">
        <div class="hsec-head"><h2 id="faq-h">Questions</h2></div>
        ${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
      </div>
    </section>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": "{{SITE}}/#org", name: "CardCove", url: "{{SITE}}/", logo: "{{SITE}}/icons/icon-512.png", description: "An independent calculator that prices U.S. credit cards in dollars for your own spending. No affiliate links." },
    { "@type": "WebSite", "@id": "{{SITE}}/#website", name: "CardCove", url: "{{SITE}}/", inLanguage: "en-US", publisher: { "@id": "{{SITE}}/#org" } },
    { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ] };
  // Links shared before the calculator moved (/#s=…) open it at its new address.
  const head = `\n  <script>if(/(^|[#&])(s|card|cmp|w)=/.test(location.hash.slice(1)))location.replace("/calculator/"+location.hash);</script>`;
  return page({ path: "/", title: "CardCove: find the credit card that's worth it for you", description: `Every credit card priced in dollars for your spending: bonus, rewards, credits and fees. Compare ${CARDS.length} cards and build the best wallet.`, jsonld, body, wide: true, ogType: "website", head, mainClass: "home", section: "/", scripts: ["/cards.js", "/wallet-playground.js"] });
}

// ---------- about & privacy ----------
const PV = [...new Set(CARDS.filter((c) => c.rewardType !== "cashback").map((c) => c.pointValue))].sort((a, b) => a - b);
function aboutPage() {
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>About</span></nav>
    <article>
      <h1 class="display">About CardCove and how we rank cards</h1>
      <p class="lead">CardCove is a free calculator that shows what ${CARDS.length} popular U.S. credit cards are worth for your own spending, in dollars. It never asks for personal details and never checks your credit.</p>

      <h2>How we work out a card's value</h2>
      <ul class="list">
        <li><b>Sign-up bonus:</b> counted only if your monthly spending is enough to reach the bonus's spending requirement in time.</li>
        <li><b>Rewards:</b> what the card earns on the spending you enter, category by category, respecting the card's yearly caps.</li>
        <li><b>Credits:</b> a realistic share of each credit's face value, because most people don't use every dollar. You can count them in full or ignore them.</li>
        <li><b>Fees:</b> the annual fee (or $0 when the first year is waived), and foreign transaction fees if you spend abroad.</li>
      </ul>
      <p>Points and miles are valued at our estimates of ${PV[0]}–${PV[PV.length - 1]}¢ each, depending on the program. In the calculator you can switch to simple redemptions (about 1¢) or transfer partners (about 2¢). "Year 2+" leaves out the bonus, so it shows whether a card is worth keeping once the bonus is spent.</p>

      <h2>Cards used together</h2>
      <p>When you hold several cards, each purchase should go on whichever card earns the most for it. The <a href="/wallet/">wallet builder</a> and the calculator's "cards I already have" do exactly that, category by category, and move spending to the next-best card once a category cap runs out. Some programs let you combine points: ${Object.values(CC.POOLS).map((p) => esc(p.how)).join(" ")} We count those rewards at the higher value when you hold both cards.</p>

      <h2>Where the numbers come from</h2>
      <p>Card terms come from each issuer's own pages, cross-checked against major card-review sites. Offers were last checked ${esc(CC.AS_OF)}${UPDATED !== CC.AS_OF ? `, and the newest cards ${esc(UPDATED)}` : ""}; we re-check them about once a month. Welcome offers change often and many are targeted, so where sources disagreed we show a note on the card. Rules like Chase's 5/24 are widely reported by applicants, not official policy. Interest rates (APRs) aren't listed because they depend on the applicant.</p>

      <h2>How CardCove makes money</h2>
      <p>It doesn't. No card issuer pays to be listed or ranked, and the "check the current offer" links go straight to issuers' own sites with no affiliate tracking. Rankings come only from the math above.</p>

      <h2>Not financial advice</h2>
      <p>CardCove gives estimates to help you compare cards, not personal financial advice. Always read the issuer's terms before you apply, and remember that rewards rarely outweigh the cost of carrying a balance.</p>
      <p class="small">Updated ${esc(UPDATED)}.</p>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [crumbs([["CardCove", "/"], ["About", "/about/"]])] };
  return page({ path: "/about/", title: "About CardCove: how we rank credit cards", description: "How CardCove works out what each credit card is worth: bonuses, rewards, credits and fees, where the data comes from, and why no issuer pays to be ranked.", jsonld, body });
}
function privacyPage() {
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">CardCove</a> › <span>Privacy</span></nav>
    <article>
      <h1 class="display">Privacy</h1>
      <p class="lead">CardCove has no accounts, no ads and no tracking cookies. The spending you enter stays in your browser.</p>
      <h2>What's stored, and where</h2>
      <ul class="list">
        <li><b>Your settings</b> (spending, filters, cards you have) are saved in your own browser's local storage so they're there next time, and in the page address so a shared link shows the same table. They're never sent to us.</li>
        <li><b>No analytics or advertising trackers</b> run on this site.</li>
        <li><b>Hosting:</b> the site is served by Cloudflare, which keeps standard server logs (such as IP addresses) to run and protect the service.</li>
        <li><b>Fonts</b> are served from CardCove's own site, so no third party is contacted when a page loads.</li>
        <li><b>Issuer links</b> take you to the card issuer's site, where their privacy policy applies.</li>
      </ul>
      <p>To clear your saved settings, clear this site's data in your browser.</p>
      <p class="small">Updated ${esc(UPDATED)}.</p>
    </article>`;
  const jsonld = { "@context": "https://schema.org", "@graph": [crumbs([["CardCove", "/"], ["Privacy", "/privacy/"]])] };
  return page({ path: "/privacy/", title: "Privacy at CardCove: what is stored, and where", description: "CardCove has no accounts, ads or tracking cookies. Your spending stays in your browser. Here's exactly what is stored and where.", jsonld, body });
}

// ---------- write everything ----------
// CSS and JS keep their names across releases, so every link to them carries a hash of the file
// (/base.css?v=1a2b3c4d5e). A release changes the URL of any file it changes, so a browser can't
// pair new HTML with a stylesheet or script it cached before the release.
const assetHash = new Map();
const hashOf = (file) => {
  if (!assetHash.has(file)) assetHash.set(file, existsSync(`${ROOT}/${file}`) ? createHash("sha256").update(readFileSync(`${ROOT}/${file}`)).digest("hex").slice(0, 10) : null);
  return assetHash.get(file);
};
const versioned = (html) => html.replace(/\b(href|src)="\/([\w.-]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"/g, (m, attr, file) => (hashOf(file) ? `${attr}="/${file}?v=${hashOf(file)}"` : m));
const write = (dir, html) => { mkdirSync(`${ROOT}/${dir}`, { recursive: true }); writeFileSync(`${ROOT}/${dir}/index.html`, versioned(html)); };
for (const dir of ["cards", "best", "about", "privacy", "compare", "wallet", "stories", "offers", "issuers"]) if (existsSync(`${ROOT}/${dir}`)) rmSync(`${ROOT}/${dir}`, { recursive: true });
for (const c of CARDS) write(`cards/${c.id}`, cardPage(c));
for (const l of LIST) write(`best/${l.slug}`, listPage(l));
write("best", bestIndexPage());
for (const ip of ISSUER_PAGES) write(`issuers/${ip.slug}`, issuerPage(ip));
for (const p of PAIRS) write(`compare/${pairSlug(p)}`, comparePage(p));
write("compare", compareIndexPage());
write("wallet", walletPage());
for (const [slug, html] of [feeLineStory(), creditsStory()]) write(`stories/${slug}`, html);
write("stories", storiesIndexPage());
write("offers", offersPage());
write("", homePage());
write("about", aboutPage());
write("privacy", privacyPage());
// Shared list for other build scripts (share images).
writeFileSync("scripts/.cardcove-pages.json", JSON.stringify({ pairs: PAIRS.map((p) => ({ slug: pairSlug(p), a: p[0], b: p[1] })), stories: STORIES }, null, 2));

const urls = [
  ["/", UPDATED_ISO], ["/calculator/", UPDATED_ISO], ["/offers/", UPDATED_ISO], ["/wallet/", UPDATED_ISO], ["/compare/", UPDATED_ISO], ["/best/", UPDATED_ISO], ["/stories/", UPDATED_ISO], ["/about/", UPDATED_ISO], ["/privacy/", UPDATED_ISO],
  ...LIST.map((l) => [`/best/${l.slug}/`, UPDATED_ISO]),
  ...ISSUER_PAGES.map((ip) => [`/issuers/${ip.slug}/`, UPDATED_ISO]),
  ...STORIES.map((s) => [`/stories/${s.slug}/`, UPDATED_ISO]),
  ...PAIRS.map((p) => [`/compare/${pairSlug(p)}/`, UPDATED_ISO]),
  ...CARDS.map((c) => [`/cards/${c.id}/`, new Date(CC.checkedOn(c) + " 12:00 UTC").toISOString().slice(0, 10)]),
];
writeFileSync(`${ROOT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, d]) => `  <url><loc>{{SITE}}${u}</loc><lastmod>${d}</lastmod></url>`).join("\n")}
</urlset>
`);
writeFileSync(`${ROOT}/robots.txt`, `User-agent: *
Allow: /

Sitemap: {{SITE}}/sitemap.xml
`);

// Crawlable links on the home page (between the seo:links markers).
const index = readFileSync(`${ROOT}/calculator/index.html`, "utf8");
const links = `<!-- seo:links -->
      <section class="seo-links" aria-label="Guides">
        <div><h2>Best cards for…</h2>${LIST.map((l) => `<a href="/best/${l.slug}/">${esc(l.short)}</a>`).join("")}</div>
        <div><h2>Head to head</h2>${PAIRS.slice(0, 12).map((p) => `<a href="/compare/${pairSlug(p)}/">${esc(CC.byId(p[0]).name)} vs ${esc(CC.byId(p[1]).name)}</a>`).join("")}<a href="/compare/">All comparisons →</a></div>
        <div><h2>Card breakdowns</h2>${CARDS.map((c) => `<a href="/cards/${c.id}/">${esc(fullName(c))}</a>`).join("")}</div>
        <div><h2>CardCove</h2><a href="/wallet/">Wallet builder</a>${STORIES.map((s) => `<a href="/stories/${s.slug}/">${esc(s.title)}</a>`).join("")}<a href="/about/">About &amp; how we rank</a><a href="/privacy/">Privacy</a></div>
      </section>
      <!-- /seo:links -->`;
writeFileSync(`${ROOT}/calculator/index.html`, versioned(index)
  .replace(/<!-- seo:links -->[\s\S]*?<!-- \/seo:links -->/, links)
  .replace(/\b\d+ popular credit cards\b/g, `${CARDS.length} popular credit cards`)
  .replace(/<span>\d+ cards<\/span>/, `<span>${CARDS.length} cards</span>`));
// The 404 page is hand-written; keep its asset links versioned too.
writeFileSync(`${ROOT}/404.html`, versioned(readFileSync(`${ROOT}/404.html`, "utf8")));
console.log(`wrote ${CARDS.length} card pages, ${LIST.length} best-for pages, ${PAIRS.length} comparisons, wallet builder, ${STORIES.length} stories, sitemap (${urls.length} URLs), robots.txt`);
