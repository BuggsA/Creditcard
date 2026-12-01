/* Interactive annual-value preview. All values come from the shared engine. */
(function () {
  "use strict";
  const cc = window.CC;
  const $ = id => document.getElementById(id);
  if (!cc || !$("ledger-controls")) return;
  const cats = Object.keys(cc.CATEGORIES);
  const card = $("ledger-card"), profile = $("ledger-profile"), range = $("ledger-spend"), credits = $("ledger-credit-toggle");
  const total = $("ledger-total"), statement = $("ledger-title").closest(".cove-ledger");
  const personal = cc.CARDS.filter(c => !c.business).slice().sort((a,b) => cc.fullName(a).localeCompare(cc.fullName(b)));
  if (!personal.length) return;
  for (const c of personal) card.add(new Option(cc.fullName(c), c.id));
  for (const key of Object.keys(cc.PROFILES)) profile.add(new Option(key, key));
  card.value = cc.byId("chase-freedom-unlimited") ? "chase-freedom-unlimited" : personal[0].id;
  profile.value = "Typical";
  range.value = String(Math.round(cc.monthlyTotal(cc.DEFAULT_SPEND) / 50) * 50);
  const signed = (n, positive = true) => (Math.round(n) === 0 ? "" : positive ? "+" : "−") + cc.usd(Math.abs(n));
  let last = null, anim, timer;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  function update(announce) {
    const c = cc.byId(card.value);
    if (!c) return;
    const spend = cc.scaleSpend(cc.PROFILES[profile.value] || cc.DEFAULT_SPEND, Number(range.value));
    // Same conservative credit estimates as the main calculator. No offer or bonus included.
    const rewards = cc.yearlyRewards(c, spend);
    const used = credits.checked ? cc.creditsValue(c, spend) : 0;
    const fee = c.annualFee;
    const value = rewards + used - fee;
    $("ledger-spend-out").textContent = cc.usd(Number(range.value)) + "/mo";
    range.style.setProperty("--ledger-p", ((Number(range.value)-Number(range.min))/(Number(range.max)-Number(range.min))*100)+"%");
    $("ledger-rewards").textContent = signed(rewards);
    $("ledger-credits").textContent = signed(used);
    $("ledger-fee").textContent = signed(fee, false);
    $("ledger-fee").parentElement.classList.toggle("is-zero", !fee);
    total.textContent = cc.usd(value);
    total.classList.toggle("negative", value < 0);
    $("ledger-description").textContent = "Your estimated annual value · no welcome bonus";
    $("ledger-mode").textContent = "Live estimate";
    $("ledger-note").textContent = "Assumes typical redemption values; credits are estimates.";
    $("ledger-mix").textContent = cats.map(k => cc.CATEGORIES[k].label + " " + cc.usd(spend[k])).join(" · ");
    const params = new URLSearchParams({s: cats.map(k => Math.round(spend[k])).join("."), card: c.id, b: "false", cm: credits.checked ? "realistic" : "none"});
    $("ledger-link").href = "/calculator/#" + params;
    if (last !== null && Math.round(last) !== Math.round(value) && !reduce.matches && typeof total.animate === "function") {
      if (anim) anim.cancel();
      anim = total.animate([{opacity:.65, transform:"translateY(3px)"},{opacity:1, transform:"translateY(0)"}], {duration:180,easing:"ease-out"});
    }
    last = value;
    if (announce) {
      clearTimeout(timer);
      timer = setTimeout(() => { $("ledger-announcement").textContent = cc.fullName(c) + ": estimated annual net value " + cc.usd(value) + ", excluding welcome bonus."; }, 300);
    }
  }
  for (const el of [card,profile,credits]) el.addEventListener("change", () => update(true));
  range.addEventListener("input", () => update(false));
  range.addEventListener("change", () => update(true));
  update(false);
  $("ledger-controls").hidden = false;
  statement.classList.add("is-live");
})();
