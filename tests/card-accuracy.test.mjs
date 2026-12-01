// Regression tests for the card-accuracy corrections (see docs/card-accuracy-audit.md).
// Run from the repo root:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { window: {} };
vm.runInNewContext(readFileSync(new URL("../shared/cards.js", import.meta.url), "utf8"), ctx);
const CC = ctx.window.CC;
const card = (id) => {
  const c = CC.byId(id);
  assert.ok(c, `no card ${id}`);
  return c;
};
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} ≠ ${b}`);
const zero = {};
const low = { groceries: 100, dining: 50, gas: 50, other: 100 }; // $300 a month

test("rotating 5% categories are listed but never counted", () => {
  for (const id of ["chase-freedom-flex", "discover-it-cash-back"]) {
    const c = card(id);
    assert.ok(c.credits.some((x) => x.excluded), `${id} lists its rotating categories`);
    assert.equal(CC.creditsValue(c, zero), 0, id);
    assert.equal(CC.creditsValue(c, zero, true), 0, id);
  }
  assert.equal(CC.yearlyRewards(card("chase-freedom-flex"), zero), 0);
});

test("anniversary-only credits are left out of year one", () => {
  const vx = card("capital-one-venture-x");
  assert.equal(CC.creditsValue(vx, zero, true), 250); // travel credit only
  assert.equal(CC.creditsValue(vx, zero), 390); // + 10,000 anniversary miles
  assert.equal(CC.creditsValue(card("delta-gold"), zero, true), 50); // rideshare starts after first renewal
});

test("Cashback Match follows the visitor's spending", () => {
  const d = card("discover-it-cash-back");
  assert.equal(CC.bonusValue(d, zero), 0);
  assert.equal(CC.bonusValue(d, { other: 1000 }), 320); // $120 matched + $200
  assert.equal(CC.bonusValue(d, low), 236);
  assert.ok(CC.bonusValue(d) > CC.bonusValue(d, low), "typical spending earns a bigger match than light spending");
  assert.equal(CC.bonusValue(card("discover-it-miles"), low), 54);
  // A match always pays out, even when the spending isn't there for an extra cash bonus.
  assert.ok(CC.bonusCounts(card("discover-it-miles"), zero));
  assert.equal(CC.firstYearBonus(d, low), CC.bonusValue(d, low));
});

test("year-one earn rates apply to single cards and to wallets", () => {
  const c = card("bofa-customized-cash");
  assert.equal(CC.yearlyRewards(c, { dining: 100 }, true), 72);
  assert.equal(CC.yearlyRewards(c, { dining: 100 }), 36);
  assert.equal(CC.walletRewards([c], { dining: 100 }, true).total, 72);
  assert.equal(CC.walletRewards([c], { dining: 100 }).total, 36);
  assert.ok(CC.walletYear1([c], { dining: 100 }) > CC.walletOngoing([c], { dining: 100 }));
});

test("shared caps limit the combined categories, alone and in a wallet", () => {
  const cases = [
    ["bofa-customized-cash", { dining: 1000, groceries: 1000 }, 440], // $10k combined at 3%/2%, then 1%
    ["southwest-plus", { groceries: 500, gas: 500 }, 221], // $5k combined at 2x, then 1x
    ["marriott-boundless", { groceries: 500 }, 126],
  ];
  for (const [id, spend, expected] of cases) {
    const c = card(id);
    near(CC.yearlyRewards(c, spend), expected, `${id} alone`);
    near(CC.walletRewards([c], spend).total, expected, `${id} in a wallet`);
  }
});

test("intro APR text covers purchases and balance transfers", () => {
  assert.equal(CC.introAprText(card("citi-double-cash")), "0% on balance transfers for 18 months");
  assert.equal(CC.introAprText(card("citi-double-cash"), true), "0% BT · 18 mo");
  assert.equal(CC.introAprText(card("capital-one-quicksilver")), "0% for 15 months");
  assert.equal(CC.introAprText(card("chase-sapphire-reserve")), "");
});

test("eligibility notes are shown with the offer", () => {
  for (const id of ["capital-one-savor", "capital-one-quicksilver", "capital-one-ventureone"]) {
    assert.ok(CC.offerNotes(card(id)).includes(card(id).eligibilityNote), id);
  }
});

test("all four copies of the card data are identical", () => {
  const shared = readFileSync(new URL("../shared/cards.js", import.meta.url), "utf8");
  for (const dir of ["a-finder", "b-matchmaker", "c-explorer"]) {
    assert.equal(readFileSync(new URL(`../${dir}/public/cards.js`, import.meta.url), "utf8"), shared, `${dir}/public/cards.js is out of sync: run node scripts/sync-cards.mjs`);
  }
});
