(function () {
  const { CARDS, BENEFITS, CATEGORIES, PERKS, CREDIT_TIERS, REWARD_TYPES, DEFAULT_SPEND, usd } = CC;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CATS = Object.keys(CATEGORIES);

  const PRESETS = CC.PROFILES;

  const DEFAULTS = {
    spend: { ...DEFAULT_SPEND }, must: [], maxFee: 900, credit: "excellent", horizon: 1,
    wallet: [], n524: 0, hide524: false, biz: true, superstore: 0, abroad: 0, pv: "typical", creditMode: "realistic",
  };
  const state = {
    ...DEFAULTS, spend: { ...DEFAULTS.spend },
    q: "", sort: { key: "net", dir: -1 }, open: null, selected: [], diffOnly: false, dockMin: false,
  };

  // ---------- persistence: shareable URL first, then this browser's last setup ----------
  const SHARE_KEYS = { m: "must", f: "maxFee", cr: "credit", h: "horizon", w: "wallet", n: "n524", x: "hide524", b: "biz", g: "superstore", a: "abroad", pv: "pv", cm: "creditMode" };
  const LISTS = ["must", "wallet"];
  function toHash() {
    const p = new URLSearchParams();
    p.set("s", CATS.map((k) => state.spend[k] || 0).join("."));
    for (const [short, key] of Object.entries(SHARE_KEYS)) {
      const v = state[key], d = DEFAULTS[key];
      if (LISTS.includes(key) ? v.length : v !== d) p.set(short, LISTS.includes(key) ? v.join(",") : v);
    }
    return "#" + p.toString();
  }
  function fromHash(h) {
    const p = new URLSearchParams(h.replace(/^#/, ""));
    if (!p.has("s")) return false;
    p.get("s").split(".").forEach((v, i) => { if (CATS[i]) state.spend[CATS[i]] = Math.max(0, +v || 0); });
    for (const [short, key] of Object.entries(SHARE_KEYS)) {
      if (!p.has(short)) continue;
      const v = p.get(short);
      const d = DEFAULTS[key];
      state[key] = LISTS.includes(key) ? v.split(",").filter(Boolean) : typeof d === "number" ? +v || 0 : typeof d === "boolean" ? v === "true" : v;
    }
    return true;
  }
  if (!fromHash(location.hash)) {
    try {
      const saved = JSON.parse(localStorage.getItem("cc-c-state") || "{}");
      Object.assign(state, saved, { open: null, q: "" });
      state.spend = { ...DEFAULTS.spend, ...saved.spend };
    } catch (e) {}
  }
  state.wallet = state.wallet.filter(CC.byId);
  if (!["cash", "typical", "optimistic"].includes(state.pv)) state.pv = "typical";
  if (!["none", "realistic", "full"].includes(state.creditMode)) state.creditMode = "realistic";

  function persist() {
    try {
      const keep = {};
      for (const k of [...Object.keys(DEFAULTS), "sort", "selected"]) keep[k] = state[k];
      localStorage.setItem("cc-c-state", JSON.stringify(keep));
    } catch (e) {}
    try { history.replaceState(null, "", toHash()); } catch (e) {}
  }

  // ---------- math ----------
  // Card copy with the visitor's point-valuation and credit-counting assumptions applied.
  function adjust(c) {
    let f = 1;
    if (c.rewardType !== "cashback") {
      if (state.pv === "cash") f = (c.rewardType === "points" ? 1 : c.pointValue * 0.6) / c.pointValue;
      if (state.pv === "optimistic") f = 1.35;
    }
    const credits = c.credits.map((x) => ({ ...x, value: x.excluded || state.creditMode === "none" ? 0 : state.creditMode === "full" ? x.amount : x.value }));
    const bonus = c.bonus.value != null ? { ...c.bonus, value: c.bonus.value * f } : c.bonus;
    return { ...c, pointValue: c.pointValue * f, credits, bonus };
  }
  function effSpend() {
    const s = { ...state.spend };
    const moved = (s.groceries * state.superstore) / 100;
    s.groceries -= moved;
    s.other += moved;
    return s;
  }
  const ftfPct = (c) => (c.ftf ? parseFloat(c.ftfRate || "3") / 100 : 0);
  // Rewards earned abroad minus foreign transaction fees.
  const abroadNet = (a) => state.abroad * ((CC.rate(a, "other") * a.pointValue) / 100 - ftfPct(a));

  // Yearly rewards per category for cards used together (best card for each dollar, caps and
  // points pooling applied — e.g. Freedom Unlimited's points are worth more next to a Sapphire).
  function groupCats(group, sp, firstYear = false) {
    const r = CC.walletRewards(group, sp, firstYear);
    const out = { total: r.total };
    for (const k of CATS) out[k] = r.cats[k].reduce((s, u) => s + u.dollars, 0);
    return out;
  }
  // What the cards the visitor already has earn on this spending.
  function walletBaseline(sp) {
    const cards = state.wallet.map(CC.byId).map(adjust);
    const best = groupCats(cards, sp);
    best.abroad = cards.length ? Math.max(...cards.map(abroadNet)) : 0;
    best.total += best.abroad;
    return { cards, best };
  }

  let ctx; // per-render: effective spend, wallet baseline, best no-fee card
  function calc(c) {
    const a = adjust(c);
    const H = state.horizon;
    const hasWallet = ctx.wallet.cards.length > 0;
    const perCat = {};
    const group = hasWallet ? [...ctx.wallet.cards, a] : [a];
    // What this card adds per category (over the visitor's own cards, if any).
    const added = (g) => {
      let sum = 0;
      for (const k of CATS) {
        perCat[k] = hasWallet ? Math.max(0, g[k] - ctx.wallet.best[k]) : g[k];
        sum += perCat[k];
      }
      return sum;
    };
    // Year one first (higher intro rates, if any), then the ongoing rates shown per category.
    const rewards1 = a.firstYearEarn ? added(groupCats(group, ctx.sp, true)) : null;
    let rewards = added(groupCats(group, ctx.sp));
    const ab = abroadNet(a);
    const abAdded = hasWallet ? Math.max(0, ab - ctx.wallet.best.abroad) : ab;
    rewards += abAdded;
    const yr1Rewards = rewards1 == null ? rewards : rewards1 + abAdded;
    // Match bonuses (Discover) double what you earn, so they follow your spending.
    const counts = CC.bonusCounts(c, ctx.sp);
    const bonusFull = CC.bonusValue(a, ctx.sp);
    const bonus = counts ? bonusFull : 0, fee = c.annualFee;
    const credits = CC.creditsValue(a, ctx.sp), credits1 = CC.creditsValue(a, ctx.sp, true);
    const feeTotal = CC.firstYearFee(c) + (H - 1) * fee;
    const ongoing = rewards + credits - fee;
    const rewardsH = yr1Rewards + (H - 1) * rewards, creditsH = credits1 + (H - 1) * credits;
    return {
      c, a, perCat, bonus, bonusFull, rewards, credits, fee, feeTotal, ongoing, rewardsH, creditsH,
      net: bonus + rewardsH + creditsH - feeTotal,
      pos: bonus + Math.max(0, rewardsH + creditsH),
      blocked524: likely524(c),
      missedBonus: !counts && bonusFull > 0,
    };
  }
  const likely524 = (c) => c.issuer === "Chase" && state.n524 >= 5;
  const tierOk = { excellent: ["fair", "good", "excellent"], good: ["fair", "good"], fair: ["fair"] };
  function visible(c) {
    if (state.wallet.includes(c.id)) return false;
    if (state.hide524 && likely524(c)) return false;
    if (!state.biz && c.business) return false;
    if (c.annualFee > state.maxFee) return false;
    if (!tierOk[state.credit].includes(c.creditTier)) return false;
    if (!state.must.every((k) => CC.matches(c, k))) return false;
    if (state.q) {
      const hay = [c.name, c.issuer, c.network, REWARD_TYPES[c.rewardType], ...c.perks.map((p) => PERKS[p]), ...CC.highlights(c)].join(" ").toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    return true;
  }
  function buildCtx() {
    ctx = { sp: effSpend(), wallet: walletBaseline(effSpend()) };
    // Best no-fee card for this spending: the yardstick for "is the fee worth it?".
    // Personal cards are compared with personal cards, business cards with business cards.
    const best = (biz) => CARDS.filter((c) => c.annualFee === 0 && !!c.business === biz && !state.wallet.includes(c.id))
      .map(calc).sort((x, y) => y.ongoing - x.ongoing)[0];
    ctx.noFee = best(false);
    ctx.noFeeBiz = best(true);
  }

  // ---------- panel ----------
  function buildPanel() {
    $("#presets").innerHTML = Object.keys(PRESETS).map((k) => `<button data-p="${k}">${k}</button>`).join("");
    $("#sliders").innerHTML = Object.entries(CATEGORIES).map(([k, cat]) => `
      <div class="slider">
        <span class="ic">${CC.icon(cat.icon)}</span>
        <span class="lbl">${cat.label}</span>
        <input type="range" min="0" max="${k === "other" ? 5000 : 1500}" step="10" data-cat="${k}" aria-label="${cat.label} per month" />
        <input type="number" min="0" step="10" data-num="${k}" aria-label="${cat.label} dollars per month" />
      </div>`).join("");
    $("#facets").innerHTML = Object.entries(BENEFITS).map(([k, b]) => `<button class="facet" data-m="${k}" aria-pressed="false">${b.label}</button>`).join("");

    $("#presets").addEventListener("click", (e) => {
      const p = e.target.dataset.p;
      if (!p) return;
      state.spend = { ...PRESETS[p] };
      syncPanel(); render();
    });
    $("#sliders").addEventListener("input", (e) => {
      const k = e.target.dataset.cat || e.target.dataset.num;
      if (!k) return;
      state.spend[k] = Math.max(0, +e.target.value || 0);
      syncPanel(e.target); render();
    });
    $("#facets").addEventListener("click", (e) => {
      const k = e.target.dataset.m;
      if (!k) return;
      state.must = state.must.includes(k) ? state.must.filter((x) => x !== k) : [...state.must, k];
      syncPanel(); render();
    });
    $("#wallet-add").onchange = (e) => { if (e.target.value) addWallet(e.target.value); };
    $("#wallet").addEventListener("click", (e) => {
      const b = e.target.closest("[data-w]");
      if (b) { state.wallet = state.wallet.filter((x) => x !== b.dataset.w); syncPanel(); render(); }
    });
    $("#clear-wallet").onclick = () => { state.wallet = []; syncPanel(); render(); };
    $("#clear-must").onclick = () => { state.must = []; syncPanel(); render(); };
    const num = (id, key) => ($(id).oninput = (e) => { state[key] = Math.max(0, +e.target.value || 0); syncPanel(e.target); render(); });
    num("#n524", "n524");
    num("#abroad", "abroad");
    num("#superstore", "superstore");
    num("#fee", "maxFee");
    $("#hide524").onchange = (e) => { state.hide524 = e.target.checked; render(); };
    $("#biz").onchange = (e) => { state.biz = e.target.checked; render(); };
    $("#credit").onchange = (e) => { state.credit = e.target.value; render(); };
    $("#horizon").onchange = (e) => { state.horizon = +e.target.value; render(); };
    $("#pv").onchange = (e) => { state.pv = e.target.value; render(); };
    $("#creditmode").onchange = (e) => { state.creditMode = e.target.value; render(); };
    $("#q").oninput = (e) => { state.q = e.target.value.trim(); render(); };
    $("#toggle-panel").onclick = () => setPanel(!$("#panel").classList.contains("open"));
    $("#scrim").onclick = () => setPanel(false);
    $("#setbar").onclick = () => setPanel(true);
    $("#panel-done").onclick = () => setPanel(false);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setPanel(false); });
    $("#share").onclick = share;
  }
  // Plain-language list of everything the visitor has changed from the defaults.
  function activeSettings() {
    const out = [];
    const must = state.must.map((k) => BENEFITS[k].label);
    if (must.length) out.push(must.length > 2 ? `${must.slice(0, 2).join(", ")} +${must.length - 2}` : must.join(", "));
    if (state.maxFee < 900) out.push(state.maxFee ? `Fee ≤ ${usd(state.maxFee)}` : "No annual fee");
    if (state.credit !== "excellent") out.push(`${CREDIT_TIERS[state.credit]} credit`);
    if (state.horizon > 1) out.push(`${state.horizon}-year view`);
    if (state.wallet.length) out.push(`${state.wallet.length} card${state.wallet.length > 1 ? "s" : ""} I have`);
    if (!state.biz) out.push("Personal cards only");
    if (state.n524) out.push(`${state.n524} new cards / 24 mo`);
    if (state.superstore) out.push(`${state.superstore}% groceries at superstores`);
    if (state.abroad) out.push(`${usd(state.abroad)}/yr abroad`);
    if (state.pv !== "typical") out.push(state.pv === "cash" ? "Points ≈1¢" : "Points ≈2¢");
    if (state.creditMode !== "realistic") out.push(state.creditMode === "none" ? "Credits ignored" : "Credits at full value");
    return out;
  }
  function renderSetbar() {
    const total = Object.values(state.spend).reduce((a, b) => a + b, 0);
    const preset = Object.keys(PRESETS).find((k) => JSON.stringify(PRESETS[k]) === JSON.stringify(state.spend));
    const tags = activeSettings();
    $("#setbar").innerHTML = `
      <span class="sb-main">Based on <b>${usd(total)}/mo</b> spending${preset ? ` <span class="sb-preset">(${preset})</span>` : ""}</span>
      <span class="sb-tags">${tags.length ? tags.map((t) => `<i>${esc(t)}</i>`).join("") : `<i class="none">No filters</i>`}</span>
      <span class="sb-edit">Edit</span>`;
    const badge = $("#filter-badge");
    badge.hidden = !tags.length;
    badge.textContent = tags.length;
  }

  // Phone/tablet: the settings panel slides over the table.
  function setPanel(open) {
    $("#panel").classList.toggle("open", open);
    document.body.classList.toggle("panel-open", open);
    $("#toggle-panel").setAttribute("aria-expanded", open);
  }
  function addWallet(id) {
    if (!state.wallet.includes(id)) state.wallet.push(id);
    state.selected = state.selected.filter((x) => x !== id);
    if (state.open === id) state.open = null;
    syncPanel(); render();
  }
  function syncPanel(skip) {
    document.querySelectorAll("[data-cat],[data-num]").forEach((el) => {
      if (el !== skip) el.value = state.spend[el.dataset.cat || el.dataset.num];
    });
    fillRanges();
    const total = Object.values(state.spend).reduce((a, b) => a + b, 0);
    $("#total").textContent = usd(total) + "/mo";
    document.querySelectorAll("[data-p]").forEach((b) => b.classList.toggle("on", JSON.stringify(PRESETS[b.dataset.p]) === JSON.stringify(state.spend)));
    document.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", state.must.includes(b.dataset.m)));
    $("#wallet-add").innerHTML = `<option value="">+ Add a card you have…</option>` +
      CARDS.filter((c) => !state.wallet.includes(c.id)).map((c) => `<option value="${c.id}">${esc(c.issuer)} ${esc(c.name)}</option>`).join("");
    $("#wallet").innerHTML = state.wallet.map(CC.byId).map((c) => `<button data-w="${c.id}" title="Remove">${esc(c.name)} ${CC.icon("x")}</button>`).join("");
    $("#wallet-hint").hidden = state.wallet.length > 0;
    $("#clear-wallet").hidden = !state.wallet.length;
    $("#wallet-count").textContent = state.wallet.length ? `${state.wallet.length} added` : "optional";
    for (const [id, key] of [["#n524", "n524"], ["#abroad", "abroad"], ["#superstore", "superstore"], ["#fee", "maxFee"]]) {
      if ($(id) !== skip) $(id).value = state[key];
    }
    $("#hide524").checked = state.hide524;
    $("#biz").checked = state.biz;
    $("#ss-out").textContent = state.superstore + "%";
    $("#fee-out").textContent = state.maxFee >= 900 ? "any" : "≤ " + usd(state.maxFee);
    $("#credit").value = state.credit;
    $("#horizon").value = state.horizon;
    $("#pv").value = state.pv;
    $("#creditmode").value = state.creditMode;
  }
  // Range sliders show their filled part (CSS reads --p).
  function fillRanges() {
    document.querySelectorAll('input[type="range"]').forEach((el) => {
      const max = +el.max || 100, min = +el.min || 0;
      el.style.setProperty("--p", `${Math.min(100, ((+el.value - min) / (max - min)) * 100)}%`);
    });
  }
  // Phones get the native share sheet; desktops copy the link. `btn` shows a "Copied" confirmation.
  async function shareLink({ url, title, text }, btn) {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ url, title, text }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const original = btn.innerHTML;
    const done = () => {
      btn.innerHTML = `${CC.icon("check")} <span>Copied</span>`;
      btn.classList.add("done");
      setTimeout(() => { btn.innerHTML = original; btn.classList.remove("done"); }, 1800);
    };
    try {
      await navigator.clipboard.writeText(url);
      done();
    } catch (e) {
      prompt("Copy this link:", url);
    }
  }
  let lastBest = null;
  function share() {
    persist();
    const text = lastBest
      ? `${lastBest.c.name} comes out on top for my spending on CardCove (${usd(lastBest.net)} in year one). See what each card is worth for yours:`
      : "See what each credit card is actually worth for your spending:";
    shareLink({ url: location.href, title: "My card rankings on CardCove", text }, $("#share"));
  }

  // ---------- table ----------
  const SORTERS = {
    name: (r) => r.c.name, fee: (r) => r.fee, bonus: (r) => r.bonus, rewards: (r) => r.rewards, credits: (r) => r.credits, net: (r) => r.net, ongoing: (r) => r.ongoing,
  };
  document.querySelectorAll("th[data-sort]").forEach((th) =>
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      state.sort = state.sort.key === k ? { key: k, dir: -state.sort.dir } : { key: k, dir: k === "name" || k === "fee" ? 1 : -1 };
      render();
    })
  );
  const noFeeFor = (r) => (r.c.business ? ctx.noFeeBiz : ctx.noFee);
  const beatsNoFee = (r) => r.fee > 0 && noFeeFor(r) && r.ongoing > noFeeFor(r).ongoing;

  // Session-only comparison: pin the best visible result, then explore alternatives.
  // Never compare unlike time horizons or wallet modes. No new financial calculation.
  let scenarioBefore = null, scenarioNow = null, scenarioLast = null, scenarioAnim, scenarioTimer;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function scenarioUpdate(best) {
    const root = $("#scenario");
    if (!root) return;
    root.hidden = false;
    const walletKey = state.wallet.slice().sort().join(",");
    scenarioNow = best ? { name: CC.fullName(best.c), net: best.net, horizon: Number(state.horizon), walletKey, spend: CC.monthlyTotal(state.spend) } : null;
    $("#scenario-pin").disabled = !scenarioNow;
    $("#scenario-pin").textContent = scenarioBefore ? "Pin current instead" : "Pin this scenario";
    $("#scenario-clear").hidden = !scenarioBefore;
    $("#scenario-results").hidden = !scenarioBefore;
    if (!scenarioBefore) return;
    const meta = x => x.name + " · " + usd(x.spend) + "/mo · " + (x.horizon === 1 ? "year one" : x.horizon + " years") + (x.walletKey ? " · wallet addition" : "");
    $("#scenario-before").textContent = usd(scenarioBefore.net);
    $("#scenario-before-meta").textContent = meta(scenarioBefore);
    $("#scenario-now").textContent = scenarioNow ? usd(scenarioNow.net) : "—";
    $("#scenario-now-meta").textContent = scenarioNow ? meta(scenarioNow) : "No cards match";
    const comparable = scenarioNow && scenarioBefore.horizon === scenarioNow.horizon && scenarioBefore.walletKey === scenarioNow.walletKey;
    const delta = comparable ? Math.round(scenarioNow.net) - Math.round(scenarioBefore.net) : null;
    const el = $("#scenario-delta");
    el.textContent = delta === null ? "—" : delta > 0 ? "+" + usd(delta) : delta < 0 ? "−" + usd(Math.abs(delta)) : "$0";
    el.classList.toggle("negative", delta !== null && delta < 0);
    el.classList.toggle("positive", delta !== null && delta > 0);
    $("#scenario-delta-meta").textContent = !scenarioNow ? "Change filters to see results" : !comparable ? "Match the time horizon and existing wallet to compare" : scenarioNow.name === scenarioBefore.name ? "Same leading card" : "Leading card changed";
    if (delta !== scenarioLast && scenarioLast !== null && !reducedMotion.matches && typeof el.animate === "function") {
      if (scenarioAnim) scenarioAnim.cancel();
      scenarioAnim = el.animate([{opacity:.55,transform:"translateY(3px)"},{opacity:1,transform:"translateY(0)"}],{duration:180,easing:"ease-out"});
    }
    scenarioLast = delta;
    clearTimeout(scenarioTimer);
    scenarioTimer = setTimeout(() => { $("#scenario-status").textContent = "Scenario updated. " + (delta === null ? $("#scenario-delta-meta").textContent : "Change in top estimate: " + el.textContent + ". " + $("#scenario-delta-meta").textContent); }, 450);
  }
  function setupScenario() {
    if (!$("#scenario")) return;
    $("#scenario-pin").addEventListener("click", () => {
      if (!scenarioNow) return;
      scenarioBefore = {...scenarioNow};
      scenarioLast = null;
      scenarioUpdate(lastBest);
    });
    $("#scenario-clear").addEventListener("click", () => {
      scenarioBefore = null;
      scenarioLast = null;
      clearTimeout(scenarioTimer);
      $("#scenario-status").textContent = "Pinned scenario cleared.";
      scenarioUpdate(lastBest);
      $("#scenario-pin").focus();
    });
  }

  function render() {
    persist();
    buildCtx();
    const rows = CARDS.filter(visible).map(calc);
    const f = SORTERS[state.sort.key] || SORTERS.net;
    rows.sort((a, b) => {
      const x = f(a), y = f(b);
      return (typeof x === "string" ? x.localeCompare(y) : x - y) * state.sort.dir;
    });
    document.querySelectorAll("th[data-sort]").forEach((th) => {
      th.classList.toggle("sorted", th.dataset.sort === state.sort.key);
      th.classList.toggle("asc", state.sort.dir === 1);
    });
    const hasWallet = state.wallet.length > 0;
    const H = state.horizon;
    $("th.c-net").textContent = (hasWallet ? "Adds · " : "Net · ") + (H === 1 ? "yr 1" : `${H} yrs`);
    $("th[data-sort=rewards]").textContent = hasWallet ? "Extra rewards" : "Rewards/yr";

    const max = Math.max(1, ...rows.map((r) => r.pos));
    const hidden = CARDS.length - state.wallet.length - rows.length;
    // Headline pick = best card the visitor can likely get.
    const ranked = [...rows].sort((a, b) => b.net - a.net);
    const best = ranked.find((r) => !r.blocked524) || ranked[0];
    lastBest = best;
    scenarioUpdate(best);
    const n524 = rows.filter((r) => r.blocked524).length;
    let summary = "No cards pass these filters.";
    if (rows.length) {
      summary = `<b>${rows.length}</b> card${rows.length === 1 ? "" : "s"}${hidden ? ` <span>(${hidden} hidden by filters)</span>` : ""} · `;
      summary += hasWallet
        ? `Your ${state.wallet.length === 1 ? "card earns" : `${state.wallet.length} cards earn`} about <b class="mono">${usd(ctx.wallet.best.total)}/yr</b> on this spending. Best addition: <b class="lead">${esc(best.c.name)}</b>, adding <b class="mono">${usd(best.net)}</b> over ${H === 1 ? "year one" : H + " years"}.`
        : `Best for your spending: <b class="lead">${esc(best.c.name)}</b> at <b class="mono">${usd(best.net)}</b> net over ${H === 1 ? "year one" : H + " years"}.`;
      if (n524) summary += ` <span class="flag warn">5/24</span> ${n524} Chase card${n524 > 1 ? "s" : ""} likely out of reach.`;
    }
    $("#summary").innerHTML = summary;
    renderPicks(rows, best);
    renderSetbar();
    $("#panel-done span").textContent = `Show ${rows.length} card${rows.length === 1 ? "" : "s"}`;

    const tbody = $("#grid tbody");
    if (!rows.length) {
      tbody.innerHTML = `<tr class="empty"><td colspan="9">Nothing matches. Loosen a must-have or raise the max fee.</td></tr>`;
    } else {
      tbody.innerHTML = rows.map((r, i) => {
        const c = r.c;
        const w = (v) => ((Math.max(0, v) / max) * 100).toFixed(2) + "%";
        const feeSpan = Math.min(r.feeTotal, r.pos);
        const bar = `<div class="bar" title="Bonus ${usd(r.bonus)} · Rewards ${usd(r.rewardsH)} · Credits ${usd(r.creditsH)} · Fee −${usd(r.feeTotal)}">
            <i class="b" style="width:${w(r.bonus)}"></i><i class="r" style="width:${w(r.rewardsH)}"></i><i class="cr" style="width:${w(r.creditsH)}"></i>
            ${feeSpan ? `<i class="f" style="left:${w(r.pos - feeSpan)};width:${w(feeSpan)}"></i>` : ""}
          </div>`;
        return `
        <tr class="row ${state.open === c.id ? "open" : ""}" data-id="${c.id}">
          <td class="c-sel"><input type="checkbox" data-sel="${c.id}" ${state.selected.includes(c.id) ? "checked" : ""} aria-label="Compare ${esc(c.name)}"/></td>
          <td><div class="cname"><span class="rank">${i + 1}</span>${CC.cardArt(c, "xs")}<span><b>${esc(c.name)}${r.blocked524 ? `<span class="flag warn" title="You've opened 5+ cards in 24 months — Chase usually declines">5/24</span>` : ""}</b><small>${esc(c.issuer)}<span class="rtype"> · ${REWARD_TYPES[c.rewardType]}</span><span class="flag net">${c.network}</span>${c.business ? `<span class="flag net" title="Small-business card">Business</span>` : ""}</small><span class="mline"><span>Bonus <b>${r.bonus ? usd(r.bonus) : "—"}</b></span><span>Yr 2+ <b>${usd(r.ongoing)}</b>${beatsNoFee(r) ? " ▲" : ""}</span></span>${bar.replace('class="bar"', 'class="bar mbar"')}</span></div></td>
          <td class="num ${r.fee ? "" : "zero"}">${r.fee ? usd(r.fee) : "$0"}${c.firstYearFee === 0 && r.fee ? `<small class="yr1">$0 yr 1</small>` : ""}</td>
          <td class="num ${r.bonus ? "" : "zero"}"${r.missedBonus ? ` title="Needs ${usd(CC.bonusMonthly(c))}/mo of spending, more than yours"` : ""}>${r.bonus ? usd(r.bonus) : r.missedBonus ? `<s>${usd(r.bonusFull)}</s>` : "—"}</td>
          <td class="num">${usd(r.rewards)}</td>
          <td class="num ${r.credits ? "" : "zero"}">${r.credits ? usd(r.credits) : "—"}</td>
          <td class="num net ${r.net < 0 ? "bad" : ""}">${usd(r.net)}</td>
          <td class="num ong ${beatsNoFee(r) ? "beat" : ""}">${usd(r.ongoing)}</td>
          <td class="c-bar">${bar}</td>
        </tr>
        ${state.open === c.id ? expandRow(r) : ""}`;
      }).join("");
    }
    renderDock();
  }

  // ---------- "Your picks": the answer at a glance, above the table ----------
  function renderPicks(rows, best) {
    const el = $("#picks");
    if (!rows.length) { el.innerHTML = ""; return; }
    const hasWallet = state.wallet.length > 0;
    // Picks come from personal cards (business cards have their own ranking), unless only business cards are left.
    const personal = rows.filter((r) => !r.c.business);
    const base = personal.length ? personal : rows;
    const ok = base.filter((r) => !r.blocked524);
    const pool = ok.length ? ok : base;
    if (best.c.business && personal.length) best = pool.slice().sort((a, b) => b.net - a.net)[0];
    const keeper = [...pool].sort((a, b) => b.ongoing - a.ongoing)[0];
    const nofee = pool.filter((r) => !r.fee).sort((a, b) => b.ongoing - a.ongoing)[0];
    const H = state.horizon;
    const tile = (label, r, val, sub, cls = "") => `
      <button class="pick ${cls}" data-open="${r.c.id}">
        <span class="pk-label">${label}</span>
        <span class="pk-card">${CC.cardArt(r.c, "xs")}<b>${esc(r.c.name)}</b></span>
        <span class="pk-val mono">${val}</span>
        <span class="pk-sub">${sub}</span>
      </button>`;
    let html = tile(hasWallet ? "Best card to add" : H === 1 ? "Most in year one" : `Most over ${H} years`, best, usd(best.net),
      `${esc(best.c.issuer)} · ${best.bonus ? `incl. ${usd(best.bonus)} bonus` : "no bonus counted"}`, "lead");
    if (keeper && keeper !== best)
      html += tile(hasWallet ? "Adds most long-term" : "Best to keep", keeper, `${usd(keeper.ongoing)}<small>/yr</small>`, `every year after the bonus${keeper.fee ? ` · ${usd(keeper.fee)} fee` : ""}`);
    if (nofee && nofee !== best && nofee !== keeper)
      html += tile("Best with no annual fee", nofee, `${usd(nofee.ongoing)}<small>/yr</small>`, `${esc(nofee.c.issuer)} · costs nothing to keep`);
    html += pairTile(rows);
    el.innerHTML = html;
  }
  // Best two cards to hold together (on top of any the visitor already has), by yearly value.
  function pairTile(rows) {
    const cands = rows.filter((r) => !r.blocked524 && (!r.c.business || !rows.some((x) => !x.c.business))).map((r) => r.a);
    if (cands.length < 2) return "";
    const keep = ctx.wallet.cards;
    const [top] = CC.bestCombos({ pool: cands, size: 2, keep, spend: ctx.sp, limit: 1 });
    if (!top) return "";
    const base = keep.length ? CC.walletOngoing(keep, ctx.sp) : 0;
    const gain = top.score - base;
    const wr = CC.walletRewards(top.group, ctx.sp);
    const uses = top.cards.map((c) => {
      const cats = CATS.filter((k) => wr.cats[k][0]?.card === c && (ctx.sp[k] || 0) > 0).map((k) => CATEGORIES[k].label.toLowerCase());
      return `<b>${esc(c.name)}</b> for ${cats.length ? (cats.length > 2 ? cats.slice(0, 2).join(", ") + " +" + (cats.length - 2) : cats.join(" & ")) : "its perks"}`;
    });
    const pooled = top.cards.find((c) => CC.poolHub(c, top.group));
    const href = `/wallet/${toHash()}&k=2`;
    return `
      <a class="pick pair" href="${href}">
        <span class="pk-label">${keep.length ? "Best 2 cards to add" : "Best 2-card setup"}</span>
        <span class="pk-card">${top.cards.map((c) => `${CC.cardArt(c, "xs")}`).join("")}<b>${top.cards.map((c) => esc(c.name)).join(" + ")}</b></span>
        <span class="pk-val mono">${usd(gain)}<small>/yr</small></span>
        <span class="pk-sub">${uses.join(" · ")}${pooled ? " · points pooled" : ""}</span>
        <span class="pk-go">Build my wallet</span>
      </a>`;
  }
  $("#picks").addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]");
    if (!b) return;
    state.open = b.dataset.open;
    render();
    document.querySelector(`tr.row[data-id="${state.open}"]`)?.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "auto" : "smooth" });
  });

  // Points pooling: what this card does with (or for) the cards it's held alongside.
  function poolNote(r) {
    const c = r.c, p = CC.poolOf(c);
    if (!p) return "";
    const P = CC.POOLS[p];
    const names = (ids) => ids.map(CC.byId).filter(Boolean).map((x) => esc(x.name));
    const list = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " or " + a[a.length - 1] : a[0]);
    const wallet = ctx.wallet.cards;
    const hub = CC.poolHub(r.a, [...wallet, r.a]);
    if (hub) return `<p><b>Points pooled:</b> with your ${esc(hub.name)}, this card's rewards are worth ${+hub.pointValue.toFixed(2)}¢ each instead of ${+r.a.pointValue.toFixed(2)}¢. ${esc(P.how)}</p>`;
    if (CC.isHub(c)) {
      const fed = wallet.filter((x) => P.feeders.includes(x.id));
      if (fed.length) return `<p><b>Points pooled:</b> makes your ${list(fed.map((x) => esc(x.name)))} rewards worth ${+r.a.pointValue.toFixed(2)}¢ each, and that's counted in what it adds. ${esc(P.how)}</p>`;
      return `<p><b>Pairs well with</b> ${list(names(P.feeders))}: ${esc(P.how)}</p>`;
    }
    return `<p><b>Pairs well with</b> ${list(names(P.hubs))}: its rewards become worth more. ${esc(P.how)}</p>`;
  }

  // "Should I keep paying the fee after year one?" — the most-asked question about fee cards.
  function feeVerdict(r) {
    const nf = noFeeFor(r);
    if (!r.fee || !nf) return "";
    const gap = r.ongoing - nf.ongoing;
    const name = esc(nf.c.name);
    if (gap > 0) {
      return `<div class="verdict"><b>Worth keeping after year one.</b> It nets about ${usd(gap)}/yr more than ${name}, the best no-fee card for your spending.</div>`;
    }
    const needed = r.fee + nf.ongoing - r.rewards;
    const face = CC.creditsFace(r.c);
    let s = `<div class="verdict no"><b>Fee probably not worth it after year one.</b> ${name} (no fee) would net about ${usd(-gap)}/yr more. `;
    if (face && needed <= face) s += `It only breaks even if you get at least ${usd(needed)}/yr out of its ${usd(face)} in credits.`;
    else if (r.missedBonus) s += `Its bonus also needs more spending than yours, so it's hard to justify.`;
    else s += `Consider grabbing the bonus, then downgrading to a no-fee card before the second fee posts.`;
    return s + "</div>";
  }

  function expandRow(r) {
    const c = r.c, a = r.a;
    const hasWallet = state.wallet.length > 0;
    const per = CATS.map((k) => [k, r.perCat[k]]);
    const m = Math.max(1, ...per.map((p) => p[1]));
    const pros = [...c.bestFor, ...CC.highlights(a).slice(0, 2)];
    const grocNote = state.superstore > 0 && CC.rate(c, "groceries") > CC.rate(c, "other")
      ? `<p><b>Groceries:</b> ${state.superstore}% of your grocery spend is at Walmart/Target/Costco, so it earns the base rate here.</p>` : "";
    return `<tr class="expand"><td colspan="9"><div class="xgrid four">
      <div><h4>${hasWallet ? "What it adds to your wallet" : "Where your rewards come from"}</h4>
        ${per.map(([k, v]) => `<div class="earnrow"><span>${CC.icon(CATEGORIES[k].icon)} ${CATEGORIES[k].label}</span><span class="rate">${CC.rateLabel(c, k)}</span><span class="m"><i style="width:${(v / m) * 100}%"></i></span><span class="amt">${usd(v)}</span></div>`).join("")}
        ${state.abroad ? `<div class="earnrow"><span>${CC.icon("globe")} Abroad</span><span class="rate" title="Foreign transaction fee">${c.ftf ? "−" + (c.ftfRate || "3%") : "0%"}</span><span></span><span class="amt">${usd(abroadNet(a))}</span></div>` : ""}
        ${c.earnNote ? `<div class="kv" style="border:0;color:var(--muted)">${esc(c.earnNote)}</div>` : ""}
      </div>
      <div><h4>Is it worth it?</h4>
        ${feeVerdict(r) || `<div class="verdict"><b>No annual fee.</b> Nothing to lose by keeping it open, which also helps your credit history.</div>`}
        <ul class="xlist">${pros.map((p) => `<li class="p">${esc(p)}</li>`).join("")}${c.notFor.map((p) => `<li class="m">${esc(p)}</li>`).join("")}</ul>
      </div>
      <div class="rules"><h4>Can I get it?</h4>
        <p><b>Credit:</b> ${CREDIT_TIERS[c.creditTier]}${c.secured ? ` · ${esc(c.secured)}` : ""}</p>
        ${c.business ? `<p><b>Business card:</b> you apply as a business owner. Freelancers and sole proprietors can usually use their own name and SSN.</p>` : ""}
        ${r.blocked524 ? `<p><b style="color:#fbbf24">Likely denied:</b> you've opened ${state.n524} cards in 24 months (Chase 5/24).</p>` : ""}
        <p><b>${esc(c.issuer)}:</b> ${esc(CC.issuerRule(c))}</p>
        <p><b>${c.network}:</b> ${esc(CC.networkNote(c))}</p>
        ${poolNote(r)}
        ${grocNote}
      </div>
      <div><h4>Terms</h4>
        <div class="kv"><span>Bonus</span><span>${c.bonus.amount ? `${esc(CC.bonusLabel(c))} ${CC.bonusTerms(c, true)}` : "none"}</span></div>
        ${r.missedBonus ? `<div class="kv warn"><span>Not counted</span><span>needs ≈${usd(CC.bonusMonthly(c))}/mo; you spend ${usd(CC.monthlyTotal(ctx.sp))}/mo</span></div>` : ""}
        <div class="kv"><span>Point value</span><span>${c.rewardType === "cashback" ? "cash" : +a.pointValue.toFixed(2) + "¢"}</span></div>
        ${a.credits.map((x) => `<div class="kv"><span>${esc(x.label)}</span><span>${usd(x.amount)}${x.value !== x.amount ? ` <i class="real">≈${usd(x.value)}</i>` : ""}</span></div>`).join("")}
        ${c.perks.map((p) => `<div class="kv"><span>${PERKS[p]}</span><span class="yes">${CC.icon("check")}</span></div>`).join("")}
        <div class="kv"><span>Intro APR</span><span>${CC.introAprText(c, true) || "—"}</span></div>
        <div class="kv"><span>Foreign fee</span><span>${c.ftf ? (c.ftfRate || "3%") : "none"}</span></div>
        ${CC.offerNotes(c).map((n) => `<p class="onote">${esc(n)}</p>`).join("")}
        <p class="checked">Offer checked ${esc(CC.checkedOn(c))}</p>
        <div class="xbtns">
          <button data-have="${c.id}">I already have this</button>
          <a href="/cards/${c.id}/">Full breakdown</a>
          <button data-sharecard="${c.id}">${CC.icon("link")} Share card</button>
        </div>
        <a class="issuer" href="${CC.issuerUrl(c)}" target="_blank" rel="noopener">Check current offer at ${esc(c.issuer)} ${CC.icon("external")}</a>
      </div>
    </div></td></tr>`;
  }

  $("#grid tbody").addEventListener("click", (e) => {
    const sel = e.target.dataset.sel;
    if (sel) {
      if (state.selected.includes(sel)) state.selected = state.selected.filter((x) => x !== sel);
      else if (state.selected.length < 3) state.selected.push(sel);
      else e.target.checked = false;
      state.dockMin = false;
      return render();
    }
    if (e.target.dataset.have) return addWallet(e.target.dataset.have);
    const sc = e.target.closest("[data-sharecard]");
    if (sc) {
      const c = CC.byId(sc.dataset.sharecard);
      return shareLink({ url: `${location.origin}/cards/${c.id}/`, title: `${c.name}: is it worth it?`, text: `What the ${c.issuer} ${c.name} is really worth, in dollars:` }, sc);
    }
    if (e.target.closest("a")) return;
    const row = e.target.closest("tr.row");
    if (!row) return;
    state.open = state.open === row.dataset.id ? null : row.dataset.id;
    render();
  });

  // ---------- compare dock ----------
  function renderDock() {
    const dock = $("#dock");
    state.selected = state.selected.filter((id) => !state.wallet.includes(id));
    const rows = state.selected.map(CC.byId).filter(Boolean).map(calc);
    const main = $(".main");
    if (!rows.length) { dock.hidden = true; main.style.paddingBottom = ""; return; }
    dock.hidden = false;
    dock.classList.toggle("min", state.dockMin || rows.length < 2);
    const H = state.horizon;
    const lines = [
      ["Value", null],
      ["Annual fee", (r) => r.fee, "low"],
      ["Sign-up bonus", (r) => r.bonus, "high"],
      [state.wallet.length ? "Extra rewards / yr" : "Rewards / yr", (r) => r.rewards, "high"],
      ["Credits / yr", (r) => r.credits, "high"],
      [H === 1 ? "Net · year 1" : `Net · ${H} years`, (r) => r.net, "high"],
      ["Net · each later year", (r) => r.ongoing, "high"],
      ["Earning (¢ per $1)", null],
      ...CATS.map((k) => [CATEGORIES[k].label, (r) => +(CC.rate(r.a, k) * r.a.pointValue).toFixed(2), "high", (v) => v.toFixed(1) + "¢"]),
      ["Perks & access", null],
      ["Network", (r) => r.c.network],
      ["Lounge access", (r) => (r.c.perks.includes("lounge") ? "yes" : "—")],
      ["Foreign fee", (r) => (r.c.ftf ? (r.c.ftfRate || "3%") : "none")],
      ["Intro APR", (r) => CC.introAprText(r.c, true) || "—"],
    ];
    const body = lines.map(([label, fn, better, fmt]) => {
      if (!fn) return `<tr class="sec"><td colspan="${rows.length + 1}">${label}</td></tr>`;
      const vals = rows.map(fn);
      const same = vals.every((v) => v === vals[0]);
      if (state.diffOnly && same) return "";
      const bestV = better && !same && rows.length > 1 ? (better === "high" ? Math.max(...vals) : Math.min(...vals)) : null;
      return `<tr><td>${label}</td>${vals.map((v) => `<td class="${v === bestV ? "win" : ""}">${fmt ? fmt(v) : typeof v === "number" ? usd(v) : v}</td>`).join("")}</tr>`;
    }).join("");

    dock.innerHTML = `
      <div class="dock-head">
        <h3>Compare · ${rows.length}/3</h3><span class="sp"></span>
        <label><input type="checkbox" id="diffonly" ${state.diffOnly ? "checked" : ""}/> differences only</label>
        ${rows.length < 2 ? `<span style="color:var(--muted);font-size:12px">${esc(rows[0].c.name)} · tick another card to compare</span>` : `<button id="dock-min">${state.dockMin ? "expand" : "minimize"}</button>`}
        <button id="dock-clear">clear</button>
      </div>
      <div class="dock-body">
        <table class="cmpt"><thead><tr><th></th>${rows.map((r) => `<th>${esc(r.c.name)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>
        ${rows.length >= 2 ? `<div class="insight">${insight(rows[0], rows[1])}</div>` : ""}
      </div>`;
    $("#diffonly").onchange = (e) => { state.diffOnly = e.target.checked; renderDock(); };
    const mb = $("#dock-min");
    if (mb) mb.onclick = () => { state.dockMin = !state.dockMin; renderDock(); };
    main.style.paddingBottom = dock.offsetHeight + 40 + "px";
    $("#dock-clear").onclick = () => { state.selected = []; render(); };
  }

  // Finds how much extra monthly spend in one category would flip the long-run winner.
  function insight(x, y) {
    const [win, lose] = x.ongoing >= y.ongoing ? [x, y] : [y, x];
    const gap = win.ongoing - lose.ongoing;
    let bestFlip = null;
    for (const k of CATS) {
      const perDollar = ((CC.rate(lose.a, k) * lose.a.pointValue - CC.rate(win.a, k) * win.a.pointValue) * 12) / 100;
      if (perDollar <= 0) continue;
      const extra = gap / perDollar;
      if (!bestFlip || extra < bestFlip.extra) bestFlip = { k, extra };
    }
    let s = `After the bonus year, <b>${esc(win.c.name)}</b> nets <b class="mono">${usd(gap)}</b> more per year than ${esc(lose.c.name)} for your spending.`;
    if (bestFlip && bestFlip.extra < 5000)
      s += ` ${esc(lose.c.name)} would pull ahead if you spent about <b class="mono">${usd(Math.ceil(bestFlip.extra / 10) * 10)}/mo</b> more on ${CATEGORIES[bestFlip.k].label.toLowerCase()}.`;
    else s += ` No realistic change in a single category flips that.`;
    return s;
  }

  buildPanel();
  setupScenario();
  syncPanel();
  // Collapsed sections start open when they hold something the visitor set (e.g. from a shared link).
  $("#sec-wallet").open = state.wallet.length > 0 || state.n524 > 0;
  $("#sec-assume").open = state.pv !== "typical" || state.creditMode !== "realistic";
  $("#more-spend").open = state.superstore > 0 || state.abroad > 0;
  // Links from card pages (/#…&card=<id>) open that card's details.
  const startParams = new URLSearchParams(location.hash.slice(1));
  const startCard = startParams.get("card");
  if (CC.byId(startCard)) state.open = startCard;
  // Links from comparison pages (/#…&cmp=a,b) open those cards side by side in the compare dock.
  const startCmp = (startParams.get("cmp") || "").split(",").filter((id) => CC.byId(id) && !state.wallet.includes(id)).slice(0, 3);
  if (startCmp.length) { state.selected = startCmp; state.dockMin = false; }
  render();
  document.body.classList.add("ready");
  if (state.open) document.querySelector(`tr.row[data-id="${state.open}"]`)?.scrollIntoView({ block: "center" });
})();
