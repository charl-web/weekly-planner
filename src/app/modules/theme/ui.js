// Theme: appearance, accent colour and spacing, applied over the planner's own colours.
(() => {
  const S = WP.settings.theme || {};
  const root = document.documentElement;
  if (S.mode === "light" || S.mode === "dark") root.dataset.theme = S.mode; else delete root.dataset.theme;
  root.dataset.layout = S.layout || "auto"; root.dataset.fit = S.fit || "auto";
  if (typeof renderAll === "function") setTimeout(renderAll, 0);
  const ACC = { green: ["#1f7a4d", "#e5f3eb", "#5cc78f", "#1c3326"], purple: ["#6b3fb8", "#efe8fa", "#b49cf5", "#2b2245"], orange: ["#b35400", "#fbeedf", "#f0a94a", "#3a2a17"], pink: ["#b8326f", "#fae6ef", "#f58cbc", "#3d1e2c"], teal: ["#0f7b7b", "#e0f3f3", "#5cc7c7", "#173434"] };
  const a = ACC[S.accent];
  let css = "";
  if (a) css += `:root{--accent:${a[0]};--accent-soft:${a[1]}} @media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--accent:${a[2]};--accent-soft:${a[3]}}} :root[data-theme="dark"]{--accent:${a[2]};--accent-soft:${a[3]}}`;
  if (S.density === "compact") css += `body{font-size:13px} .row-item{padding:6px 8px!important;gap:4px!important} .panel{padding:10px!important} .day-head{padding:5px 8px!important} .btn{padding:4px 9px} header{margin-bottom:6px!important}`;
  if (css) { const st = document.createElement("style"); st.dataset.module = "theme"; st.textContent = css; document.head.append(st); }
})();
