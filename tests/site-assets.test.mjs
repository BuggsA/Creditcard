// CardCove's pages link CSS/JS as /file.css?v=<hash of the file> so a release never mixes new HTML
// with cached old assets. Fails if a CSS/JS file changed without re-running
// node scripts/build-cardcove-pages.mjs.  Run from the repo root:  node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const ROOT = new URL("../c-explorer/public/", import.meta.url);
const htmlFiles = (dir) => readdirSync(dir).flatMap((name) => {
  const u = new URL(name + (statSync(new URL(name, dir)).isDirectory() ? "/" : ""), dir);
  return u.href.endsWith("/") ? htmlFiles(u) : u.href.endsWith(".html") ? [u] : [];
});
const hash = (file) => createHash("sha256").update(readFileSync(new URL(file, ROOT))).digest("hex").slice(0, 10);

test("every CardCove page links its CSS and JS with the current content hash", () => {
  const files = htmlFiles(ROOT);
  assert.ok(files.length > 100, "expected the generated pages");
  const problems = [];
  for (const f of files) {
    const html = readFileSync(f, "utf8");
    for (const [, attr, file, v] of html.matchAll(/\b(href|src)="\/([\w.-]+\.(?:css|js))(?:\?v=([0-9a-f]+))?"/g)) {
      if (!existsSync(new URL(file, ROOT))) problems.push(`${f.pathname}: ${attr}=/${file} does not exist`);
      else if (v !== hash(file)) problems.push(`${f.pathname}: /${file} ${v ? `has stale ?v=${v}` : "has no ?v="}`);
    }
  }
  assert.deepEqual(problems.slice(0, 10), [], "run node scripts/build-cardcove-pages.mjs");
});
