/*
 * Card data + helpers shared by all three prototypes.
 *
 * Real US cards, researched from issuer pages and card-review sites on AS_OF below.
 * Welcome offers change often and many vary by applicant: cards with `offerNote`
 * had conflicting or targeted offers across sources. APRs are omitted on purpose
 * (they depend on the applicant) — always send people to the issuer for final terms.
 *
 * Each prototype keeps its own copy in public/cards.js so it deploys standalone;
 * run `node scripts/sync-cards.mjs` from the repo root after editing this file.
 */
(function () {
  const AS_OF = "Dec 1, 2026";
  // Targeted accuracy review: issuer sources and modeling limitations in docs/card-accuracy-audit.md.

  const CATEGORIES = {
    dining: { label: "Dining", icon: "dining" },
    groceries: { label: "Groceries", icon: "groceries" },
    hotels: { label: "Hotels", icon: "bed" },
    airfare: { label: "Flights", icon: "plane" },
    gas: { label: "Gas", icon: "gas" },
    streaming: { label: "Streaming", icon: "streaming" },
    other: { label: "Everything else", icon: "card" },
  };

  /*
   * CardCove's own icon set (24×24, 1.6 stroke, round caps), drawn for this site. Each icon has one
   * solid detail (class "a") that CSS tints a lighter shade of the text color, echoing the chip on
   * the card art. CC.icon("name") returns an inline <svg>; style size/color with the .i class.
   */
  const ICONS = {
    dining: '<circle cx="13.5" cy="12.5" r="6.5"/><circle class="a" cx="13.5" cy="12.5" r="2.6"/><path d="M4.5 3.5v6M3 3.5v4a1.5 1.5 0 0 0 3 0v-4M4.5 9.5v11"/>',
    groceries: '<path d="M5 9h14l-1.15 10.25a1.5 1.5 0 0 1-1.49 1.33H7.64a1.5 1.5 0 0 1-1.49-1.33z"/><path d="M9 9V7.2a3 3 0 0 1 6 0V9"/><circle class="a" cx="12" cy="14.8" r="2.3"/><path d="M12 12.5c.2-.9.8-1.5 1.7-1.7"/>',
    bed: '<path d="M3 18.5V6.5M3 14h18v4.5M21 14v-2.5a2.5 2.5 0 0 0-2.5-2.5H11v5"/><rect class="a" x="4.8" y="9.6" width="4.6" height="3.2" rx="1.4"/>',
    plane: '<path d="M2.8 13.6 7 14.8l9.6-5.3c1.3-.7 3-.4 3.4.4.3.7-.3 1.5-1.5 2.1l-9.2 5L5.2 18 4 16.8l2.3-1.2z"/><path d="M10.6 9.3 7.4 7.4l1.5-.7 4.8 1.1"/><circle class="a" cx="17.4" cy="10.9" r="1.1"/>',
    gas: '<path d="M5 20.5V5.6A1.6 1.6 0 0 1 6.6 4h5.8A1.6 1.6 0 0 1 14 5.6v14.9M3.5 20.5h12M14 9.2h1.6a1.4 1.4 0 0 1 1.4 1.4v4.9a1.25 1.25 0 0 0 2.5 0V8.4L17.2 6"/><rect class="a" x="7" y="6.4" width="5" height="3.6" rx=".9"/>',
    streaming: '<rect x="3" y="4.8" width="18" height="12.4" rx="2.2"/><path d="M9 20.5h6"/><path class="a" d="M10.4 8.4v5.2l4.4-2.6z"/>',
    card: '<rect x="2.6" y="5.4" width="18.8" height="13.2" rx="2.2"/><path d="M2.6 9.4h18.8"/><rect class="a" x="5.4" y="12.6" width="4.2" height="3.2" rx=".9"/>',
    globe: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6s1.2-6.2 3.6-8.6z"/><circle class="a" cx="17.2" cy="7.2" r="1.6"/>',
    gift: '<rect x="4" y="10.2" width="16" height="10" rx="1.6"/><path d="M3 7.4h18v2.8H3zM12 7.4v12.8"/><path d="M12 7.4C11 4.6 7.2 3.8 7.2 6c0 1 1.4 1.4 4.8 1.4zm0 0c1-2.8 4.8-3.6 4.8-1.4 0 1-1.4 1.4-4.8 1.4z"/><rect class="a" x="10.9" y="10.2" width="2.2" height="10" rx=".6"/>',
    compass: '<circle cx="12" cy="12" r="8.6"/><path class="a" d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z"/><circle cx="12" cy="12" r=".6"/>',
    lounge: '<path d="M6 11V8.6A2.6 2.6 0 0 1 8.6 6h6.8A2.6 2.6 0 0 1 18 8.6V11"/><path d="M4 13.2a2 2 0 0 1 4 0v1.4h8v-1.4a2 2 0 0 1 4 0v4.4H4zM6 17.6v2M18 17.6v2"/><rect class="a" x="8.4" y="12.3" width="7.2" height="2.3" rx="1.1"/>',
    cash: '<rect x="2.6" y="6" width="18.8" height="12" rx="2"/><circle class="a" cx="12" cy="12" r="2.7"/><path d="M6 9.6v4.8M18 9.6v4.8"/>',
    tag: '<path d="M3.6 11.7V5a1.4 1.4 0 0 1 1.4-1.4h6.7l8.9 8.9-8.1 8.1z"/><circle class="a" cx="8.1" cy="8.1" r="1.8"/>',
    percent: '<path d="M18.4 5.6 5.6 18.4"/><circle class="a" cx="7.4" cy="7.4" r="2.5"/><circle cx="16.6" cy="16.6" r="2.5"/>',
    trend: '<path d="M3 17.6 9 11.6l4 4 7.4-7.4"/><path d="M15 8.2h5.4v5.4"/><circle class="a" cx="9" cy="11.6" r="1.6"/>',
    luggage: '<rect x="5" y="7" width="14" height="13" rx="2.2"/><path d="M9 7V4.9a1.4 1.4 0 0 1 1.4-1.4h3.2A1.4 1.4 0 0 1 15 4.9V7M8 20v1.2M16 20v1.2"/><rect class="a" x="8.4" y="11" width="7.2" height="2.4" rx=".9"/>',
    home: '<path d="M4 11 12 4.6l8 6.4v8.4a1.1 1.1 0 0 1-1.1 1.1H5.1A1.1 1.1 0 0 1 4 19.4z"/><rect class="a" x="10" y="14" width="4" height="6.5" rx="1"/>',
    coins: '<ellipse cx="12" cy="6.4" rx="6.8" ry="2.9"/><path d="M5.2 6.4v5.8c0 1.6 3 2.9 6.8 2.9s6.8-1.3 6.8-2.9V6.4M5.2 12.2V18c0 1.6 3 2.9 6.8 2.9s6.8-1.3 6.8-2.9v-5.8"/><ellipse class="a" cx="12" cy="6.4" rx="3.4" ry="1.2"/>',
    gem: '<path d="M6.2 3.6h11.6l3 5.6-8.8 11.2L3.2 9.2z"/><path d="M3.2 9.2h17.6"/><path class="a" d="M8.6 9.2 12 3.6l3.4 5.6L12 20.4z"/>',
    sprout: '<path d="M12 21v-9"/><path d="M12 12C12 8 9.1 6 5 6c0 4 3 6 7 6z"/><path class="a" d="M12 14c0-3.5 2.6-5.6 6.6-5.6 0 3.5-2.6 5.6-6.6 5.6z"/>',
    "check-circle": '<circle cx="12" cy="12" r="8.6"/><path d="m8.2 12.4 2.7 2.7 5-5.2"/><circle class="a" cx="12" cy="12" r="8.6"/>',
    star: '<path d="m12 3.4 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.8l-5.3 2.8 1-5.9-4.2-4.1 5.9-.8z"/><circle class="a" cx="12" cy="12.2" r="2.2"/>',
    question: '<circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1.1.9-1.1 1.5v.6"/><circle class="a" cx="12" cy="16.9" r="1.1"/>',
    sliders: '<path d="M4 7.2h7.6M16.4 7.2H20M4 16.8h3.6M12.4 16.8H20"/><circle class="a" cx="14" cy="7.2" r="2.4"/><circle class="a" cx="10" cy="16.8" r="2.4"/><circle cx="14" cy="7.2" r="2.4"/><circle cx="10" cy="16.8" r="2.4"/>',
    heart: '<path d="M12 20s-7.6-4.6-7.6-10.1A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.6 2.6C19.6 15.4 12 20 12 20z"/><circle class="a" cx="9" cy="10.2" r="1.6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    check: '<path d="m5 12.6 4.4 4.4L19 7.6"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    external: '<path d="M13.6 4H20v6.4M20 4l-8.8 8.8"/><path d="M18 14.2V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4.8"/>',
    arrow: '<path d="M4.5 12h14.5M13.4 6.4 19 12l-5.6 5.6"/>',
    up: '<path class="s" d="M12 6.2 18.2 16H5.8z"/><path d="M12 6.2 18.2 16H5.8z"/>',
    down: '<path class="s" d="M12 17.8 5.8 8h12.4z"/><path d="M12 17.8 5.8 8h12.4z"/>',
    new: '<path d="M12 3.6c.6 4.5 3.9 7.8 8.4 8.4-4.5.6-7.8 3.9-8.4 8.4-.6-4.5-3.9-7.8-8.4-8.4 4.5-.6 7.8-3.9 8.4-8.4z"/><circle class="a" cx="12" cy="12" r="2.2"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><circle class="a" cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
    moon: '<path d="M19.6 14.6A8 8 0 1 1 9.4 4.4a6.4 6.4 0 0 0 10.2 10.2z"/><path class="a" d="M19.6 14.6A8 8 0 1 1 9.4 4.4a6.4 6.4 0 0 0 10.2 10.2z"/>',
    brandmark: '<path d="M19.5 6.2A9 9 0 1 0 19.5 17.8" stroke="currentColor" stroke-width="2.2" fill="none"/><rect x="8.5" y="9" width="9" height="6" rx="1.3" fill="currentColor" stroke="none"/>',
    bars: '<rect x="3" y="13" width="4.5" height="8" rx="1" fill="currentColor" stroke="none"/><rect x="9.75" y="8" width="4.5" height="13" rx="1" fill="currentColor" stroke="none"/><rect x="16.5" y="3" width="4.5" height="18" rx="1" fill="currentColor" stroke="none"/>',
  };
  const icon = (name, cls = "") =>
    `<svg class="i${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;

  const BENEFITS = {
    signup_bonus: { label: "Sign-up bonus", icon: "gift", blurb: "Big reward for new cardholders" },
    hotel_credit: { label: "Hotel credit", icon: "bed", blurb: "Hotel credits or free nights" },
    travel_points: { label: "Travel points", icon: "compass", blurb: "Points & miles for trips" },
    airline_perks: { label: "Airline perks", icon: "plane", blurb: "Free bags, priority boarding" },
    lounge: { label: "Airport lounges", icon: "lounge", blurb: "Relax before your flight" },
    cash_back: { label: "Cash back", icon: "cash", blurb: "Simple money back" },
    dining_groceries: { label: "Dining & groceries", icon: "dining", blurb: "Bonus rewards on food" },
    no_annual_fee: { label: "No annual fee", icon: "tag", blurb: "Costs nothing to keep" },
    intro_apr: { label: "0% intro APR", icon: "percent", blurb: "Pay off purchases over time" },
    no_ftf: { label: "No foreign fees", icon: "globe", blurb: "Use it abroad for free" },
    build_credit: { label: "Build credit", icon: "trend", blurb: "Easier approval, grow your score" },
  };

  const PERKS = {
    lounge: "Airport lounge access",
    global_entry: "Global Entry / TSA PreCheck credit",
    free_bag: "First checked bag free",
    priority_boarding: "Priority boarding",
    free_night: "Free hotel night each year",
    elite_status: "Automatic hotel elite status",
    cell_protection: "Cell phone protection",
    purchase_protection: "Purchase protection",
    limit_review: "Automatic credit-limit reviews",
  };

  const CREDIT_TIERS = {
    fair: "Fair / building",
    good: "Good",
    excellent: "Excellent",
  };

  const REWARD_TYPES = {
    cashback: "Cash back",
    points: "Flexible points",
    airline: "Airline miles",
    hotel: "Hotel points",
  };

  const ISSUER_URLS = {
    Chase: "https://creditcards.chase.com/",
    "American Express": "https://www.americanexpress.com/us/credit-cards/",
    "Capital One": "https://www.capitalone.com/credit-cards/",
    Citi: "https://www.citi.com/credit-cards/",
    "Wells Fargo": "https://creditcards.wellsfargo.com/",
    Discover: "https://www.discover.com/credit-cards/",
    "Bank of America": "https://www.bankofamerica.com/credit-cards/",
    "Goldman Sachs": "https://www.apple.com/apple-card/",
    Bilt: "https://www.bilt.com/card",
    "U.S. Bank": "https://www.usbank.com/credit-cards.html",
    Fidelity: "https://www.fidelity.com/spend-save/visa-signature-card",
    Robinhood: "https://robinhood.com/creditcard/",
  };

  // Application & bonus rules people ask about most. Issuers don't publish all of these;
  // they are widely reported by applicants, so the wording stays hedged.
  const ISSUER_RULES = {
    Chase: "5/24: usually denied if you've opened 5+ personal cards (any bank) in the last 24 months. The bonus may be unavailable if you've had this card before.",
    "American Express": "Welcome offers are generally once per lifetime per card. Amex usually tells you before approval if you won't get the bonus.",
    "Capital One": "Generally approves about one new Capital One card every 6 months. Bonuses may be limited if you've had the card in the last 48 months.",
    Citi: "One welcome bonus per card family every 48 months. Citi also limits how often you can apply (about 1 card per 8 days, 2 per 65 days).",
    "Wells Fargo": "Bonus and intro APR may be withheld if you opened another Wells Fargo card in the last 6 months.",
    Discover: "Cashback Match is for new Discover cardmembers only.",
    "Goldman Sachs": "You apply in the Wallet app on an iPhone and see your offer before accepting it. Chase is set to take over as issuer (expected around 2028); Apple and Chase say nothing changes for cardholders in the meantime.",
    Bilt: "Issued by Column N.A. and serviced by Cardless. Bilt Cash and rewards on rent and mortgage payments have their own rules, explained on bilt.com.",
    "U.S. Bank": "Known as sensitive to recent applications and often prefers existing customers; many applicants report denials with several new accounts in the last year.",
    Fidelity: "Issued by Elan Financial Services. The 2% rate needs an eligible Fidelity account, which is free to open.",
    Robinhood: "Invite-only: join the waitlist in the Robinhood app. The 3% rate needs an active Robinhood Gold membership.",
    "Bank of America": "Often limits new cards to about 2 in 2 months, 3 in 12 months and 4 in 24 months. The bonus may be unavailable if you've had this card in the last 24 months.",
  };

  const NETWORK_NOTES = {
    Visa: "Accepted almost everywhere, including Costco warehouses (Visa only).",
    Mastercard: "Accepted almost everywhere, but not at Costco warehouses (they take only Visa).",
    Amex: "Not accepted everywhere: less common abroad and at some small businesses. Not accepted at Costco warehouses.",
    Discover: "Limited acceptance outside the U.S. Not accepted at Costco warehouses.",
    "Visa/Mastercard": "Capital One issues this card on either Visa or Mastercard; check the logo on yours. Both are accepted almost everywhere, but Costco warehouses take only Visa.",
  };

  // Credit helper: `value` is what a typical cardholder actually gets out of it
  // (used in all value math); `amount` is the advertised face value. Credits whose
  // terms mention an anniversary or first renewal (`renewalOnly`) aren't counted in
  // year one; `excluded` credits (rotating categories) are listed but never counted.
  const cr = (type, amount, label, ease, value = amount) => ({ type, amount, label, ease, value, renewalOnly: /anniversary|after first renewal/i.test(ease) });

  /*
   * pointValue = our estimated cents per point/mile (cash back = 1).
   * earn = direct-purchase rates; portal-only rates go in earnNote.
   * caps = yearly spend per category before the rate drops to capRate (default 1).
   * firstYearFee = intro annual fee when the first year is waived.
   * bonus.value/bonus.label override the computed bonus for non-point bonuses (e.g. free nights);
   * bonus.when describes bonuses with no spending requirement (e.g. "on approval").
   * business = small-business card (sole proprietors and freelancers can usually apply too).
   * url = the card's own page at the issuer (falls back to the issuer's card list).
   * checked = when this card's offer was last checked, if more recent than AS_OF.
   */
  const CARDS = [
    // ---------- Flexible travel points ----------
    {
      id: "chase-sapphire-preferred", network: "Visa", name: "Sapphire Preferred", issuer: "Chase",
      colors: ["#0b2a4a", "#2d5b8a"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 75000, unit: "points", spend: 5000, months: 3 },
      earn: { dining: 3, gas: 3, streaming: 3, airfare: 2, hotels: 2, other: 1 },
      earnNote: "5x on travel booked through Chase Travel; 3x on online groceries (not Walmart, Target or wholesale clubs).",
      credits: [cr("hotel", 100, "Hotel credit", "On hotel stays booked through Chase Travel", 75)],
      perks: ["global_entry", "purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["A first travel card that's easy to get value from", "Diners who also want gas and streaming rewards"],
      notFor: ["People who'd never book travel through Chase"],
    },
    {
      id: "chase-sapphire-reserve", network: "Visa", name: "Sapphire Reserve", issuer: "Chase",
      colors: ["#030712", "#1e293b"], annualFee: 795, creditTier: "excellent", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 100000, unit: "points", spend: 6000, months: 3 },
      offerNote: "Chase's page showed 100,000 points on Dec 1, 2026; targeted offers of 125,000–150,000 points have also appeared.",
      earn: { airfare: 4, hotels: 4, dining: 3, other: 1 },
      earnNote: "8x on everything booked through Chase Travel.",
      credits: [
        cr("travel", 300, "Annual travel credit", "Applied automatically to almost any travel purchase", 300),
        cr("dining", 300, "Dining credit", "$150 twice a year at Sapphire Reserve Exclusive Tables restaurants", 150),
        cr("hotel", 500, "The Edit hotel credit", "$250 twice a year on 2+ night stays booked via The Edit", 200),
        cr("other", 300, "StubHub credit", "$150 twice a year on StubHub / viagogo tickets", 75),
        cr("other", 120, "Lyft credit", "$10 a month in Lyft ride credits, through Sept 2027", 40),
        cr("other", 120, "Peloton credit", "$10 a month toward a Peloton membership, through 2027", 20),
      ],
      perks: ["lounge", "global_entry"], ftf: false, introApr: 0,
      bestFor: ["Frequent travelers who'll use the $300 travel credit", "Lounge access when you fly"],
      notFor: ["Anyone who won't use the semi-annual credits: the fee is $795"],
    },
    {
      id: "amex-platinum", network: "Amex", name: "Platinum Card", issuer: "American Express",
      colors: ["#6b7280", "#d1d5db"], annualFee: 895, creditTier: "excellent", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 80000, unit: "points", spend: 12000, months: 6 },
      offerNote: "Amex shows offers “as high as 175,000 points” after $12,000 in 6 months and reveals yours when you apply; we count 80,000, the low end seen in 2026.",
      earn: { airfare: 5, other: 1 },
      earnNote: "5x on flights booked directly with airlines or Amex Travel (up to $500K/yr); 5x on prepaid hotels via Amex Travel.",
      caps: { airfare: 500000 },
      credits: [
        cr("hotel", 600, "Hotel credit", "$300 twice a year on prepaid Fine Hotels + Resorts / Hotel Collection stays; Hotel Collection requires 2 nights, and FHR credit requires 2 nights beginning Jan 1, 2027", 300),
        cr("dining", 400, "Resy dining credit", "$100 each quarter at U.S. Resy restaurants", 200),
        cr("other", 300, "Digital entertainment credit", "$25/month on select streaming & news subscriptions", 150),
        cr("airline", 200, "Airline fee credit", "Incidental fees on one airline you choose", 100),
        cr("other", 200, "Uber Cash", "$15/month plus $20 in December", 120),
        cr("other", 219, "CLEAR+ credit", "Covers a CLEAR+ membership", 100),
        cr("other", 120, "Uber One credit", "Covers an auto-renewing Uber One membership", 40),
        cr("other", 300, "lululemon credit", "$75 each quarter at U.S. lululemon stores and lululemon.com", 75),
        cr("other", 155, "Walmart+ credit", "Covers a monthly Walmart+ membership", 60),
        cr("other", 200, "Oura Ring credit", "Toward an Oura Ring bought at ouraring.com each year", 30),
      ],
      perks: ["lounge", "global_entry", "elite_status"], ftf: false, introApr: 0,
      bestFor: ["Lounge lovers: the widest airport lounge access", "People who'll actually use many monthly credits"],
      notFor: ["Everyday spending: only 1x outside flights", "Anyone who doesn't want to track credits"],
    },
    {
      id: "amex-gold", network: "Amex", name: "Gold Card", issuer: "American Express",
      colors: ["#8a6a1f", "#e3c06a"], annualFee: 325, creditTier: "good", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 60000, unit: "points", spend: 8000, months: 6 },
      offerNote: "Amex shows offers “as high as 100,000 points” after $8,000 in 6 months and reveals yours when you apply; we count 60,000.",
      earn: { dining: 4, groceries: 4, airfare: 3, other: 1 },
      earnNote: "4x at restaurants (up to $50K/yr) and U.S. supermarkets (up to $25K/yr); 3x on flights booked directly.",
      caps: { dining: 50000, groceries: 25000 },
      credits: [
        cr("dining", 120, "Dining credit", "$10/month at participating partners", 80),
        cr("other", 120, "Uber Cash", "$10/month for Uber rides or Uber Eats", 90),
        cr("dining", 100, "Resy credit", "$50 twice a year at U.S. Resy restaurants", 75),
        cr("dining", 84, "Dunkin' credit", "$7/month at U.S. Dunkin'", 40),
      ],
      perks: ["purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["Big grocery and restaurant spenders", "Foodies who'll use the monthly dining credits"],
      notFor: ["People who won't use monthly credits: the fee is $325"],
    },
    {
      id: "capital-one-venture-x", network: "Visa", name: "Venture X", issuer: "Capital One",
      colors: ["#0f172a", "#334155"], annualFee: 395, creditTier: "excellent", rewardType: "points", pointValue: 1.4,
      bonus: { amount: 75000, unit: "miles", spend: 4000, months: 3 },
      earn: { other: 2 },
      offerNote: "Public offer: 75,000 miles after $4,000; confirm the application terms.",
      earnNote: "10x on hotels & rental cars and 5x on flights & vacation rentals booked through Capital One Travel.",
      credits: [
        cr("travel", 300, "Capital One Travel credit", "On bookings through Capital One Travel", 250),
        cr("travel", 100, "10,000 anniversary miles", "Deposited every account anniversary", 140),
      ],
      perks: ["lounge", "global_entry"], ftf: false, introApr: 0,
      bestFor: ["The cheapest premium card with lounge access", "2x miles on everything"],
      notFor: ["People who won't book through Capital One Travel"],
    },
    {
      id: "capital-one-venture", network: "Visa/Mastercard", name: "Venture Rewards", issuer: "Capital One",
      colors: ["#1e3a5f", "#3b6ea5"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1.4,
      bonus: { amount: 75000, unit: "miles", spend: 4000, months: 3, value: 1300, label: "75,000 miles + $300 travel credit" },
      offerNote: "Limited-time: the 75,000 miles come with $300 for hotel and vacation-rental bookings through Capital One Travel in your first year (we count $250 of it).",
      earn: { other: 2 },
      earnNote: "5x on hotels and rental cars booked through Capital One Travel.",
      credits: [],
      perks: ["global_entry"], ftf: false, introApr: 0,
      bestFor: ["Simple 2x miles on every purchase", "Travelers who don't want to track categories"],
      notFor: ["Big diners or grocery shoppers: no bonus categories"],
    },
    {
      id: "citi-strata-premier", network: "Mastercard", name: "Strata Premier", issuer: "Citi",
      colors: ["#0b3d6e", "#1f78c8"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 60000, unit: "points", spend: 4000, months: 3 },
      offerNote: "A limited-time 75,000-point offer has also appeared.",
      earn: { airfare: 3, hotels: 3, dining: 3, groceries: 3, gas: 3, other: 1 },
      earnNote: "10x on hotels, car rentals and attractions booked through CitiTravel.com.",
      credits: [cr("hotel", 100, "Hotel credit", "Once a year on a single $500+ stay booked through CitiTravel.com", 50)],
      perks: [], ftf: false, introApr: 0,
      bestFor: ["3x across five everyday categories for $95", "Families who want points on groceries and gas"],
      notFor: ["Anyone wanting lounge access or premium perks"],
    },

    {
      id: "bofa-premium-rewards", network: "Visa", name: "Premium Rewards", issuer: "Bank of America",
      colors: ["#1e1b4b", "#4338ca"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1,
      bonus: { amount: 60000, unit: "points", spend: 4000, months: 3 },
      earn: { airfare: 2, hotels: 2, dining: 2, other: 1.5 },
      earnNote: "Eligible BofA Rewards members earn 10–75% more points.",
      credits: [cr("airline", 100, "Airline incidental credit", "Seat upgrades, bag fees and in-flight purchases", 75)],
      perks: ["global_entry"], ftf: false, introApr: 0,
      bestFor: ["1.5x on everything plus 2x travel and dining", "Bank of America customers: BofA Rewards boosts earnings"],
      notFor: ["Transferring points to airlines: it has no transfer partners"],
    },
    {
      id: "wells-fargo-autograph-journey", network: "Visa", name: "Autograph Journey", issuer: "Wells Fargo",
      colors: ["#3f0d12", "#a1162a"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1,
      bonus: { amount: 60000, unit: "points", spend: 4000, months: 3 },
      earn: { hotels: 5, airfare: 4, dining: 3, other: 1 },
      earnNote: "5x hotels, 4x airlines, 3x other travel and restaurants.",
      credits: [cr("airline", 50, "Airline credit", "$50 back once a year after a $50+ airline purchase", 45)],
      perks: ["cell_protection"], ftf: false, introApr: 0,
      bestFor: ["High rates on hotels and flights booked direct", "A $50 airline credit that halves the fee"],
      notFor: ["Everyday spending: 1x outside travel and dining"],
    },
    {
      id: "capital-one-ventureone", network: "Visa/Mastercard", name: "VentureOne Rewards", issuer: "Capital One",
      colors: ["#1e3a5f", "#5b8cc2"], annualFee: 0, creditTier: "excellent", rewardType: "points", pointValue: 1.4,
      bonus: { amount: 20000, unit: "miles", spend: 500, months: 3 },
      offerNote: "Some 2026 offers added a $100 Capital One Travel credit.",
      eligibilityNote: "Offer shown is the excellent-credit version; good-credit versions may have no welcome bonus or introductory APR.",
      earn: { other: 1.25 },
      earnNote: "5x on hotels and rental cars booked through Capital One Travel.",
      credits: [], perks: [], ftf: false, introApr: 15,
      bestFor: ["Travel miles with no annual fee", "No foreign transaction fees abroad"],
      notFor: ["Maximizing rewards: the $95 Venture earns 2x"],
    },

    // ---------- Hotel cards ----------
    {
      id: "marriott-boundless", network: "Visa", name: "Marriott Bonvoy Boundless", issuer: "Chase",
      colors: ["#5a1a1a", "#a0412d"], annualFee: 95, creditTier: "good", rewardType: "hotel", pointValue: 0.7,
      bonus: { amount: 3, unit: "free nights", spend: 3000, months: 3, value: 700, label: "3 free nights" },
      offerNote: "Each of the 3 free nights is worth up to 50,000 points.",
      earn: { groceries: 3, gas: 3, dining: 3, other: 2 },
      earnNote: "6x at Marriott hotels; 3x on groceries, gas & dining applies to the first $6,000 combined each year.",
      sharedCaps: [{ categories: ["groceries", "gas", "dining"], limit: 6000 }],
      capRate: 2,
      credits: [
        cr("hotel", 245, "Annual free night", "A free night (up to 35,000 points) every anniversary", 200),
        cr("airline", 100, "Airline credit", "$50 twice a year after $250 of airline purchases (offer through June 2027)", 70),
      ],
      perks: ["free_night", "elite_status"], ftf: false, introApr: 0,
      bestFor: ["Marriott regulars: the free night alone beats the $95 fee", "Automatic Silver Elite status"],
      notFor: ["Travelers who switch hotel brands"],
    },
    {
      id: "hilton-surpass", network: "Amex", name: "Hilton Honors Surpass", issuer: "American Express",
      colors: ["#0a2240", "#1d4f91"], annualFee: 150, creditTier: "good", rewardType: "hotel", pointValue: 0.5,
      bonus: { amount: 130000, unit: "points", spend: 3000, months: 6, value: 790, label: "130,000 points + a free night" },
      offerNote: "Offer ends Jan 13, 2027. We count the free night at about $140.",
      earn: { dining: 6, groceries: 6, gas: 6, other: 3 },
      earnNote: "12x at Hilton properties; 6x at U.S. restaurants, supermarkets and gas stations.",
      credits: [cr("hotel", 200, "Hilton credit", "$50 each quarter at Hilton properties", 100)],
      perks: ["elite_status"], ftf: false, introApr: 0,
      bestFor: ["Hilton loyalists who want Gold status", "Earning hotel points on everyday spending"],
      notFor: ["People who rarely stay at Hilton"],
    },
    {
      id: "world-of-hyatt", network: "Visa", name: "World of Hyatt", issuer: "Chase",
      colors: ["#3b2a1a", "#8c6a43"], annualFee: 95, creditTier: "good", rewardType: "hotel", pointValue: 1.5,
      bonus: { amount: 4, unit: "free nights", spend: 5000, months: 3, value: 650, label: "4 free nights" },
      offerNote: "4 free nights at any Category 1–4 Hyatt hotel; we count about $160 each.",
      earn: { dining: 2, airfare: 2, other: 1 },
      earnNote: "4x at Hyatt; 2x on restaurants, airline tickets bought direct, transit and gyms.",
      credits: [cr("hotel", 150, "Annual free night", "A Category 1–4 free night every anniversary", 125)],
      perks: ["free_night", "elite_status"], ftf: false, introApr: 0,
      bestFor: ["Hyatt fans: Hyatt points are worth more than most hotel points", "A yearly free night that covers the fee"],
      notFor: ["Areas without many Hyatt hotels"],
    },

    {
      id: "hilton-honors", network: "Amex", name: "Hilton Honors Card", issuer: "American Express",
      colors: ["#0a2a4a", "#3d7cc9"], annualFee: 0, creditTier: "good", rewardType: "hotel", pointValue: 0.5,
      bonus: { amount: 70000, unit: "points", spend: 2000, months: 6, value: 470, label: "70,000 points + a free night" },
      offerNote: "Offer ends Jan 13, 2027. We count the free night at about $120.",
      earn: { dining: 5, groceries: 5, gas: 5, other: 3 },
      earnNote: "7x at Hilton; 5x at U.S. restaurants, U.S. supermarkets and U.S. gas stations; 3x elsewhere.",
      credits: [], perks: ["elite_status"], ftf: false, introApr: 0,
      bestFor: ["Hilton points with no annual fee", "Automatic Hilton Silver status"],
      notFor: ["Big Hilton perks: the Surpass adds Gold status and credits"],
    },
    {
      id: "ihg-premier", network: "Mastercard", name: "IHG One Rewards Premier", issuer: "Chase",
      colors: ["#123b2c", "#2f8a5f"], annualFee: 150, creditTier: "good", rewardType: "hotel", pointValue: 0.5,
      bonus: { amount: 140000, unit: "points", spend: 3000, months: 3 },
      offerNote: "Plus 10,000 points for adding an authorized user in the first 3 months. Current issuer listing confirms a $150 annual fee.",
      earn: { airfare: 5, dining: 5, groceries: 5, gas: 5, other: 3 },
      earnNote: "10x at IHG hotels; 5x on flights booked direct, car rentals, dining, grocery stores and gas stations; 3x on everything else.",
      credits: [cr("hotel", 200, "Annual free night", "A free night (up to 40,000 points) every anniversary", 150)],
      perks: ["free_night", "elite_status", "global_entry"], ftf: false, introApr: 0,
      bestFor: ["IHG regulars: 4th award night free and Platinum status", "A yearly free night that offsets the fee"],
      notFor: ["People who rarely stay at IHG brands"],
    },

    // ---------- Airline cards ----------
    {
      id: "delta-gold", network: "Amex", name: "Delta SkyMiles Gold", issuer: "American Express",
      colors: ["#7a5b14", "#c9a04a"], annualFee: 150, firstYearFee: 0, creditTier: "good", rewardType: "airline", pointValue: 1.1,
      bonus: { amount: 80000, unit: "miles", spend: 2000, months: 6 },
      offerNote: "Amex shows offers “as high as 80,000 miles” and reveals yours when you apply.",
      earn: { dining: 2, groceries: 2, other: 1 },
      earnNote: "2x on Delta purchases, restaurants and U.S. supermarkets. A $200 Delta flight credit after $10,000 of spending in a calendar year.",
      credits: [
        cr("hotel", 100, "Delta Stays credit", "On prepaid hotels booked through Delta Stays", 50),
        cr("other", 120, "Rideshare credit", "Up to $10 a month on eligible U.S. rideshare after first renewal", 60),
      ],
      perks: ["free_bag", "priority_boarding"], ftf: false, introApr: 0,
      bestFor: ["Delta flyers: a free checked bag saves $70+ per round trip", "$0 annual fee the first year"],
      notFor: ["People who don't fly Delta"],
    },
    {
      id: "united-explorer", network: "Visa", name: "United Explorer", issuer: "Chase",
      colors: ["#002244", "#0a5ab8"], annualFee: 150, firstYearFee: 0, creditTier: "good", rewardType: "airline", pointValue: 1.2,
      bonus: { amount: 70000, unit: "miles", spend: 3000, months: 3 },
      offerNote: "Plus 10,000 miles for adding an authorized user in the first 3 months.",
      earn: { dining: 2, hotels: 2, other: 1 },
      earnNote: "3x on eligible United purchases; 2x on dining and hotels booked direct.",
      credits: [cr("hotel", 100, "United Hotels credit", "Two $50 credits on prepaid United Hotels bookings", 50)],
      perks: ["free_bag", "priority_boarding", "global_entry"], ftf: false, introApr: 0,
      bestFor: ["United flyers: free first bag for you and a companion", "Two United Club passes every year"],
      notFor: ["People who don't fly United"],
    },

    {
      id: "aa-platinum-select", network: "Mastercard", name: "AAdvantage Platinum Select", issuer: "Citi",
      colors: ["#0b2545", "#8da9c4"], annualFee: 99, firstYearFee: 0, creditTier: "good", rewardType: "airline", pointValue: 1.3,
      bonus: { amount: 50000, unit: "miles", spend: 2500, months: 3 },
      offerNote: "Citi lists the annual fee rising to $150 on Jan 24, 2027.",
      earn: { dining: 2, gas: 2, other: 1 },
      earnNote: "2x on American Airlines purchases, restaurants and gas stations.",
      credits: [], perks: ["free_bag", "priority_boarding"], ftf: false, introApr: 0,
      bestFor: ["American Airlines flyers: free first bag for you and up to 4 companions", "$0 annual fee the first year"],
      notFor: ["People who don't fly American"],
    },

    // ---------- Cash back ----------
    {
      id: "chase-freedom-unlimited", network: "Visa", name: "Freedom Unlimited", issuer: "Chase",
      colors: ["#123a6b", "#3a7bd5"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 500, months: 3 },
      offerNote: "Some 2026 offers were $250.",
      earn: { dining: 3, other: 1.5 },
      earnNote: "3% on dining and drugstores; 5% on travel through Chase Travel. Pairs with Sapphire cards for more value.",
      credits: [], perks: ["purchase_protection"], ftf: true, introApr: 15,
      bestFor: ["A no-fee everyday card with an easy bonus", "Pairing with a Sapphire card later"],
      notFor: ["Use abroad (3% foreign transaction fee)"],
    },
    {
      id: "wells-fargo-active-cash", network: "Visa", name: "Active Cash", issuer: "Wells Fargo",
      colors: ["#7f1d1d", "#d71e28"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 100, unit: "usd", spend: 500, months: 3 },
      earn: { other: 2 },
      credits: [], perks: ["cell_protection"], ftf: true, introApr: 12,
      bestFor: ["Flat 2% back on everything: nothing to track", "A long 0% intro APR (12 months) on purchases and transfers"],
      notFor: ["Use abroad (3% foreign transaction fee)"],
    },
    {
      id: "citi-double-cash", network: "Mastercard", name: "Double Cash", issuer: "Citi",
      colors: ["#0f3b63", "#4a90c2"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 1500, months: 6 },
      earn: { other: 2 },
      earnNote: "1% when you buy plus 1% when you pay; 5% total on eligible hotels, car rentals and attractions through Citi Travel. 18-month balance transfer offer; some application offers also include 12 months on purchases. Check specific terms.",
      credits: [], perks: [], ftf: true, introApr: 0, balanceTransferApr: 18,
      bestFor: ["Flat 2% back", "Moving a balance: 0% on transfers for 18 months"],
      notFor: ["New purchases unless your specific offer includes a purchase intro APR"],
    },
    {
      id: "capital-one-savor", network: "Visa/Mastercard", name: "Savor Cash Rewards", issuer: "Capital One",
      colors: ["#4a1d1d", "#b5543a"], annualFee: 0, creditTier: "excellent", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 500, months: 3 },
      eligibilityNote: "Offer shown is the excellent-credit version; good-credit versions may have no welcome bonus or introductory APR.",
      earn: { dining: 3, groceries: 3, streaming: 3, other: 1 },
      earnNote: "3% on dining, entertainment, popular streaming and groceries (not superstores like Walmart/Target).",
      credits: [], perks: [], ftf: false, introApr: 12,
      bestFor: ["Food and fun spending with no annual fee", "Travel abroad: no foreign fees"],
      notFor: ["Big spenders on gas or travel"],
    },
    {
      id: "capital-one-quicksilver", network: "Visa/Mastercard", name: "Quicksilver", issuer: "Capital One",
      colors: ["#3f3f46", "#a1a1aa"], annualFee: 0, creditTier: "excellent", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 500, months: 3 },
      eligibilityNote: "Offer shown is the excellent-credit version; good-credit versions may have no welcome bonus or introductory APR.",
      earn: { other: 1.5 },
      credits: [], perks: [], ftf: false, introApr: 15,
      bestFor: ["Simple 1.5% back with no foreign fees", "0% intro APR for 15 months"],
      notFor: ["Maximizing rewards: 2% cards earn more"],
    },
    {
      id: "amex-blue-cash-preferred", network: "Amex", name: "Blue Cash Preferred", issuer: "American Express",
      colors: ["#0b4f8a", "#4fa3e0"], annualFee: 95, firstYearFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 250, unit: "usd", spend: 3000, months: 6 },
      offerNote: "Offers seen in 2026 ranged from $250 to $350.",
      earn: { groceries: 6, streaming: 6, gas: 3, other: 1 },
      earnNote: "6% at U.S. supermarkets on up to $6,000/year, then 1%. 3% on transit and U.S. gas.",
      caps: { groceries: 6000 },
      credits: [cr("streaming", 120, "Disney streaming credit", "$10 a month on Disney+, Hulu or ESPN subscriptions", 60)],
      perks: ["purchase_protection"], ftf: true, ftfRate: "2.7%", introApr: 0,
      bestFor: ["Families spending $300+/month on groceries", "$0 annual fee the first year"],
      notFor: ["Light spenders: the $95 fee eats the rewards", "Use abroad (2.7% foreign fee)"],
    },
    {
      id: "wells-fargo-autograph", network: "Visa", name: "Autograph", issuer: "Wells Fargo",
      colors: ["#1f1f1f", "#7f1d1d"], annualFee: 0, creditTier: "good", rewardType: "points", pointValue: 1,
      bonus: { amount: 20000, unit: "points", spend: 1000, months: 3 },
      earn: { dining: 3, gas: 3, airfare: 3, hotels: 3, streaming: 3, other: 1 },
      earnNote: "3x on restaurants, travel, gas & EV charging, transit, popular streaming and phone plans. 0% intro APR on purchases for 12 months.",
      credits: [], perks: ["cell_protection"], ftf: false, introApr: 12,
      bestFor: ["The best no-fee card for travel and dining categories", "Using abroad: no foreign fees"],
      notFor: ["Big grocery spenders: groceries earn 1x"],
    },

    {
      id: "chase-freedom-flex", network: "Mastercard", name: "Freedom Flex", issuer: "Chase",
      colors: ["#0f2a52", "#2f6fd6"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 500, months: 3 },
      earn: { dining: 3, other: 1 },
      earnNote: "5% on rotating quarterly categories (up to $1,500 a quarter, activation required). Rotating rewards are excluded from estimates unless spending is known. 3% on dining and drugstores; 5% on Chase Travel.",
      credits: [{ ...cr("other", 240, "Rotating 5% categories", "Extra 4% on up to $1,500 a quarter in categories you activate (e.g. dining, groceries, gas, Amazon)", 0), excluded: true }], perks: ["cell_protection"], ftf: false, introApr: 15,
      bestFor: ["People happy to activate 5% categories each quarter", "Pairing with a Sapphire card for more value"],
      notFor: ["Anyone who wants zero effort: use Freedom Unlimited", "Simple earning: only 1% outside its categories"],
    },
    {
      id: "discover-it-cash-back", network: "Discover", name: "Discover it Cash Back", issuer: "Discover",
      colors: ["#7c2d12", "#fb923c"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 1, unit: "match", spend: 500, months: 3, matchExtra: 200, label: "$200 + Cashback Match" },
      offerNote: "A $200 bonus after $500 in 3 months, plus Cashback Match, which doubles all the cash back you earn in your first year (estimated from your eligible spending).",
      earn: { other: 1 },
      earnNote: "5% on rotating quarterly categories (up to $1,500 a quarter, activation required). Rotating rewards are excluded from estimates unless spending is known.",
      credits: [{ ...cr("other", 240, "Rotating 5% categories", "Extra 4% on up to $1,500 a quarter in categories you activate (e.g. dining, groceries, gas, Amazon)", 0), excluded: true }], perks: [], ftf: false, introApr: 15,
      bestFor: ["First-year Cashback Match doubles your rewards", "No foreign transaction fees"],
      notFor: ["Travelers abroad: Discover acceptance is limited outside the U.S."],
    },
    {
      id: "amex-blue-cash-everyday", network: "Amex", name: "Blue Cash Everyday", issuer: "American Express",
      colors: ["#0c4a6e", "#38bdf8"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 150, unit: "usd", spend: 2000, months: 6 },
      earn: { groceries: 3, gas: 3, other: 1 },
      earnNote: "3% at U.S. supermarkets, U.S. gas stations and U.S. online retail, each on up to $6,000 a year, then 1%.",
      caps: { groceries: 6000, gas: 6000 },
      credits: [cr("streaming", 84, "Disney streaming credit", "$7 a month on Disney+, Hulu or ESPN subscriptions", 40)],
      perks: ["purchase_protection"], ftf: true, ftfRate: "2.7%", introApr: 15,
      bestFor: ["Grocery and gas rewards with no annual fee", "0% intro APR for 15 months"],
      notFor: ["Families spending $500+/month on groceries: Blue Cash Preferred earns more"],
    },
    {
      id: "bofa-customized-cash", network: "Visa", name: "Customized Cash Rewards", issuer: "Bank of America",
      colors: ["#7f1d1d", "#dc2626"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 1000, months: 3 },
      earn: { dining: 3, groceries: 2, other: 1 },
      earnNote: "3% in a category you choose (we assume dining; also gas, online shopping, travel, drugstores or home improvement) and 2% at grocery stores and wholesale clubs, on up to $2,500 combined a quarter. 6% in the choice category the first year.",
      sharedCaps: [{ categories: ["dining", "groceries"], limit: 10000 }], firstYearEarn: { dining: 6 },
      credits: [], perks: [], ftf: true, introApr: 15,
      bestFor: ["Picking your own 3% category: change it monthly", "Eligible BofA Rewards members (10–75% more)"],
      notFor: ["Big spenders: the $2,500 quarterly cap fills quickly"],
    },
    {
      id: "bofa-travel-rewards", network: "Visa", name: "Travel Rewards", issuer: "Bank of America",
      colors: ["#172554", "#3b82f6"], annualFee: 0, creditTier: "good", rewardType: "points", pointValue: 1,
      bonus: { amount: 25000, unit: "points", spend: 1000, months: 3 },
      earn: { other: 1.5 },
      earnNote: "1.5x on everything; 3x on travel booked through Bank of America Travel. Points are worth 1¢ toward travel.",
      credits: [], perks: [], ftf: false, introApr: 15,
      bestFor: ["Simple travel rewards with no annual fee", "No foreign transaction fees"],
      notFor: ["Transferring points to airlines or hotels"],
    },
    {
      id: "costco-anywhere-visa", network: "Visa", name: "Costco Anywhere Visa", issuer: "Citi",
      colors: ["#1f2937", "#e11d48"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd", spend: 0, months: 0 },
      earn: { gas: 4, dining: 3, airfare: 3, hotels: 3, other: 1 },
      earnNote: "5% on Costco gas and 4% on other eligible gas and EV charging, up to $7,000 combined annually, then 1%; model assumes other eligible gas, 3% on dining and travel, 2% at Costco. Rewards arrive once a year as a certificate redeemable at Costco.",
      caps: { gas: 7000 },
      credits: [], perks: ["purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["Costco members: 2% at Costco, and it works in Costco warehouses (Visa only)", "Big gas spenders: 4% on up to $7,000 a year"],
      notFor: ["Non-members: it requires a Costco membership ($65+/yr)", "Getting rewards quickly: paid out once a year"],
    },

    // ---------- 0% APR & building credit ----------
    {
      id: "wells-fargo-reflect", network: "Visa", name: "Reflect", issuer: "Wells Fargo",
      colors: ["#4b5563", "#9ca3af"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd", spend: 0, months: 0 },
      earn: { other: 0 },
      credits: [], perks: ["cell_protection"], ftf: true, introApr: 21,
      bestFor: ["The longest 0% intro APR: 21 months on purchases and balance transfers"],
      notFor: ["Earning rewards: it has none"],
    },
    {
      id: "discover-it-secured", network: "Discover", name: "Discover it Secured", issuer: "Discover",
      colors: ["#7c2d12", "#f97316"], annualFee: 0, creditTier: "fair", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 1, unit: "match", spend: 0, months: 12, label: "Cashback Match" },
      offerNote: "Cashback Match doubles all the cash back you earn in your first year; estimated from modeled eligible rewards.",
      earn: { dining: 2, gas: 2, other: 1 }, sharedCaps: [{ categories: ["dining", "gas"], limit: 4000 }],
      earnNote: "2% on gas and restaurants on up to $1,000 combined per quarter, then 1%; 1% elsewhere. Estimates assume steady monthly spending.",
      secured: "Refundable deposit of $49, $99 or $200 depending on creditworthiness for a credit line starting at $200",
      credits: [], perks: ["limit_review"], ftf: false, introApr: 0,
      bestFor: ["Building credit while still earning cash back", "Reviews for an upgrade starting at month 7"],
      notFor: ["Anyone who can't set aside a refundable deposit"],
    },
    {
      id: "capital-one-platinum-secured", network: "Visa/Mastercard", name: "Platinum Secured", issuer: "Capital One",
      colors: ["#334155", "#64748b"], annualFee: 0, creditTier: "fair", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd", spend: 0, months: 0 },
      earn: { other: 0 },
      secured: "$49, $99 or $200 refundable deposit for a $200 line (based on your credit)",
      credits: [], perks: ["limit_review"], ftf: false, introApr: 0,
      bestFor: ["Starting or rebuilding credit with a deposit as low as $49"],
      notFor: ["Earning rewards: it has none"],
    },
    {
      id: "chase-freedom-rise", network: "Visa", name: "Freedom Rise", issuer: "Chase",
      colors: ["#0b3a6e", "#60a5fa"], annualFee: 0, creditTier: "fair", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd", spend: 0, months: 0 },
      earn: { other: 1.5 },
      earnNote: "Approval odds improve if you have a Chase checking account.",
      credits: [], perks: ["limit_review"], ftf: true, introApr: 0,
      bestFor: ["A first card with no credit history: 1.5% back on everything", "Chase checking customers"],
      notFor: ["Use abroad (3% foreign fee)"],
    },
    {
      id: "capital-one-quicksilverone", network: "Visa/Mastercard", name: "QuicksilverOne", issuer: "Capital One",
      colors: ["#27272a", "#71717a"], annualFee: 39, creditTier: "fair", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd", spend: 0, months: 0 },
      earn: { other: 1.5 },
      credits: [], perks: ["limit_review"], ftf: false, introApr: 0,
      bestFor: ["Fair credit: 1.5% back on everything", "No foreign transaction fees"],
      notFor: ["Good credit: the no-fee Quicksilver earns the same"],
    },
    // ---------- Added Nov 4, 2026 ----------
    {
      id: "prime-visa", network: "Visa", name: "Amazon Prime Visa", issuer: "Chase",
      colors: ["#0f1a2b", "#ff9900"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 0, months: 0, when: "on approval", label: "$200 Amazon gift card" },
      offerNote: "Paid as an Amazon gift card on approval, for Prime members only. The amount has ranged from $100 to $250 depending on the season.",
      earn: { dining: 2, gas: 2, other: 1 },
      earnNote: "5% at Amazon, Whole Foods and Chase Travel with an eligible Prime membership (Amazon Visa is a separate no-Prime product earning 3%); 2% at restaurants, gas stations and on local transit and commuting.",
      credits: [],
      perks: ["purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["Prime members who shop at Amazon or Whole Foods every month", "A no-fee card with no foreign transaction fees"],
      notFor: ["People without eligible Prime membership: consider the Amazon Visa instead", "Anyone who rarely shops at Amazon"],
    },
    {
      id: "apple-card", network: "Mastercard", name: "Apple Card", issuer: "Goldman Sachs",
      colors: ["#e5e7eb", "#ffffff"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd", spend: 0, months: 0 },
      earn: { other: 1 },
      earnNote: "2% Daily Cash when you pay with Apple Pay (not assumed in generic spending estimates); only 1% with the physical card. 3% at Apple and a changing list of partner merchants. Needs an iPhone.",
      credits: [], perks: [], ftf: false, introApr: 0,
      bestFor: ["iPhone users who pay with Apple Pay almost everywhere", "Simple cash back paid daily, with no fees at all"],
      notFor: ["Anyone without an iPhone", "Shops that don't take Apple Pay: the physical card earns just 1%"],
    },
    {
      id: "bilt-obsidian", network: "Mastercard", name: "Bilt Obsidian", issuer: "Bilt",
      colors: ["#0a0a0a", "#3f3f46"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 200, unit: "usd", spend: 0, months: 0, when: "on approval", label: "$200 Bilt Cash" },
      offerNote: "The bonus is Bilt Cash, which you spend through Bilt (for example to unlock points on rent) rather than withdraw as cash.",
      earn: { dining: 3, airfare: 2, hotels: 2, other: 1 },
      earnNote: "3x on dining or groceries (you pick one for the year: groceries capped at $25K/yr; dining counted here); 2x on other eligible travel; 4x hotels and 3x flights booked through Bilt Travel. Housing rewards depend on program mode and are excluded from estimates. At account anniversary the hotel credit becomes $100 annual Bilt Cash unless you opt out of the new benefits.",
      credits: [cr("hotel", 100, "Bilt Travel hotel credit", "$50 twice a year on 2+ night stays booked through Bilt Travel", 60)],
      perks: ["cell_protection", "purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["Renters and homeowners who want points on housing payments", "Diners who want 3x on restaurants for $95"],
      notFor: ["Anyone who wants simple rewards: rent rewards run through Bilt Cash rules"],
    },
    {
      id: "southwest-plus", network: "Visa", name: "Southwest Rapid Rewards Plus", issuer: "Chase",
      colors: ["#304cb2", "#e4162d"], annualFee: 99, creditTier: "good", rewardType: "airline", pointValue: 1.3,
      bonus: { amount: 80000, unit: "points", spend: 1000, months: 3 },
            earn: { groceries: 2, gas: 2, other: 1 },
      sharedCaps: [{ categories: ["groceries", "gas"], limit: 5000 }],
      earnNote: "2x on Southwest purchases, and at gas stations and grocery stores on the first $5,000 combined each year; 1x elsewhere. 3,000 bonus points every card anniversary, 10% off one flight a year and 25% back on inflight purchases.",
      credits: [cr("airline", 39, "3,000 anniversary points", "Added every year on your card anniversary", 39)],
      perks: ["free_bag"], ftf: false, introApr: 0,
      bestFor: ["Southwest flyers who check a bag: first bag free for you and up to 8 people on your reservation", "A cheap way to start toward the Companion Pass"],
      notFor: ["People who rarely fly Southwest"],
    },
    // ---------- Small-business cards ----------
    {
      id: "chase-ink-preferred", network: "Visa", name: "Ink Business Preferred", issuer: "Chase", business: true,
      colors: ["#0b1f3a", "#4b6b8f"], annualFee: 95, creditTier: "good", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 100000, unit: "points", spend: 8000, months: 3 },
      earn: { airfare: 3, hotels: 3, other: 1 },
      earnNote: "3x on the first $150K a year combined on travel, shipping, internet, cable and phone, and social media and search ads.",
      sharedCaps: [{ categories: ["airfare", "hotels"], limit: 150000 }],
      credits: [], perks: ["cell_protection", "purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["Small businesses that spend on travel, ads, shipping or phone bills", "The biggest Chase points bonus"],
      notFor: ["Anyone who can't put $8,000 on the card in 3 months"],
    },
    {
      id: "chase-ink-unlimited", network: "Visa", name: "Ink Business Unlimited", issuer: "Chase", business: true,
      colors: ["#123a5c", "#5d8fb8"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 750, unit: "usd", spend: 6000, months: 3 },
      offerNote: "Chase ran a $1,000 offer until September 2026. You can earn the bonus on Ink Business Unlimited or Ink Business Cash, but not both.",
      earn: { other: 1.5 },
      earnNote: "1.5% on everything. Cash back can be moved to a Sapphire or Ink Preferred card as Chase points.",
      credits: [], perks: ["purchase_protection"], ftf: true, introApr: 12,
      bestFor: ["Flat-rate rewards on business spending with no annual fee", "Pairing with Ink Preferred or a Sapphire card"],
      notFor: ["Spending abroad (3% foreign fee)"],
    },
    {
      id: "chase-ink-cash", network: "Visa", name: "Ink Business Cash", issuer: "Chase", business: true,
      colors: ["#1e3a5f", "#7aa6cf"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 750, unit: "usd", spend: 6000, months: 3 },
      offerNote: "Chase ran a $1,000 offer until September 2026. You can earn the bonus on Ink Business Cash or Ink Business Unlimited, but not both.",
      earn: { dining: 2, gas: 2, other: 1 },
      earnNote: "5% on the first $25K a year at office supply stores and on internet, cable and phone; 2% on the first $25K combined a year at gas stations and restaurants.",
      sharedCaps: [{ categories: ["dining", "gas"], limit: 25000 }],
      credits: [], perks: ["purchase_protection"], ftf: true, introApr: 12,
      bestFor: ["Businesses with phone, internet or office-supply bills", "Pairing with Ink Preferred or a Sapphire card"],
      notFor: ["Spending abroad (3% foreign fee)"],
    },
    {
      id: "amex-blue-business-plus", network: "Amex", name: "Blue Business Plus", issuer: "American Express", business: true,
      colors: ["#0b3b8c", "#60a5fa"], annualFee: 0, creditTier: "good", rewardType: "points", pointValue: 1.5,
      bonus: { amount: 50000, unit: "points", spend: 5000, months: 3 },
      offerNote: "Some applicants are targeted for up to 75,000 points. Earlier in 2026 the public offer was 15,000 points.",
      earn: { other: 2 },
      earnNote: "2x Membership Rewards points on the first $50K of purchases each year, then 1x; eligible Amex Travel purchases have separate 2x terms.",
      sharedCaps: [{ categories: Object.keys(CATEGORIES), limit: 50000 }],
      credits: [], perks: ["purchase_protection"], ftf: true, ftfRate: "2.7%", introApr: 12,
      bestFor: ["2x points on everything with no annual fee", "Earning transferable Amex points without a fee"],
      notFor: ["Spending abroad (2.7% foreign fee)", "Businesses spending over $50K a year"],
    },
    {
      id: "capital-one-spark-cash-plus", network: "Visa/Mastercard", name: "Spark Cash Plus", issuer: "Capital One", business: true,
      colors: ["#1f2937", "#9ca3af"], annualFee: 150, creditTier: "excellent", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 2000, unit: "usd", spend: 30000, months: 3 },
      offerNote: "The bonus needs $30,000 of spending in 3 months, so it's aimed at businesses with big expenses.",
      earn: { other: 2 },
      earnNote: "2% on everything; 5% on hotels, vacation rentals and rental cars booked through Capital One Business Travel. $150 back each year you spend $150K+. Designed for full payment, with an option to carry a portion with interest under current terms. Additional $2,000 first-year bonus per $500,000 of eligible spend; not modeled.",
      credits: [cr("other", 150, "Annual fee refund", "After $150,000 in eligible annual spend", 0)], perks: [], ftf: false, introApr: 0,
      bestFor: ["High-spending businesses that want simple 2% cash back", "A very large bonus if you can meet the spending"],
      notFor: ["Small spenders: the fee only pays off above about $7,500 a year compared with a no-fee 1.5% card", "Carrying a balance (it's a charge card)"],
    },

    // ---------- Added Nov 30, 2026 (researched from issuer pages and card-review sites) ----------
    {
      id: "citi-strata", network: "Mastercard", name: "Strata Card", issuer: "Citi",
      url: "https://www.citi.com/credit-cards/citi-strata-credit-card",
      colors: ["#123a63", "#5b8fc7"], annualFee: 0, creditTier: "good", rewardType: "points", pointValue: 1,
      bonus: { amount: 20000, unit: "points", spend: 1000, months: 3 },
      offerNote: "Some 2026 listings showed 30,000 points for the same spending, so check Citi for today's offer.",
      earn: { groceries: 3, gas: 3, streaming: 3, dining: 2, other: 1 },
      earnNote: "3x at supermarkets, gas & EV charging, select transit, and one Self-Select category (streaming by default; fitness, live entertainment and others also count); 2x at restaurants; 5x on hotels, cars and attractions through Citi Travel. Points are worth more paired with a Strata Premier.",
      credits: [], perks: [], ftf: true, introApr: 15,
      bestFor: ["Groceries and gas with no annual fee", "Pairing with a Strata Premier, which makes its points worth more"],
      notFor: ["Use abroad (3% foreign transaction fee)", "Simple cash back: points are worth about 1¢ on their own"],
    },
    {
      id: "us-bank-altitude-go", network: "Visa", name: "Altitude Go", issuer: "U.S. Bank",
      url: "https://www.usbank.com/credit-cards/altitude-go-visa-signature-credit-card.html",
      colors: ["#0c2340", "#2f6eb5"], annualFee: 0, creditTier: "good", rewardType: "points", pointValue: 1,
      bonus: { amount: 20000, unit: "points", spend: 1000, months: 3 },
      earn: { dining: 4, groceries: 2, gas: 2, streaming: 2, other: 1 },
      caps: { dining: 8000 },
      earnNote: "4x on dining, takeout and restaurant delivery (on up to $2,000 a quarter); 2x at grocery stores, grocery delivery, gas & EV charging and streaming. Points are worth 1¢ as cash back or travel.",
      credits: [cr("streaming", 15, "Streaming credit", "Up to $15 a year after 11 straight months of streaming purchases", 12)],
      perks: [], ftf: false, introApr: 15,
      bestFor: ["Eating out, with no annual fee", "Travel abroad: no foreign transaction fee"],
      notFor: ["Travel bookings: no bonus on flights or hotels"],
    },
    {
      id: "us-bank-cash-plus", network: "Visa", name: "Cash+", issuer: "U.S. Bank",
      url: "https://www.usbank.com/credit-cards/cash-plus-visa-signature-credit-card.html",
      colors: ["#1f2d3d", "#d1495b"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 200, unit: "usd", spend: 1000, months: 3 },
      offerNote: "U.S. Bank's own pages have shown $200 and $250 offers in 2026.",
      earn: { groceries: 2, other: 1 },
      earnNote: "Pick two 5% categories each quarter (e.g. cell phone, utilities, TV & streaming, fast food, home improvement) on up to $2,000 a quarter combined (not modeled without category selection), plus one everyday 2% category (grocery stores here; gas or restaurants also allowed). 5% on prepaid air, hotel and car bookings in the U.S. Bank Travel Center.",
      credits: [],
      perks: [], ftf: true, introApr: 15,
      bestFor: ["People who'll pick 5% categories each quarter (bills like phone and utilities)", "A 2% everyday category of your choice"],
      notFor: ["Set-and-forget users: you choose categories every quarter", "Use abroad (3% foreign transaction fee)"],
    },
    {
      id: "bofa-unlimited-cash", network: "Visa", name: "Unlimited Cash Rewards", issuer: "Bank of America",
      url: "https://www.bankofamerica.com/credit-cards/products/unlimited-cash-back-credit-card/",
      colors: ["#7f1d1d", "#dc2626"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 250, unit: "usd", spend: 1000, months: 3 },
      offerNote: "Issuer page advertises $250; offers may vary.",
      earn: { other: 1.5 },
      earnNote: "1.5% on everything. Eligible BofA Rewards members earn 10%–75% more, up to 2.62%.",
      credits: [], perks: [], ftf: true, introApr: 15,
      bestFor: ["Simple 1.5% back with a long 0% intro APR", "Bank of America customers with BofA Rewards, who earn up to 2.62%"],
      notFor: ["Maximizing rewards without BofA Rewards: 2% cards earn more"],
    },
    {
      id: "fidelity-rewards", network: "Visa", name: "Fidelity Rewards Visa Signature", issuer: "Fidelity",
      url: "https://www.fidelity.com/spend-save/visa-signature-card",
      colors: ["#14532d", "#3f9c35"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 150, unit: "usd", spend: 1000, months: 3 },
      offerNote: "The main Fidelity card page does not display a welcome bonus; $150 offer is channel-dependent and was not reconfirmed in this review.",
      earn: { other: 2 },
      earnNote: "2 points per $1, worth 2% when deposited into an eligible Fidelity account (brokerage, IRA, HSA, 529 or Cash Management). Points taken any other way are worth less.",
      credits: [], perks: ["global_entry"], ftf: false, introApr: 0,
      bestFor: ["Flat 2% that goes straight into savings or investments", "Travel abroad: no foreign transaction fee"],
      notFor: ["People who don't want a Fidelity account"],
    },
    {
      id: "robinhood-gold-card", network: "Visa", name: "Robinhood Gold Card", issuer: "Robinhood",
      url: "https://robinhood.com/creditcard/",
      colors: ["#3f2d0c", "#c9a227"], annualFee: 50, cardAnnualFee: 0, requiredMembershipFee: 50, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 0, unit: "usd" },
      offerNote: "The card has no annual fee of its own, but needs a Robinhood Gold membership ($50/yr), which we count as the fee. It's invite-only: you join a waitlist in the Robinhood app.",
      earn: { other: 3 },
      earnNote: "3% on eligible purchases; 5% on travel booked through Robinhood's travel portal. Issued by Coastal Community Bank.",
      credits: [], perks: [], ftf: true, introApr: 0,
      bestFor: ["3% on eligible purchases", "Robinhood users who already pay for Gold"],
      notFor: ["Getting it quickly: there's a waitlist", "Use abroad (3% foreign transaction fee on accounts opened since July 2026)"],
    },
    {
      id: "discover-it-miles", network: "Discover", name: "Discover it Miles", issuer: "Discover",
      url: "https://www.discover.com/credit-cards/travel/",
      colors: ["#1e3a5f", "#f97316"], annualFee: 0, creditTier: "good", rewardType: "cashback", pointValue: 1,
      bonus: { amount: 1, unit: "match", spend: 0, months: 12, label: "Miles Match" },
      offerNote: "Discover matches all the miles you earn in your first year; we estimate it from your spending.",
      earn: { other: 1.5 },
      earnNote: "1.5 miles per $1 on everything, worth 1¢ each as a statement credit for travel or as cash.",
      credits: [], perks: [], ftf: false, introApr: 15,
      bestFor: ["Effectively 3% back in year one (Miles Match)", "Travel abroad: no foreign transaction fee"],
      notFor: ["Long-term value: 1.5x after the first year", "Places that don't take Discover, including many abroad"],
    },
    {
      id: "hilton-aspire", network: "Amex", name: "Hilton Honors Aspire", issuer: "American Express",
      url: "https://www.americanexpress.com/us/credit-cards/card/hilton-honors-aspire/",
      colors: ["#1c1917", "#78716c"], annualFee: 550, creditTier: "excellent", rewardType: "hotel", pointValue: 0.5,
      bonus: { amount: 200000, unit: "points", spend: 6000, months: 6 },
      offerNote: "Offer ends Jan 13, 2027. Amex calls it its best Hilton points offer yet.",
      earn: { airfare: 7, dining: 7, other: 3 },
      earnNote: "14x at Hilton; 7x on flights booked directly with airlines or Amex Travel, car rentals booked directly, and U.S. restaurants; 3x on everything else. Generic hotel estimates use the base rate. Includes a Free Night Reward in the first membership year and each renewal. A Free Night Reward after $30,000 of spending in a calendar year, and another after $60,000.",
      credits: [
        cr("hotel", 400, "Hilton resort credit", "$200 twice a year at participating Hilton Resorts", 200),
        cr("airline", 200, "Flight credit", "$50 each quarter on flight purchases", 140),
        cr("other", 219, "CLEAR+ credit", "Covers a CLEAR+ membership", 80),
      ],
      perks: ["elite_status", "free_night", "cell_protection", "purchase_protection"], ftf: false, introApr: 0,
      bestFor: ["Hilton Diamond status without the stays", "Hilton loyalists who'll use the resort and flight credits"],
      notFor: ["Anyone who doesn't stay at Hilton: the fee is $550"],
    },
  ];

  /*
   * Offer watch: changes to welcome offers and key terms, newest first. Add entries whenever offers
   * are re-checked. kind: "up" (better offer), "down" (worse), "easier"/"harder" (spending
   * requirement), "new" (card added to CardCove). was/now are short, human-readable terms.
   */
  const OFFER_LOG = [
    { date: "Dec 1, 2026", id: "southwest-plus", kind: "up", was: "50,000 points", now: "80,000 points after $1,000 in 3 months" },
    { date: "Dec 1, 2026", id: "hilton-aspire", kind: "up", was: "175,000 points", now: "200,000 points after $6,000 in 6 months, until Jan 13, 2027" },
    { date: "Dec 1, 2026", id: "capital-one-venture", kind: "up", was: "75,000 miles", now: "75,000 miles + $300 travel credit after $4,000 in 3 months" },
    { date: "Dec 1, 2026", id: "discover-it-cash-back", kind: "up", was: "Cashback Match", now: "$200 after $500 in 3 months + Cashback Match" },
    { date: "Dec 1, 2026", id: "united-explorer", kind: "up", was: "60,000 miles", now: "70,000 miles after $3,000 in 3 months" },
    { date: "Dec 1, 2026", id: "hilton-surpass", kind: "up", was: "130,000 points", now: "130,000 points + a free night after $3,000 in 6 months" },
    { date: "Dec 1, 2026", id: "hilton-honors", kind: "up", was: "70,000 points", now: "70,000 points + a free night after $2,000 in 6 months" },
    { date: "Dec 1, 2026", id: "fidelity-rewards", kind: "up", was: "No bonus", now: "$150 after $1,000 in 90 days (through Fidelity's offer page)" },
    { date: "Dec 1, 2026", id: "prime-visa", kind: "up", was: "$150 gift card", now: "$200 Amazon gift card on approval" },
    { date: "Dec 1, 2026", id: "delta-gold", kind: "easier", was: "After $3,000 in 6 months", now: "Up to 80,000 miles after $2,000 in 6 months" },
    { date: "Dec 1, 2026", id: "amex-platinum", kind: "harder", was: "After $8,000 in 6 months", now: "Up to 175,000 points after $12,000 in 6 months" },
    { date: "Dec 1, 2026", id: "amex-gold", kind: "harder", was: "After $6,000 in 6 months", now: "Up to 100,000 points after $8,000 in 6 months" },
    { date: "Dec 1, 2026", id: "aa-platinum-select", kind: "down", was: "75,000 miles after $3,500 in 4 months", now: "50,000 miles after $2,500 in 3 months" },
    { date: "Dec 1, 2026", id: "world-of-hyatt", kind: "down", was: "60,000 points", now: "4 free nights at Category 1–4 hotels after $5,000 in 3 months" },
    { date: "Dec 1, 2026", id: "wells-fargo-active-cash", kind: "down", was: "$200", now: "$100 after $500 in 3 months" },
    { date: "Dec 1, 2026", id: "amex-blue-cash-everyday", kind: "down", was: "$200", now: "$150 after $2,000 in 6 months" },
    { date: "Nov 30, 2026", id: "citi-strata", kind: "new", was: "", now: "20,000 points after $1,000 in 3 months" },
    { date: "Nov 30, 2026", id: "us-bank-altitude-go", kind: "new", was: "", now: "20,000 points after $1,000 in 90 days" },
    { date: "Nov 30, 2026", id: "us-bank-cash-plus", kind: "new", was: "", now: "$200 after $1,000 in 90 days" },
    { date: "Nov 30, 2026", id: "bofa-unlimited-cash", kind: "new", was: "", now: "$200 after $1,000 in 90 days" },
    { date: "Nov 30, 2026", id: "robinhood-gold-card", kind: "new", was: "", now: "No bonus; 3% back on everything" },
    { date: "Nov 30, 2026", id: "discover-it-miles", kind: "new", was: "", now: "Miles Match in your first year" },
  ];

  // Monthly spend used when the visitor hasn't told us theirs.
  const DEFAULT_SPEND = { dining: 300, groceries: 500, hotels: 80, airfare: 100, gas: 150, streaming: 40, other: 900 };

  const usd = (n) => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");

  function bonusValue(c, spend = DEFAULT_SPEND) {
    if (c.bonus.unit === "match") return yearlyRewards(c, spend) + (bonusReachable(c, spend) ? (c.bonus.matchExtra || 0) : 0);
    if (c.bonus.value != null) return c.bonus.value;
    if (!c.bonus.amount) return 0;
    return c.bonus.unit === "usd" ? c.bonus.amount : (c.bonus.amount * c.pointValue) / 100;
  }
  function bonusLabel(c) {
    if (c.bonus.label) return c.bonus.label;
    if (!c.bonus.amount) return "None";
    return c.bonus.unit === "usd" ? usd(c.bonus.amount) : c.bonus.amount.toLocaleString("en-US") + " " + c.bonus.unit;
  }
  function bonusSentence(c) {
    if (!c.bonus.amount) return "No sign-up bonus";
    return `Earn ${bonusLabel(c)}${c.bonus.unit === "usd" ? "" : ` (≈${usd(bonusValue(c))})`} ${bonusTerms(c)}`;
  }
  // "after spending $4,000 in 3 months", or "in your first year" for bonuses with no spending requirement.
  function bonusTerms(c, short = false) {
    if (!c.bonus.amount) return "";
    if (c.bonus.when) return c.bonus.when;
    if (!c.bonus.spend) return "in your first year";
    return short ? `after ${usd(c.bonus.spend)} in ${c.bonus.months} mo` : `after spending ${usd(c.bonus.spend)} in ${c.bonus.months} months`;
  }
  // Can this spending earn the bonus? (monthly total × the offer's months ≥ required spend)
  const monthlyTotal = (spend = DEFAULT_SPEND) => Object.values(spend).reduce((a, b) => a + (b || 0), 0);
  function bonusReachable(c, spend = DEFAULT_SPEND) {
    if (!c.bonus.spend || !c.bonus.months) return true;
    return monthlyTotal(spend) * c.bonus.months >= c.bonus.spend;
  }
  // Is the bonus counted in year one? Cashback/Miles Match always pays (it doubles what you earn);
  // other bonuses need the spending requirement met in time.
  const bonusCounts = (c, spend = DEFAULT_SPEND) => c.bonus.unit === "match" || bonusReachable(c, spend);
  const firstYearBonus = (c, spend = DEFAULT_SPEND) => (bonusCounts(c, spend) ? bonusValue(c, spend) : 0);
  // Monthly spending needed to earn the bonus in time.
  const bonusMonthly = (c) => (c.bonus.spend && c.bonus.months ? Math.ceil(c.bonus.spend / c.bonus.months) : 0);
  function rate(c, cat) {
    return c.earn[cat] ?? c.earn.other ?? 1;
  }
  // The rate in year one can be higher (`firstYearEarn`, e.g. 6% instead of 3%).
  const earnRate = (c, cat, firstYear = false) => (firstYear ? c.firstYearEarn?.[cat] : undefined) ?? rate(c, cat);
  // "0% for 15 months", "0% on balance transfers for 18 months", or "" when there's no intro APR.
  function introAprText(c, short = false) {
    const p = c.introApr, b = c.balanceTransferApr;
    if (short) return p ? `0% · ${p} mo` : b ? `0% BT · ${b} mo` : "";
    if (p && b && b !== p) return `0% for ${p} months on purchases, ${b} on balance transfers`;
    if (p) return `0% for ${p} months`;
    return b ? `0% on balance transfers for ${b} months` : "";
  }
  // Notes to show with the offer: conflicting/variable terms, then who the shown offer is for.
  const offerNotes = (c) => [c.offerNote, c.eligibilityNote].filter(Boolean);
  function rateLabel(c, cat) {
    const r = rate(c, cat);
    if (!r) return "—";
    return c.rewardType === "cashback" ? r + "%" : r + "x";
  }
  // Realistic yearly value of the card's credits (not the advertised face value).
  function creditsValue(c, spend = DEFAULT_SPEND, firstYear = false) {
    return c.credits.reduce((s, x) => s + (x.excluded || (firstYear && x.renewalOnly) ? 0 : x.value), 0);
  }
  function creditsFace(c) {
    return c.credits.reduce((s, x) => s + x.amount, 0);
  }
  // Shared annual limits assume steady monthly spending; allocate higher rates first.
  function yearlyRewards(c, spend = DEFAULT_SPEND, firstYear = false) {
    let cents = 0;
    const groups = (c.sharedCaps || []).map(g => ({ ...g, remaining: g.limit }));
    const earn = (cat) => earnRate(c, cat, firstYear);
    const cats = Object.keys(CATEGORIES).sort((a,b) => earn(b)-earn(a));
    for (const cat of cats) {
      const yearly = Math.max(0, spend[cat] || 0) * 12;
      const group = groups.find(g => g.categories.includes(cat));
      const cap = Math.min(c.caps?.[cat] ?? Infinity, group?.remaining ?? Infinity);
      const capped = Math.min(yearly, cap);
      if (group) group.remaining -= capped;
      cents += (capped * earn(cat) + (yearly - capped) * (c.capRate ?? 1)) * c.pointValue;
    }
    return cents / 100;
  }
  function firstYearFee(c) {
    return c.firstYearFee ?? c.annualFee;
  }
  function firstYearValue(c, spend = DEFAULT_SPEND) {
    return firstYearBonus(c, spend) + yearlyRewards(c, spend, true) + creditsValue(c, spend, true) - firstYearFee(c);
  }
  function ongoingValue(c, spend) {
    return yearlyRewards(c, spend) + creditsValue(c, spend) - c.annualFee;
  }
  function topEarn(c, n = 3) {
    return Object.entries(c.earn)
      .filter(([k]) => k !== "other")
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k]) => `${rateLabel(c, k)} ${CATEGORIES[k].label.toLowerCase()}`)
      .concat(rate(c, "other") ? `${rateLabel(c, "other")} everything else` : "No rewards")
      .slice(0, n);
  }

  const MATCHERS = {
    signup_bonus: (c) => bonusValue(c) >= 200,
    hotel_credit: (c) => c.credits.some((x) => x.type === "hotel") || c.perks.includes("free_night"),
    travel_points: (c) => c.rewardType !== "cashback",
    airline_perks: (c) => c.rewardType === "airline" || c.credits.some((x) => x.type === "airline") || c.perks.includes("free_bag"),
    lounge: (c) => c.perks.includes("lounge"),
    cash_back: (c) => c.rewardType === "cashback" && rate(c, "other") > 0,
    dining_groceries: (c) => rate(c, "dining") * c.pointValue >= 3 || rate(c, "groceries") * c.pointValue >= 3,
    no_annual_fee: (c) => c.annualFee === 0,
    intro_apr: (c) => c.introApr >= 12,
    no_ftf: (c) => !c.ftf,
    build_credit: (c) => c.creditTier === "fair",
  };
  const matches = (c, key) => MATCHERS[key](c);

  // Lowercase a label's first letter for use mid-sentence, keeping brand names ("Uber Cash", "The Edit") intact.
  const BRANDS = /^(Bilt|Uber|Resy|Dunkin|StubHub|The Edit|Hilton|Delta|United|Capital One|CLEAR|Marriott|Hyatt|Chase)/;
  const midSentence = (s) => (BRANDS.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

  // Short, human highlight lines for a card; benefits the visitor asked for come first.
  function highlights(c, wanted = []) {
    const lines = {
      signup_bonus: bonusValue(c) ? `${usd(bonusValue(c))} sign-up bonus value` : null,
      hotel_credit: c.credits.filter((x) => x.type === "hotel").map((x) => `${usd(x.amount)} ${midSentence(x.label)}`)[0] || (c.perks.includes("free_night") ? "Free hotel night every year" : null),
      airline_perks: c.perks.includes("free_bag") ? "First checked bag free" : null,
      lounge: c.perks.includes("lounge") ? "Airport lounge access" : null,
      intro_apr: c.introApr ? `0% intro APR for ${c.introApr} months` : c.balanceTransferApr ? `0% intro APR on balance transfers for ${c.balanceTransferApr} months` : null,
      no_ftf: !c.ftf ? "No foreign transaction fees" : null,
      no_annual_fee: c.annualFee === 0 ? "No annual fee, ever" : c.firstYearFee === 0 ? "$0 annual fee the first year" : null,
      build_credit: c.secured ? `Secured card: ${c.secured}` : null,
      dining_groceries: MATCHERS.dining_groceries(c) ? `${rateLabel(c, "dining")} dining · ${rateLabel(c, "groceries")} groceries` : null,
    };
    const order = [...wanted, ...Object.keys(lines)];
    const out = [];
    for (const k of order) if (lines[k] && !out.includes(lines[k])) out.push(lines[k]);
    for (const x of c.credits) {
      const l = `${usd(x.amount)} ${midSentence(x.label)}`;
      if (!out.includes(l)) out.push(l);
    }
    return out;
  }

  /* ======================================================================
   * Wallet engine: several cards used together.
   * ====================================================================== */

  // Spending profiles used across the site (calculator presets, card pages, rankings).
  const PROFILES = {
    Light: { dining: 100, groceries: 250, hotels: 0, airfare: 0, gas: 80, streaming: 20, other: 400 },
    Typical: DEFAULT_SPEND,
    Foodie: { dining: 700, groceries: 800, hotels: 50, airfare: 50, gas: 120, streaming: 40, other: 700 },
    Traveler: { dining: 450, groceries: 400, hotels: 450, airfare: 450, gas: 100, streaming: 30, other: 1200 },
    "Big spender": { dining: 900, groceries: 900, hotels: 400, airfare: 400, gas: 250, streaming: 60, other: 4000 },
  };

  /*
   * Points programs where a no-fee "feeder" card's rewards can be moved to a "hub" card and
   * redeemed at the hub's value (e.g. Freedom Unlimited's 1.5% becomes 1.5 Chase points, worth
   * ≈2.25¢ once you also hold a Sapphire). Combining is allowed by each issuer's program terms;
   * the wording stays hedged because issuers can change them.
   */
  const POOLS = {
    chase: {
      name: "Chase Ultimate Rewards",
      hubs: ["chase-sapphire-preferred", "chase-sapphire-reserve", "chase-ink-preferred"],
      feeders: ["chase-freedom-unlimited", "chase-freedom-flex", "chase-ink-cash", "chase-ink-unlimited"],
      how: "Chase lets you move the points your Freedom and Ink Cash/Unlimited cards earn onto a Sapphire or Ink Preferred card, where they're worth more.",
    },
    citi: {
      name: "Citi ThankYou",
      hubs: ["citi-strata-premier"],
      feeders: ["citi-double-cash", "citi-strata"],
      how: "Double Cash and Strata Card earn ThankYou points; combined onto a Strata Premier they can go to Citi's travel partners.",
    },
    capitalone: {
      name: "Capital One miles",
      hubs: ["capital-one-venture-x", "capital-one-venture", "capital-one-ventureone"],
      feeders: ["capital-one-quicksilver", "capital-one-savor"],
      how: "Capital One lets you move cash rewards from Quicksilver or Savor to a Venture card as miles.",
    },
  };
  const poolOf = (c) => Object.keys(POOLS).find((k) => POOLS[k].feeders.includes(c.id) || POOLS[k].hubs.includes(c.id));
  const isHub = (c) => { const p = poolOf(c); return !!p && POOLS[p].hubs.includes(c.id); };
  // Cents per point a card's rewards are worth inside this group of cards (pooling applied).
  function pooledValue(c, group) {
    const p = poolOf(c);
    if (!p || isHub(c)) return c.pointValue;
    const hubs = group.filter((x) => x !== c && POOLS[p].hubs.includes(x.id));
    return Math.max(c.pointValue, ...hubs.map((h) => h.pointValue));
  }
  // The hub that upgrades a feeder in this group, if any.
  function poolHub(c, group) {
    const p = poolOf(c);
    if (!p || isHub(c)) return null;
    return group.filter((x) => x !== c && POOLS[p].hubs.includes(x.id)).sort((a, b) => b.pointValue - a.pointValue)[0] || null;
  }

  /*
   * Yearly rewards for a group of cards used together: each dollar goes to whichever card earns
   * the most for it, and when a card's category cap runs out the rest moves to the next-best card.
   * Returns { total, cats: { [cat]: [{ card, spend, cents }] }, byCard: Map(card → dollars) }.
   */
  function walletRewards(group, spend = DEFAULT_SPEND, firstYear = false) {
    const cats = {};
    const remainingCaps = new Map(group.map(c => [c, (c.sharedCaps || []).map(g => ({...g, remaining: g.limit}))]));
    const byCard = new Map(group.map((c) => [c, 0]));
    let total = 0;
    for (const cat of Object.keys(CATEGORIES)) {
      let left = (spend[cat] || 0) * 12;
      const tiers = [];
      for (const c of group) {
        const pv = pooledValue(c, group);
        const cap = c.caps?.[cat] ?? c.sharedCaps?.find(g => g.categories.includes(cat))?.limit;
        tiers.push({ c, cents: earnRate(c, cat, firstYear) * pv, cap: cap ?? Infinity, shared: remainingCaps.get(c).find(g => g.categories.includes(cat)) });
        if (cap != null) tiers.push({ c, cents: (c.capRate ?? 1) * pv, cap: Infinity });
      }
      tiers.sort((a, b) => b.cents - a.cents);
      const used = [];
      for (const t of tiers) {
        if (left <= 0) break;
        const take = Math.min(left, t.cap, t.shared?.remaining ?? Infinity);
        if (take <= 0 || t.cents <= 0) continue;
        left -= take;
        if (t.shared) t.shared.remaining -= take;
        const dollars = (take * t.cents) / 100;
        total += dollars;
        byCard.set(t.c, byCard.get(t.c) + dollars);
        const prev = used.find((u) => u.card === t.c);
        if (prev) { prev.spend += take; prev.dollars += dollars; }
        else used.push({ card: t.c, spend: take, cents: t.cents, dollars });
      }
      cats[cat] = used;
    }
    return { total, cats, byCard };
  }
  const groupFees = (group) => group.reduce((s, c) => s + c.annualFee, 0);
  const groupCredits = (group, spend = DEFAULT_SPEND, firstYear = false) => group.reduce((s, c) => s + creditsValue(c, spend, firstYear), 0);
  // Value of holding a group of cards every year (no bonuses): rewards + credits − fees.
  function walletOngoing(group, spend = DEFAULT_SPEND) {
    return walletRewards(group, spend).total + groupCredits(group, spend) - groupFees(group);
  }
  // Bonuses this spending can reach, one card at a time (open them a few months apart).
  function walletBonuses(group, spend = DEFAULT_SPEND) {
    return group.reduce((s, c) => s + firstYearBonus(c, spend), 0);
  }
  function walletYear1(group, spend = DEFAULT_SPEND) {
    return walletBonuses(group, spend) + walletRewards(group, spend, true).total + groupCredits(group, spend, true) - group.reduce((s, c) => s + firstYearFee(c), 0);
  }

  /*
   * Best groups of `size` cards for this spending. `pool` = candidate cards, `keep` = cards the
   * person already has (always included, don't count toward `size`), `score(group)` = what to
   * maximize (default: yearly value after the bonus year). Small searches are exhaustive; bigger
   * ones first narrow the candidates to cards that are strong alone or best in some category.
   */
  function bestCombos({ pool, size, keep = [], spend = DEFAULT_SPEND, score, limit = 5, maxCandidates = 26 }) {
    score = score || ((g) => walletOngoing(g, spend));
    const keepIds = new Set(keep.map((c) => c.id));
    let cands = pool.filter((c) => !keepIds.has(c.id));
    if (!size || !cands.length) return [{ cards: [], group: keep, score: score(keep) }];
    const est = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
    if (est(cands.length, size) > 20000) {
      const solo = cands.map((c) => ({ c, v: score([...keep, c]) })).sort((a, b) => b.v - a.v);
      const pick = new Set(solo.slice(0, Math.ceil(maxCandidates * 0.6)).map((x) => x.c));
      for (const cat of Object.keys(CATEGORIES)) {
        cands.map((c) => ({ c, v: rate(c, cat) * bestPointValue(c) })).sort((a, b) => b.v - a.v).slice(0, 3).forEach((x) => pick.add(x.c));
      }
      // Hubs and feeders matter together, so keep the hubs of any feeder we picked.
      for (const c of [...pick]) { const p = poolOf(c); if (p) POOLS[p].hubs.forEach((h) => { const x = cands.find((y) => y.id === h); if (x) pick.add(x); }); }
      cands = [...pick].slice(0, maxCandidates + 8);
    }
    const out = [];
    const idx = [];
    const walk = (start) => {
      if (idx.length === size) {
        const cards = idx.map((i) => cands[i]);
        const group = [...keep, ...cards];
        out.push({ cards, group, score: score(group) });
        return;
      }
      for (let i = start; i < cands.length; i++) { idx.push(i); walk(i + 1); idx.pop(); }
    };
    walk(0);
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, limit);
  }
  // The most a card's points can be worth (its own value, or its best hub's when pooled).
  function bestPointValue(c) {
    const p = poolOf(c);
    if (!p || isHub(c)) return c.pointValue;
    return Math.max(c.pointValue, ...POOLS[p].hubs.map((h) => CARDS.find((x) => x.id === h)?.pointValue || 0));
  }

  // Spending scaled to a monthly total while keeping the same category mix.
  function scaleSpend(mix, monthly) {
    const t = monthlyTotal(mix) || 1;
    const out = {};
    for (const k of Object.keys(CATEGORIES)) out[k] = ((mix[k] || 0) * monthly) / t;
    return out;
  }
  // Best no-fee card (personal or business, matching `c`) for this spending, by yearly value.
  function bestNoFeeFor(spend, { business = false, except = null, pool = CARDS } = {}) {
    let best = null;
    for (const x of pool) {
      if (x.annualFee !== 0 || !!x.business !== business || x.id === except) continue;
      const v = ongoingValue(x, spend);
      if (!best || v > best.v) best = { c: x, v };
    }
    return best;
  }
  /*
   * The monthly spending (same mix as `mix`) at which a fee card starts beating the best no-fee
   * card every year. Returns 0 if it wins even at $0, null if it never does below $maxMonthly.
   */
  function breakEven(c, mix = DEFAULT_SPEND, { maxMonthly = 25000, pool = CARDS } = {}) {
    if (!c.annualFee) return 0;
    const gap = (m) => {
      const s = scaleSpend(mix, m);
      const nf = bestNoFeeFor(s, { business: !!c.business, except: c.id, pool });
      return ongoingValue(c, s) - (nf ? nf.v : 0);
    };
    if (gap(0) >= 0) return 0;
    let lo = 0, hi = null;
    for (let m = 250; m <= maxMonthly; m += 250) { if (gap(m) >= 0) { hi = m; break; } lo = m; }
    if (hi == null) return null;
    for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (gap(mid) >= 0) hi = mid; else lo = mid; }
    return hi;
  }
  // Rank of a card among comparable cards (personal vs business) for a spending profile.
  function rankFor(c, spend, key = "ongoing", pool = CARDS) {
    const f = key === "year1" ? firstYearValue : ongoingValue;
    const peers = pool.filter((x) => !!x.business === !!c.business);
    const mine = f(c, spend);
    return { rank: 1 + peers.filter((x) => f(x, spend) > mine).length, of: peers.length };
  }

  /*
   * Card art: a small illustration of the card in its colors (chip, issuer, name, network).
   * size: "xs" (table rows, chips), "sm", "md", "lg" (page heroes). Text scales with the card
   * (container query units), and light cards get dark ink.
   */
  const NETWORK_MARK = { Visa: "VISA", Mastercard: "mastercard", Amex: "AMEX", Discover: "DISCOVER", "Visa/Mastercard": "VISA" };
  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function cardArt(c, size = "sm", extra = "") {
    const light = (luminance(c.colors[0]) + luminance(c.colors[1])) / 2 > 0.32;
    const net = NETWORK_MARK[c.network] || "";
    const issuer = c.issuer === "Goldman Sachs" ? "Apple" : c.issuer;
    const words = size === "xs" ? "" : `<b class="ca-iss">${issuer}</b><span class="ca-name">${c.name}</span><span class="ca-net ${c.network === "Mastercard" ? "mc" : ""}">${c.network === "Mastercard" ? "<i></i><i></i>" : net}</span>`;
    return `<span class="cardart ${size} ${light ? "ink-dark" : ""} ${extra}" style="--c1:${c.colors[0]};--c2:${c.colors[1]}" aria-hidden="true"><i class="ca-chip"></i>${words}</span>`;
  }

  // Full display name ("Chase Sapphire Preferred", but "Delta SkyMiles Gold", not "American Express Delta…").
  const COBRANDS = ["Marriott", "Hilton", "World of Hyatt", "Delta", "United", "Discover", "Costco", "IHG", "Southwest", "Amazon", "Apple", "Bilt"];
  const fullName = (c) => (COBRANDS.some((b) => c.name.startsWith(b)) || c.name.startsWith(c.issuer) ? c.name : `${c.issuer} ${c.name}`);

  window.CC = {
    OFFER_LOG, PROFILES, POOLS, poolOf, isHub, pooledValue, poolHub, walletRewards, walletOngoing, walletBonuses, walletYear1, groupFees, groupCredits,
    bestCombos, scaleSpend, bestNoFeeFor, breakEven, rankFor, fullName, cardArt,
    AS_OF, ICONS, icon, CATEGORIES, BENEFITS, PERKS, CREDIT_TIERS, REWARD_TYPES, CARDS, DEFAULT_SPEND,
    usd, bonusValue, bonusReachable, bonusCounts, firstYearBonus, earnRate, introAprText, offerNotes, bonusMonthly, monthlyTotal, bonusLabel, bonusSentence, bonusTerms, rate, rateLabel, creditsValue, creditsFace, firstYearFee,
    midSentence, yearlyRewards, firstYearValue, ongoingValue, topEarn, matches, highlights,
    issuerUrl: (c) => c.url || ISSUER_URLS[c.issuer],
    issuerRule: (c) => ISSUER_RULES[c.issuer],
    networkNote: (c) => NETWORK_NOTES[c.network],
    byId: (id) => CARDS.find((c) => c.id === id),
    checkedOn: (c) => c.checked || AS_OF,
  };
})();
