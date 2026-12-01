// Tests for the value engine in shared/cards.js.  Run from the repo root:  node --test tests/*.test.mjs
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

test("every card has the fields the site relies on", () => {
  const ids = new Set();
  for (const c of CC.CARDS) {
    assert.ok(!ids.has(c.id), `duplicate id ${c.id}`);
    ids.add(c.id);
    assert.match(c.id, /^[a-z0-9-]+$/);
    for (const k of ["name", "issuer", "network", "rewardType", "creditTier"]) assert.ok(c[k], `${c.id}.${k}`);
    assert.equal(typeof c.annualFee, "number", `${c.id}.annualFee`);
    assert.ok(c.pointValue > 0, `${c.id}.pointValue`);
    assert.ok(c.colors?.length === 2, `${c.id}.colors`);
    assert.ok(c.bestFor?.length && c.notFor?.length, `${c.id} bestFor/notFor`);
    assert.ok(CC.issuerUrl(c), `${c.id}: issuer URL`);
    assert.ok(CC.issuerRule(c), `${c.id}: issuer rule`);
    assert.ok(CC.networkNote(c), `${c.id}: network note`);
    for (const k of Object.keys(c.earn)) assert.ok(CC.CATEGORIES[k], `${c.id}: unknown category ${k}`);
    for (const p of c.perks) assert.ok(CC.PERKS[p], `${c.id}: unknown perk ${p}`);
  }
});

test("pool lists only name real cards (or cards not listed yet)", () => {
  for (const [k, p] of Object.entries(CC.POOLS)) {
    for (const id of p.hubs) assert.ok(CC.byId(id), `${k} hub ${id}`);
    for (const id of p.feeders) if (CC.byId(id)) assert.equal(CC.poolOf(CC.byId(id)), k);
  }
});

test("one card alone: wallet rewards equal the single-card math", () => {
  for (const c of CC.CARDS) near(CC.walletRewards([c]).total, CC.yearlyRewards(c), c.id);
});

test("a feeder's points are worth the hub's value when both are held", () => {
  const fu = card("chase-freedom-unlimited"), csp = card("chase-sapphire-preferred");
  assert.equal(CC.pooledValue(fu, [fu]), 1);
  assert.equal(CC.pooledValue(fu, [fu, csp]), csp.pointValue);
  assert.equal(CC.poolHub(fu, [fu, csp]), csp);
  // Freedom Unlimited's 1.5x on "everything else" is worth 2.25¢ next to a Sapphire,
  // so it beats Sapphire Preferred's 1x there.
  const r = CC.walletRewards([fu, csp]);
  assert.equal(r.cats.other[0].card, fu);
  near(r.cats.other[0].cents, 2.25, "FU other cents");
  // The same pair is worth more than if Freedom Unlimited's points couldn't be moved.
  const fuAlone = { ...fu, id: "not-pooled" };
  assert.ok(CC.walletOngoing([fu, csp]) > CC.walletOngoing([fuAlone, csp]) + 50);
});

test("category caps spill over to the next-best card", () => {
  const gold = card("amex-gold"), dc = card("citi-double-cash");
  const spend = { dining: 0, groceries: 3000, hotels: 0, airfare: 0, gas: 0, streaming: 0, other: 0 }; // $36K/yr
  const r = CC.walletRewards([gold, dc], spend);
  const g = r.cats.groceries.find((u) => u.card === gold), d = r.cats.groceries.find((u) => u.card === dc);
  assert.equal(g.spend, 25000);
  assert.equal(d.spend, 11000);
});

test("best combos: bigger wallets are never worth less, and kept cards stay in", () => {
  const pool = CC.CARDS.filter((c) => !c.business);
  let prev = -Infinity;
  for (const size of [1, 2, 3]) {
    const best = CC.bestCombos({ pool, size, limit: 1 })[0];
    assert.equal(best.cards.length, size);
    assert.ok(best.score >= prev - 1e-6, `size ${size}`);
    prev = best.score;
  }
  const keep = [card("chase-freedom-unlimited")];
  const r = CC.bestCombos({ pool, size: 1, keep, limit: 3 });
  for (const x of r) assert.ok(x.group.includes(keep[0]));
});

test("break-even spending: no-fee cards are 0, fee cards a positive amount or null", () => {
  assert.equal(CC.breakEven(card("citi-double-cash")), 0);
  const be = CC.breakEven(card("chase-sapphire-reserve"));
  assert.ok(be === null || be > 0);
  // At the break-even spending the card and the best no-fee card are (about) equal.
  const csp = card("chase-sapphire-preferred");
  const m = CC.breakEven(csp);
  if (m) {
    const s = CC.scaleSpend(CC.DEFAULT_SPEND, m);
    const nf = CC.bestNoFeeFor(s, { except: csp.id });
    assert.ok(Math.abs(CC.ongoingValue(csp, s) - nf.v) < 2);
  }
});

test("scaleSpend keeps the mix and hits the total", () => {
  const s = CC.scaleSpend(CC.DEFAULT_SPEND, 4140);
  near(CC.monthlyTotal(s), 4140, "total");
  near(s.groceries / s.dining, CC.DEFAULT_SPEND.groceries / CC.DEFAULT_SPEND.dining, "mix");
});

test("offer watch entries point at real cards", () => {
  const kinds = new Set(["up", "down", "easier", "harder", "new"]);
  for (const e of CC.OFFER_LOG) {
    assert.ok(CC.byId(e.id), `offer log: no card ${e.id}`);
    assert.ok(kinds.has(e.kind), `offer log: kind ${e.kind}`);
    assert.ok(!Number.isNaN(Date.parse(e.date)), `offer log: date ${e.date}`);
    assert.ok(e.now, `offer log: ${e.id} needs "now"`);
  }
});
