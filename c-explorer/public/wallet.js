/*
 * Wallet builder (/wallet/): the best 1–4 cards to carry together for your spending, and which
 * card to use for what. Shares spending, cards-you-have and valuation settings with the
 * calculator (same URL hash keys and the same saved state in this browser).
 */
(function () {
  const { CARDS, CATEGORIES, DEFAULT_SPEND, PROFILES, usd } = CC;
  const CATS = Object.keys(CATEGORIES);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const chip = (c, cls = "") => `<span class="chip sm ${cls}" style="background:linear-gradient(135deg,${c.colors[0]},${c.colors[1]})"></span>`;

  // ---------- state (shared with the calculator) ----------
  const state = { spend: { ...DEFAULT_SPEND }, wallet: [], pv: "typical", creditMode: "realistic", superstore: 0, k: 2, goal: "ongoing", maxFee: -1, biz: false, n524: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem("cc-c-state") || "{}");
    for (const key of ["wallet", "pv", "creditMode", "superstore", "n524"]) if (saved[key] != null) state[key] = saved[key];
    if (saved.spend) state.spend = { ...DEFAULT_SPEND, ...saved.spend };
  } catch (e) {}
  (function fromHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.has("s")) p.get("s").split(".").forEach((v, i) => { if (CATS[i]) state.spend[CATS[i]] = Math.max(0, +v || 0); });
    if (p.has("w")) state.wallet = p.get("w").split(",").filter(Boolean);
    if (p.has("pv")) state.pv = p.get("pv");
    if (p.has("cm")) state.creditMode = p.get("cm");
    if (p.has("g")) state.superstore = +p.get("g") || 0;
    if (p.has("n")) state.n524 = +p.get("n") || 0;
    if (p.has("k")) state.k = Math.min(4, Math.max(1, +p.get("k") || 2));
    if (p.has("o")) state.goal = p.get("o") === "y1" ? "year1" : "ongoing";
    if (p.has("mf")) state.maxFee = +p.get("mf");
    if (p.has("wb")) state.biz = p.get("wb") === "1";
  })();
  state.wallet = state.wallet.filter(CC.byId);
  if (!["cash", "typical", "optimistic"].includes(state.pv)) state.pv = "typical";
  if (!["none", "realistic", "full"].includes(state.creditMode)) state.creditMode = "realistic";

  function toHash() {
    const p = new URLSearchParams();
    p.set("s", CATS.map((k) => Math.round(state.spend[k] || 0)).join("."));
    if (state.wallet.length) p.set("w", state.wallet.join(","));
    if (state.pv !== "typical") p.set("pv", state.pv);
    if (state.creditMode !== "realistic") p.set("cm", state.creditMode);
    if (state.superstore) p.set("g", state.superstore);
    if (state.n524) p.set("n", state.n524);
    p.set("k", state.k);
    if (state.goal === "year1") p.set("o", "y1");
    if (state.maxFee >= 0) p.set("mf", state.maxFee);
    if (state.biz) p.set("wb", "1");
    return "#" + p.toString();
  }
  function persist() {
    try { history.replaceState(null, "", toHash()); } catch (e) {}
    try {
      const saved = JSON.parse(localStorage.getItem("cc-c-state") || "{}");
      Object.assign(saved, { spend: state.spend, wallet: state.wallet, pv: state.pv, creditMode: state.creditMode });
      localStorage.setItem("cc-c-state", JSON.stringify(saved));
    } catch (e) {}
  }

  // ---------- valuation assumptions (same as the calculator) ----------
  function adjust(c) {
    let f = 1;
    if (c.rewardType !== "cashback") {
      if (state.pv === "cash") f = (c.rewardType === "points" ? 1 : c.pointValue * 0.6) / c.pointValue;
      if (state.pv === "optimistic") f = 1.35;
    }
    const credits = c.credits.map((x) => ({ ...x, value: state.creditMode === "none" ? 0 : state.creditMode === "full" ? x.amount : x.value }));
    const bonus = c.bonus.value != null ? { ...c.bonus, value: c.bonus.value * f } : c.bonus;
    return { ...c, pointValue: c.pointValue * f, credits, bonus };
  }
  const ADJ = new Map();
  const adj = (c) => ADJ.get(c.id) || (ADJ.set(c.id, adjust(c)), ADJ.get(c.id));
  function effSpend() {
    const s = { ...state.spend };
    const moved = ((s.groceries || 0) * state.superstore) / 100;
    s.groceries -= moved;
    s.other += moved;
    return s;
  }

  // ---------- controls ----------
  function buildControls() {
    $("#w-presets").innerHTML = Object.keys(PROFILES).map((k) => `<button type="button" data-p="${esc(k)}">${esc(k)}</button>`).join("");
    $("#w-spend").innerHTML = CATS.map((k) => `
      <label class="wsp"><span>${CC.icon(CATEGORIES[k].icon)} ${CATEGORIES[k].label}</span>
        <span class="wsp-in"><i>$</i><input type="number" min="0" step="10" inputmode="numeric" data-cat="${k}" aria-label="${CATEGORIES[k].label} per month" /></span></label>`).join("");
    $("#w-k").innerHTML = [1, 2, 3, 4].map((n) => `<button type="button" data-k="${n}" aria-pressed="false">${n}</button>`).join("");
    $("#w-presets").onclick = (e) => { const p = e.target.dataset.p; if (p) { state.spend = { ...PROFILES[p] }; sync(); update(); } };
    $("#w-spend").oninput = (e) => { const k = e.target.dataset.cat; if (k) { state.spend[k] = Math.max(0, +e.target.value || 0); sync(e.target); update(); } };
    $("#w-k").onclick = (e) => { const n = +e.target.dataset.k; if (n) { state.k = n; sync(); update(); } };
    $("#w-goal").onchange = (e) => { state.goal = e.target.value; update(); };
    $("#w-fee").onchange = (e) => { state.maxFee = +e.target.value; update(); };
    $("#w-biz").onchange = (e) => { state.biz = e.target.checked; update(); };
    $("#w-pv").onchange = (e) => { state.pv = e.target.value; ADJ.clear(); update(); };
    $("#w-cm").onchange = (e) => { state.creditMode = e.target.value; ADJ.clear(); update(); };
    $("#w-have").onchange = (e) => { if (e.target.value && !state.wallet.includes(e.target.value)) state.wallet.push(e.target.value); sync(); update(); };
    $("#w-wallet").onclick = (e) => { const b = e.target.closest("[data-w]"); if (b) { state.wallet = state.wallet.filter((x) => x !== b.dataset.w); sync(); update(); } };
  }
  function sync(skip) {
    document.querySelectorAll("#w-spend [data-cat]").forEach((el) => { if (el !== skip) el.value = Math.round(state.spend[el.dataset.cat] || 0); });
    document.querySelectorAll("#w-presets [data-p]").forEach((b) => b.classList.toggle("on", CATS.every((k) => (PROFILES[b.dataset.p][k] || 0) === (state.spend[k] || 0))));
    document.querySelectorAll("#w-k [data-k]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.k === state.k));
    $("#w-total").textContent = usd(CC.monthlyTotal(state.spend)) + "/mo";
    $("#w-goal").value = state.goal;
    $("#w-fee").value = String(state.maxFee);
    $("#w-biz").checked = state.biz;
    $("#w-pv").value = state.pv;
    $("#w-cm").value = state.creditMode;
    $("#w-have").innerHTML = `<option value="">+ Add a card you already have…</option>` +
      CARDS.filter((c) => !state.wallet.includes(c.id)).map((c) => `<option value="${c.id}">${esc(CC.fullName(c))}</option>`).join("");
    $("#w-wallet").innerHTML = state.wallet.map(CC.byId).map((c) => `<button type="button" data-w="${c.id}" title="Remove">${chip(c)}${esc(c.name)} <span aria-hidden="true">×</span></button>`).join("");
    $("#w-have-hint").hidden = state.wallet.length > 0;
  }

  // ---------- search ----------
  function candidates() {
    return CARDS.filter((c) => !state.wallet.includes(c.id) && (state.biz || !c.business) && !(c.issuer === "Chase" && state.n524 >= 5))
      .filter((c) => state.maxFee < 0 || c.annualFee <= state.maxFee)
      .map(adj);
  }
  function scoreFn(sp, keep) {
    const feeCap = state.maxFee;
    return (g) => {
      if (feeCap >= 0 && CC.groupFees(g.filter((c) => !keep.includes(c))) > feeCap) return -Infinity;
      return state.goal === "year1" ? CC.walletYear1(g, sp) : CC.walletOngoing(g, sp);
    };
  }
  function search() {
    const sp = effSpend();
    const keep = state.wallet.map(CC.byId).map(adj);
    const pool = candidates();
    const score = scoreFn(sp, keep);
    const ladder = [];
    for (let n = 0; n <= 4; n++) {
      const best = n === 0 ? { cards: [], group: keep, score: keep.length ? score(keep) : 0 } : CC.bestCombos({ pool, size: n, keep, spend: sp, score, limit: n === state.k ? 5 : 1 });
      ladder.push(n === 0 ? [best] : best);
    }
    return { sp, keep, ladder, top: ladder[state.k] };
  }

  // ---------- rendering ----------
  const rateText = (c, cat) => CC.rateLabel(c, cat);
  function cheatSheet(group, sp, keep) {
    const wr = CC.walletRewards(group, sp);
    const rows = CATS.filter((k) => (sp[k] || 0) > 0).map((k) => {
      const used = wr.cats[k];
      if (!used.length) return "";
      const [first, ...rest] = used;
      const spill = rest.length ? `<small>then ${esc(rest[0].card.name)} after ${usd(first.spend)}/yr</small>` : "";
      return `<tr>
        <td>${CC.icon(CATEGORIES[k].icon)} ${CATEGORIES[k].label}</td>
        <td><span class="use">${chip(first.card)}<b>${esc(first.card.name)}</b>${keep.includes(first.card) ? `<em class="have">have</em>` : ""}</span>${spill}</td>
        <td class="r">${rateText(first.card, k)}</td>
        <td class="r">${first.cents.toFixed(1)}¢</td>
        <td class="r">${usd(used.reduce((s, u) => s + u.dollars, 0))}</td>
      </tr>`;
    }).join("");
    return { html: `<table class="t cheat"><thead><tr><th>When you spend on</th><th>Use</th><th>Rate</th><th>Per $1</th><th>Per year</th></tr></thead><tbody>${rows}</tbody></table>`, wr };
  }
  function poolLines(group) {
    return group.map((c) => {
      const hub = CC.poolHub(c, group);
      if (!hub) return "";
      const P = CC.POOLS[CC.poolOf(c)];
      return `<li>${CC.icon("link")} <span><b>Move ${esc(c.name)}'s rewards to your ${esc(hub.name)}</b> — they're worth ${+hub.pointValue.toFixed(2)}¢ each there instead of ${+c.pointValue.toFixed(2)}¢. ${esc(P.how)}</span></li>`;
    }).filter(Boolean);
  }
  function setupBlock(res, i, sp, keep, single) {
    const g = res.group;
    const fees = CC.groupFees(res.cards), credits = CC.groupCredits(res.cards);
    const bonuses = CC.walletBonuses(res.cards, sp);
    const ongoing = CC.walletOngoing(g, sp), year1 = CC.walletYear1(g, sp);
    const base = keep.length ? CC.walletOngoing(keep, sp) : 0;
    const { html } = cheatSheet(g, sp, keep);
    const pools = poolLines(g);
    const vsSingle = single && res.cards.length > 1 && !keep.length ? ongoing - single.score : null;
    const missed = res.cards.filter((c) => CC.bonusValue(c) > 0 && !CC.bonusReachable(c, sp));
    const head = `
      <div class="setup-head">
        <div class="setup-cards">${res.cards.map((c) => `<a href="/cards/${c.id}/" class="setup-card">${chip(c, "md")}<span><b>${esc(CC.fullName(c))}</b><small>${c.annualFee ? usd(c.annualFee) + " fee" : "No annual fee"}</small></span></a>`).join("")}
          ${keep.map((c) => `<span class="setup-card have">${chip(c, "md")}<span><b>${esc(c.name)}</b><small>you have it</small></span></span>`).join("")}
        </div>
        <div class="setup-num">
          <span>${keep.length ? "Adds every year" : "Worth every year"}</span>
          <b class="mono lime">${usd(ongoing - base)}</b>
          <small>${usd(year1 - (keep.length ? base : 0))} in year one${bonuses ? `, incl. ${usd(bonuses)} of bonuses` : ""}</small>
        </div>
      </div>`;
    if (i > 0) {
      return `<details class="setup alt"><summary>${head}</summary>${html}${pools.length ? `<ul class="pools">${pools.join("")}</ul>` : ""}</details>`;
    }
    return `
      <section class="setup best" aria-label="Your best setup">
        <p class="eyebrow lime">Your best ${res.cards.length === 1 ? "card" : res.cards.length + "-card setup"}${keep.length ? " to add" : ""}</p>
        ${head}
        <div class="setup-facts">
          <span>Fees <b class="mono">${usd(fees)}</b>/yr</span>
          <span>Credits counted <b class="mono">${usd(credits)}</b>/yr</span>
          ${vsSingle != null ? `<span>vs. one card <b class="mono lime">+${usd(vsSingle)}</b>/yr</span>` : ""}
        </div>
        <h3>Which card to use</h3>
        ${html}
        ${pools.length ? `<ul class="pools">${pools.join("")}</ul>` : ""}
        ${missed.length ? `<p class="note">${missed.map((c) => esc(c.name)).join(", ")}: the sign-up bonus needs about ${missed.map((c) => usd(CC.bonusMonthly(c)) + "/mo").join(" / ")} of spending, more than yours, so it isn't counted.</p>` : ""}
        <p class="small muted">Bonuses assume you open the cards a few months apart so each one's spending requirement can be met. Values use ${state.pv === "typical" ? "our point values" : state.pv === "cash" ? "simple redemptions (≈1¢ a point)" : "transfer-partner values (≈2¢ a point)"} and ${state.creditMode === "realistic" ? "a realistic share of each card's credits" : state.creditMode === "full" ? "credits at full face value" : "no credits"}.</p>
        <div class="setup-btns">
          <button type="button" class="cta" id="w-copy">${CC.icon("check")} Copy my cheat sheet</button>
          <button type="button" class="ghost" id="w-share">${CC.icon("link")} Share this setup</button>
          <a class="ghost" href="/${calcHash(res)}">Open in the calculator</a>
        </div>
      </section>`;
  }
  // Calculator link with these cards added as "cards I have", so the table shows what else would add value.
  function calcHash(res) {
    const p = new URLSearchParams();
    p.set("s", CATS.map((k) => Math.round(state.spend[k] || 0)).join("."));
    p.set("w", [...state.wallet, ...res.cards.map((c) => c.id)].join(","));
    if (state.pv !== "typical") p.set("pv", state.pv);
    if (state.creditMode !== "realistic") p.set("cm", state.creditMode);
    return "#" + p.toString();
  }
  function ladderChart(ladder, keep) {
    const vals = ladder.map((l) => (l[0] && isFinite(l[0].score) ? l[0].score : null));
    const rows = vals.map((v, n) => ({ n, v })).filter((x) => x.v != null && (x.n > 0 || keep.length));
    const max = Math.max(1, ...rows.map((r) => r.v));
    return `
      <section class="ladder" aria-label="How many cards are worth carrying">
        <h3>How many cards are worth it?</h3>
        <p class="small muted">${state.goal === "year1" ? "Best total in year one" : "Best total every year"} with ${keep.length ? "your cards plus " : ""}each number of new cards. Past a point, an extra card barely adds anything.</p>
        ${rows.map((r) => {
          const prev = rows.find((x) => x.n === r.n - 1);
          const gain = prev ? r.v - prev.v : null;
          return `<button type="button" class="lrow ${r.n === state.k ? "on" : ""}" data-k="${r.n || ""}" ${r.n ? "" : "disabled"}>
            <span class="ln">${r.n === 0 ? "Your cards" : r.n + (r.n === 1 ? " card" : " cards")}</span>
            <span class="lbar"><i style="width:${Math.max(2, (Math.max(0, r.v) / max) * 100)}%"></i></span>
            <span class="lv mono">${usd(r.v)}</span>
            <span class="lg mono">${gain != null ? (gain > 0.5 ? "+" + usd(gain) : "+$0") : ""}</span>
          </button>`;
        }).join("")}
      </section>`;
  }

  let last = null;
  function update() {
    persist();
    sync();
    const { sp, keep, ladder, top } = search();
    last = { sp, keep, top };
    const out = $("#w-results");
    if (!top.length || !isFinite(top[0].score)) {
      out.innerHTML = `<p class="note">No setup fits these limits. Raise the fee limit or include more cards.</p>`;
      return;
    }
    const single = ladder[1][0];
    out.innerHTML =
      setupBlock(top[0], 0, sp, keep, single) +
      ladderChart(ladder, keep) +
      (top.length > 1 ? `<section class="alts"><h3>Other strong setups</h3>${top.slice(1).filter((r) => isFinite(r.score)).map((r, i) => setupBlock(r, i + 1, sp, keep)).join("")}</section>` : "");
    $("#w-copy").onclick = (e) => copyCheat(top[0], e.currentTarget);
    $("#w-share").onclick = (e) => shareLink(e.currentTarget);
    out.querySelectorAll(".lrow[data-k]").forEach((b) => (b.onclick = () => { if (+b.dataset.k) { state.k = +b.dataset.k; update(); } }));
  }

  function copyText(text, btn, label) {
    const done = () => { const o = btn.innerHTML; btn.innerHTML = `${CC.icon("check")} ${label}`; setTimeout(() => (btn.innerHTML = o), 1800); };
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(done, () => prompt("Copy this:", text));
  }
  function copyCheat(res, btn) {
    const wr = CC.walletRewards(res.group, last.sp);
    const lines = CATS.filter((k) => wr.cats[k].length && (last.sp[k] || 0) > 0).map((k) => `${CATEGORIES[k].label}: ${wr.cats[k][0].card.name} (${CC.rateLabel(wr.cats[k][0].card, k)})`);
    const pools = res.group.map((c) => { const h = CC.poolHub(c, res.group); return h ? `Move ${c.name} rewards to ${h.name}.` : ""; }).filter(Boolean);
    copyText(`My card cheat sheet (CardCove)\n${lines.join("\n")}${pools.length ? "\n" + pools.join("\n") : ""}\n${location.href}`, btn, "Copied");
  }
  async function shareLink(btn) {
    const url = location.href;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ url, title: "My best credit card setup — CardCove" }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    copyText(url, btn, "Link copied");
  }

  buildControls();
  sync();
  let t;
  const run = update;
  update = () => { clearTimeout(t); t = setTimeout(run, 60); };
  run();
})();
