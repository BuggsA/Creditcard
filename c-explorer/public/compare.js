// /compare/: pick two cards → the head-to-head page if we have one, otherwise the calculator's compare view.
(function () {
  const form = document.getElementById("cmp-form");
  const a = document.getElementById("cmp-a"), b = document.getElementById("cmp-b");
  const pairs = new Set(window.CMP_PAIRS || []);
  const sync = () => {
    for (const [sel, other] of [[a, b], [b, a]]) for (const o of sel.options) o.disabled = !!o.value && o.value === other.value;
  };
  a.onchange = b.onchange = sync;
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!a.value || !b.value || a.value === b.value) return;
    const slug = pairs.has(`${a.value}-vs-${b.value}`) ? `${a.value}-vs-${b.value}` : pairs.has(`${b.value}-vs-${a.value}`) ? `${b.value}-vs-${a.value}` : null;
    let spend = "";
    try { const s = JSON.parse(localStorage.getItem("cc-c-state") || "{}").spend; if (s) spend = "s=" + ["dining", "groceries", "hotels", "airfare", "gas", "streaming", "other"].map((k) => Math.round(s[k] || 0)).join(".") + "&"; } catch (err) {}
    location.href = slug ? `/compare/${slug}/` : `/calculator/#${spend || "s=300.500.80.100.150.40.900&"}cmp=${a.value},${b.value}`;
  };
})();
