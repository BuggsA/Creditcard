// Light/dark toggle. The page head already applied a saved choice (cc-theme) before paint;
// with no choice saved, the device setting decides.
(function () {
  const root = document.documentElement;
  const dark = () => (root.dataset.theme ? root.dataset.theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  const paint = () => { if (meta) meta.content = dark() ? "#081014" : "#f4f2ea"; document.querySelectorAll(".theme-btn").forEach((b) => b.setAttribute("aria-label", dark() ? "Switch to light theme" : "Switch to dark theme")); };
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".theme-btn")) return;
    root.dataset.theme = dark() ? "light" : "dark";
    try { localStorage.setItem("cc-theme", root.dataset.theme); } catch (err) {}
    paint();
  });
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", paint);
  // Safari restores pages from its back/forward cache: pick up a theme changed on another page.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    try { const t = localStorage.getItem("cc-theme"); if (t) root.dataset.theme = t; } catch (err) {}
    paint();
  });
  paint();
})();
