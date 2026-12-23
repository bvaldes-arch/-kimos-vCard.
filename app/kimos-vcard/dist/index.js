/*
 * KIMOS vCard (kimos-vcard) — tarjeta de contacto virtual con QR.
 *
 * Edita la tarjeta, la ve en vivo tal como la verá quien escanea, y la
 * publica: el QR apunta a una página pública que sirve el propio KIMOS
 * (asset `card.html` + gateway `public.read`), sin backend a medida.
 *
 *   QR ──► {api}/api/apps/kimos-vcard/asset/card.html?i={instanceId}
 *            └─ lee /api/public/app/{instanceId}/definition  (solo `data`)
 *
 * También exporta la tarjeta como un único HTML autónomo para alojarla en
 * cualquier dominio (figit.ai/bryan, GitHub Pages, Netlify…).
 */

// Mantener en sincronía con manifest.json (y con el catálogo raíz).
const APP_VERSION = '2.4.0';
const APP_ID = 'kimos-vcard';
// App Android: viaja dentro del .kapp (assets/KIMOS-vCard.apk) y KIMOS la sirve.
const ANDROID_APK_ASSET = 'KIMOS-vCard.apk';

// Estilos de la app, también inyectados desde JS con su versión: KIMOS no
// recarga la página al actualizar una app y dejaba la hoja anterior.
const APP_CSS = "/* KIMOS vCard — interfaz de la app dentro de KIMOS (APP-SPEC §9).\n   Todo color sale de los tokens del tema del host: la app se re-marca sola. */\n.kimos-vcard {\n  --vx-fg: hsl(var(--foreground, 220 25% 10%));\n  --vx-muted: hsl(var(--muted-foreground, 215 16% 47%));\n  --vx-glass: hsl(var(--card, 0 0% 100%) / .72);\n  --vx-input: hsl(var(--background, 0 0% 100%) / .9);\n  --vx-border: hsl(var(--border, 214 32% 85%));\n  --vx-soft: hsl(var(--muted, 210 40% 96%));\n  --vx-accent: hsl(var(--primary, 221 100% 50%));\n  --vx-accent-fg: hsl(var(--primary-foreground, 0 0% 100%));\n  --vx-paper: #FFFFFF; /* papel blanco: logos y QR se leen siempre sobre blanco */\n  --vx-ok: #059669;\n  --vx-err: #DC2626;\n  --vx-stage-contacted: #0EA5E9;\n  --vx-stage-meeting: #8B5CF6;\n  --vx-radius: var(--radius, .75rem);\n  height: 100%;\n  min-height: 0;\n  display: flex;\n  flex-direction: column;\n  background: transparent;\n  color: var(--vx-fg);\n  font-family: var(--font-sans, Inter, system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif);\n  font-size: 13px;\n  overflow: hidden;\n}\n.dark .kimos-vcard { --vx-ok: #34D399; --vx-err: #F87171; }\n.kimos-vcard *, .kimos-vcard *::before, .kimos-vcard *::after { box-sizing: border-box; }\n\n.kimos-vcard .kvcx-top {\n  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px;\n  padding: 10px 14px; border-bottom: var(--border-width, 1px) solid var(--vx-border);\n  background: var(--vx-glass); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);\n}\n.kimos-vcard .kvcx-title { display: flex; align-items: center; gap: 8px; min-width: 0; }\n.kimos-vcard .kvcx-title strong { font-size: 14px; }\n.kimos-vcard .kvcx-ver { font-size: 10px; padding: 1px 6px; border-radius: 999px; background: var(--vx-soft); color: var(--vx-muted); }\n.kimos-vcard .kvcx-pill-ok { font-size: 11px; font-weight: 600; color: var(--vx-ok); }\n.kimos-vcard .kvcx-tabs { display: flex; gap: 2px; padding: 3px; border-radius: calc(var(--vx-radius) - 2px); background: var(--vx-soft); }\n.kimos-vcard .kvcx-tab { border: 0; background: none; color: var(--vx-muted); font: inherit; font-weight: 600; padding: 6px 12px; border-radius: calc(var(--vx-radius) - 4px); cursor: pointer; white-space: nowrap; }\n.kimos-vcard .kvcx-tab-on { background: hsl(var(--background, 0 0% 100%)); color: var(--vx-fg); box-shadow: var(--shadow-sm, 0 1px 2px rgba(0, 0, 0, .08)); }\n.kimos-vcard .kvcx-actions { display: flex; justify-content: flex-end; }\n.kimos-vcard .kvcx-seg { display: flex; border: var(--border-width, 1px) solid var(--vx-border); border-radius: calc(var(--vx-radius) - 2px); overflow: hidden; }\n.kimos-vcard .kvcx-seg button { border: 0; background: transparent; color: var(--vx-muted); font: inherit; padding: 5px 10px; cursor: pointer; }\n.kimos-vcard .kvcx-seg button.kvcx-on { background: var(--vx-accent); color: var(--vx-accent-fg); }\n\n.kimos-vcard .kvcx-error { display: flex; justify-content: space-between; gap: 10px; margin: 8px 14px 0; padding: 8px 12px; border-radius: var(--vx-radius);\n  color: var(--vx-err); background: hsl(var(--destructive, 0 84% 60%) / .1); border: 1px solid hsl(var(--destructive, 0 84% 60%) / .3); }\n.kimos-vcard .kvcx-error button { border: 0; background: none; color: inherit; font-size: 16px; cursor: pointer; }\n\n.kimos-vcard .kvcx-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(320px, 440px) 1fr; }\n.kimos-vcard .kvcx-editor { min-height: 0; overflow: auto; padding: 14px; border-right: var(--border-width, 1px) solid var(--vx-border); }\n.kimos-vcard .kvcx-preview { min-height: 0; overflow: auto; padding: 14px; display: flex; flex-direction: column; align-items: center; gap: 10px; }\n.kimos-vcard .kvcx-preview-k { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--vx-muted); }\n.kimos-vcard .kvcx-device { border-radius: 28px; overflow: hidden; border: 1px solid var(--vx-border); box-shadow: var(--shadow-md, 0 10px 30px -10px rgba(0, 0, 0, .3)); background: var(--vx-soft); }\n.kimos-vcard .kvcx-device-mobile { width: 390px; max-width: 100%; height: 780px; border-width: 8px; border-color: hsl(var(--foreground, 220 25% 10%) / .85); border-radius: 44px; }\n.kimos-vcard .kvcx-device-desktop { width: 100%; max-width: 1000px; height: 720px; border-radius: 14px; }\n.kimos-vcard .kvcx-device-screen { width: 100%; height: 100%; overflow: auto; }\n.kimos-vcard .kvcx-device-mobile .kvcx-device-screen { border-radius: 36px; }\n.kimos-vcard .kvcx-device-screen > .kvc { min-height: 100%; }\n\n.kimos-vcard .kvcx-pane { display: grid; gap: 14px; }\n.kimos-vcard .kvcx-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }\n.kimos-vcard .kvcx-field { display: grid; gap: 4px; min-width: 0; }\n.kimos-vcard .kvcx-wide { grid-column: 1 / -1; }\n.kimos-vcard .kvcx-label { font-size: 11px; font-weight: 600; color: var(--vx-muted); }\n.kimos-vcard .kvcx-help { font-size: 11px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-input { width: 100%; font: inherit; color: var(--vx-fg); background: var(--vx-input); border: var(--border-width, 1px) solid hsl(var(--input, 214 32% 85%)); border-radius: calc(var(--vx-radius) - 2px); padding: 7px 9px; resize: vertical; }\n.kimos-vcard .kvcx-input:focus { outline: 2px solid hsl(var(--ring, 221 100% 50%) / .5); outline-offset: 0; }\n.kimos-vcard .kvcx-sub { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--vx-muted); padding-top: 4px; border-top: 1px solid var(--vx-border); }\n\n.kimos-vcard .kvcx-row { display: flex; align-items: center; gap: 8px; }\n.kimos-vcard .kvcx-wrap { flex-wrap: wrap; }\n.kimos-vcard .kvcx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; font: inherit; font-weight: 600; padding: 7px 12px; cursor: pointer; text-decoration: none;\n  color: var(--vx-fg); background: hsl(var(--background, 0 0% 100%)); border: var(--border-width, 1px) solid var(--vx-border); border-radius: calc(var(--vx-radius) - 2px); }\n.kimos-vcard .kvcx-btn:hover { background: var(--vx-soft); }\n.kimos-vcard .kvcx-btn:disabled { opacity: .55; cursor: default; }\n.kimos-vcard .kvcx-btn-primary { background: var(--vx-accent); color: var(--vx-accent-fg); border-color: transparent; }\n.kimos-vcard .kvcx-btn-primary:hover { background: var(--vx-accent); filter: brightness(1.08); }\n.kimos-vcard .kvcx-btn-ghost { background: transparent; }\n\n.kimos-vcard .kvcx-img { display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-img-prev { width: 64px; height: 64px; flex: none; display: grid; place-items: center; border-radius: 12px; background: var(--vx-paper); border: 1px solid var(--vx-border); overflow: hidden; font-size: 10px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-img-prev img { max-width: 100%; max-height: 100%; object-fit: contain; }\n.kimos-vcard .kvcx-round { border-radius: 50%; }\n.kimos-vcard .kvcx-round img { width: 100%; height: 100%; object-fit: cover; }\n.kimos-vcard .kvcx-img-meta { display: grid; gap: 6px; }\n\n.kimos-vcard .kvcx-colors { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }\n.kimos-vcard .kvcx-color { display: flex; align-items: center; gap: 6px; font-size: 12px; }\n.kimos-vcard .kvcx-color input { width: 34px; height: 28px; padding: 0; border: 1px solid var(--vx-border); border-radius: 8px; background: none; cursor: pointer; }\n\n.kimos-vcard .kvcx-brand { display: grid; gap: 10px; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-brand-off small, .kimos-vcard .kvcx-brand-head small { display: block; color: var(--vx-muted); font-size: 11px; }\n.kimos-vcard .kvcx-brand-head { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }\n.kimos-vcard .kvcx-brand-list { display: grid; gap: 6px; }\n.kimos-vcard .kvcx-brand-opt { display: grid; grid-template-columns: 40px 1fr auto; align-items: center; gap: 10px; padding: 7px 9px; text-align: left; font: inherit; color: var(--vx-fg); cursor: pointer;\n  background: hsl(var(--background, 0 0% 100%)); border: 1px solid var(--vx-border); border-radius: calc(var(--vx-radius) - 2px); }\n.kimos-vcard .kvcx-brand-opt.kvcx-on { border-color: var(--vx-accent); box-shadow: 0 0 0 1px var(--vx-accent); }\n.kimos-vcard .kvcx-brand-opt img { width: 40px; height: 28px; object-fit: contain; background: var(--vx-paper); border-radius: 6px; }\n.kimos-vcard .kvcx-brand-ph { width: 40px; height: 28px; display: grid; place-items: center; border-radius: 6px; background: var(--vx-soft); font-weight: 700; }\n.kimos-vcard .kvcx-brand-name { font-weight: 600; display: flex; gap: 6px; align-items: center; min-width: 0; }\n.kimos-vcard .kvcx-brand-name em { font-style: normal; font-size: 10px; font-weight: 500; color: var(--vx-muted); }\n.kimos-vcard .kvcx-sws { display: flex; gap: 3px; }\n.kimos-vcard .kvcx-sw { width: 14px; height: 14px; border-radius: 4px; border: 1px solid hsl(var(--foreground, 0 0% 0%) / .15); }\n.kimos-vcard .kvcx-warns { margin: 0; padding-left: 18px; font-size: 11px; color: var(--vx-muted); }\n\n.kimos-vcard .kvcx-status { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 10px; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-status small { display: block; color: var(--vx-muted); font-size: 11px; }\n.kimos-vcard .kvcx-status-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--vx-muted); }\n.kimos-vcard .kvcx-ok .kvcx-status-dot { background: var(--vx-ok); box-shadow: 0 0 0 4px color-mix(in srgb, var(--vx-ok) 20%, transparent); }\n.kimos-vcard .kvcx-warn { margin: 0; font-size: 12px; color: var(--vx-err); }\n.kimos-vcard .kvcx-qr { display: flex; gap: 14px; align-items: center; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-qr-img { width: 132px; flex: none; padding: 6px; background: var(--vx-paper); border-radius: 12px; }\n.kimos-vcard .kvcx-qr-img svg { width: 100%; height: auto; display: block; }\n.kimos-vcard .kvcx-qr-meta { display: grid; gap: 6px; min-width: 0; }\n.kimos-vcard .kvcx-url { font-size: 11px; word-break: break-all; padding: 6px 8px; border-radius: 8px; background: var(--vx-soft); }\n\n.kimos-vcard .kvcx-test { margin: 0; font-size: 12px; font-weight: 600; }\n.kimos-vcard .kvcx-test-ok { color: var(--vx-ok); }\n.kimos-vcard .kvcx-test-bad { color: var(--vx-err); }\n\n.kimos-vcard .kvcx-preset { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px dashed var(--vx-border); }\n.kimos-vcard .kvcx-preset small { display: block; font-size: 11px; color: var(--vx-muted); }\n\n.kimos-vcard .kvcx-tpls { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; margin-top: 8px; }\n.kimos-vcard .kvcx-preset { flex-direction: column; align-items: stretch; }\n.kimos-vcard .kvcx-tpl { display: grid; gap: 2px; text-align: left; padding: 9px 10px; font: inherit; color: var(--vx-fg); cursor: pointer;\n  background: hsl(var(--background, 0 0% 100%)); border: 1px solid var(--vx-border); border-radius: calc(var(--vx-radius) - 2px); }\n.kimos-vcard .kvcx-tpl:hover { border-color: var(--vx-accent); }\n.kimos-vcard .kvcx-tpl small { font-size: 11px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-check { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); cursor: pointer; }\n.kimos-vcard .kvcx-check input { margin-top: 3px; }\n.kimos-vcard .kvcx-check small { display: block; font-size: 11px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-badge { margin-left: 6px; min-width: 18px; height: 18px; padding: 0 5px; display: inline-grid; place-items: center; border-radius: 999px; font-size: 10px; font-weight: 700; background: var(--vx-accent); color: var(--vx-accent-fg); }\n.kimos-vcard .kvcx-empty { display: grid; gap: 4px; padding: 24px 16px; text-align: center; border-radius: var(--vx-radius); border: 1px dashed var(--vx-border); }\n.kimos-vcard .kvcx-empty small { color: var(--vx-muted); font-size: 12px; }\n.kimos-vcard .kvcx-leads { display: grid; gap: 10px; }\n.kimos-vcard .kvcx-lead { display: grid; gap: 6px; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-lead-new { border-left: 3px solid var(--vx-accent); }\n.kimos-vcard .kvcx-lead-h { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }\n.kimos-vcard .kvcx-lead-st { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--vx-muted); }\n.kimos-vcard .kvcx-lead-new .kvcx-lead-st { color: var(--vx-accent); }\n.kimos-vcard .kvcx-lead-converted .kvcx-lead-st { color: var(--vx-ok); }\n.kimos-vcard .kvcx-lead-co { font-size: 12px; font-weight: 600; color: var(--vx-muted); }\n.kimos-vcard .kvcx-lead-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11.5px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-lead-msg { margin: 0; padding: 8px 10px; border-radius: 8px; background: var(--vx-soft); font-size: 12.5px; white-space: pre-wrap; }\n\n.kimos-vcard .kvcx-boot { margin: auto; display: grid; gap: 6px; text-align: center; padding: 40px 16px; }\n.kimos-vcard .kvcx-boot small { color: var(--vx-err); max-width: 420px; }\n.kimos-vcard .kvcx-share { display: grid; gap: 10px; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-share small { display: block; font-size: 11px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-share-img { width: 100%; border-radius: 10px; border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }\n.kimos-vcard .kvcx-kpis-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }\n.kimos-vcard .kvcx-kpi { display: grid; gap: 2px; padding: 10px 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); min-width: 0; }\n.kimos-vcard .kvcx-kpi span { font-size: 11px; font-weight: 600; color: var(--vx-muted); }\n.kimos-vcard .kvcx-kpi strong { font-size: 24px; line-height: 1.1; font-variant-numeric: tabular-nums; }\n.kimos-vcard .kvcx-kpi small { font-size: 11px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-chart { display: grid; gap: 8px; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-chart h4 { margin: 0; font-size: 12px; }\n.kimos-vcard .kvcx-bars { display: grid; gap: 6px; }\n.kimos-vcard .kvcx-bar-row { display: grid; grid-template-columns: 78px 1fr 34px; gap: 8px; align-items: center; font-size: 12px; }\n.kimos-vcard .kvcx-bar-t { height: 10px; border-radius: 999px; background: var(--vx-soft); overflow: hidden; }\n.kimos-vcard .kvcx-bar-f { display: block; height: 100%; border-radius: 999px; background: var(--vx-accent); min-width: 0; }\n.kimos-vcard .kvcx-bar-wa { background: var(--vx-ok); }\n.kimos-vcard .kvcx-bar-v { text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; }\n.kimos-vcard .kvcx-days svg { width: 100%; height: 140px; display: block; }\n.kimos-vcard .kvcx-day { fill: var(--vx-accent); }\n.kimos-vcard .kvcx-axis { stroke: var(--vx-border); stroke-width: 1; }\n.kimos-vcard .kvcx-axis-t { fill: var(--vx-muted); font-size: 10px; }\n.kimos-vcard .kvcx-refs { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: 12px; }\n.kimos-vcard .kvcx-refs li { display: flex; justify-content: space-between; gap: 8px; }\n\n@media (max-width: 860px) {\n  .kimos-vcard .kvcx-top { grid-template-columns: 1fr auto; }\n  .kimos-vcard .kvcx-tabs { grid-column: 1 / -1; grid-row: 2; overflow-x: auto; }\n  .kimos-vcard .kvcx-body { grid-template-columns: 1fr; overflow: auto; }\n  .kimos-vcard .kvcx-editor, .kimos-vcard .kvcx-preview { overflow: visible; border-right: 0; }\n  .kimos-vcard .kvcx-grid { grid-template-columns: 1fr; }\n}\n/* ── v2.0 ── */\n.kimos-vcard .kvcx-select { width: auto; max-width: 220px; padding: 6px 8px; }\n.kimos-vcard .kvcx-search { flex: 1; min-width: 180px; }\n.kimos-vcard .kvcx-chip { padding: 1px 7px; border-radius: 999px; background: var(--vx-soft); font-size: 10.5px; font-weight: 600; }\n.kimos-vcard .kvcx-fu { display: grid; gap: 8px; padding: 10px; border-radius: 10px; background: var(--vx-soft); }\n.kimos-vcard .kvcx-members { display: grid; gap: 8px; }\n.kimos-vcard .kvcx-member { display: grid; gap: 8px; padding: 10px 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-member-on { border-left: 3px solid var(--vx-accent); }\n.kimos-vcard .kvcx-member-h { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: 10px; align-items: center; }\n.kimos-vcard .kvcx-member-ph { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; background: var(--vx-soft); }\n.kimos-vcard .kvcx-member-ini { display: grid; place-items: center; font-weight: 700; color: var(--vx-muted); }\n.kimos-vcard .kvcx-member-t { display: grid; min-width: 0; }\n.kimos-vcard .kvcx-member-t small { font-size: 11px; color: var(--vx-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.kimos-vcard .kvcx-switch { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--vx-muted); cursor: pointer; white-space: nowrap; }\n.kimos-vcard .kvcx-steps { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: 12px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-preview-who { font-size: 12px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-preview-who button { border: 0; background: none; color: var(--vx-accent); font: inherit; cursor: pointer; text-decoration: underline; }\n/* ── v2.1: NFC ── */\n.kimos-vcard .kvcx-nfc-steps { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: 12.5px; }\n.kimos-vcard .kvcx-compare { display: grid; gap: 6px; padding: 12px; border-radius: var(--vx-radius); background: var(--vx-glass); border: 1px solid var(--vx-border); font-size: 12.5px; }\n.kimos-vcard .kvcx-compare ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 3px; }\n\n/* ── Informe y seguimiento (v2.4) ── */\n.kimos-vcard .kvcx-stage { font: inherit; font-size: 11px; font-weight: 700; color: var(--vx-fg); background: var(--vx-input); border: 1px solid var(--vx-border); border-radius: 999px; padding: 2px 8px; cursor: pointer; }\n.kimos-vcard .kvcx-lead-contacted { border-left: 3px solid var(--vx-stage-contacted); }\n.kimos-vcard .kvcx-lead-meeting { border-left: 3px solid var(--vx-stage-meeting); }\n.kimos-vcard .kvcx-lead-converted { border-left: 3px solid var(--vx-ok); }\n.kimos-vcard .kvcx-lead-lost, .kimos-vcard .kvcx-lead-archived { opacity: .78; }\n.kimos-vcard .kvcx-lead-due { box-shadow: inset 0 0 0 1px var(--vx-err); }\n.kimos-vcard .kvcx-chip-origin { background: color-mix(in srgb, var(--vx-accent) 14%, transparent); color: var(--vx-accent); }\n.kimos-vcard .kvcx-chip-due { background: color-mix(in srgb, var(--vx-err) 14%, transparent); color: var(--vx-err); }\n.kimos-vcard .kvcx-hist { font-size: 11.5px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-hist summary { cursor: pointer; font-weight: 600; }\n.kimos-vcard .kvcx-hist ul { margin: 6px 0 0; padding-left: 16px; display: grid; gap: 3px; }\n.kimos-vcard .kvcx-hist li { display: flex; flex-wrap: wrap; gap: 6px; }\n.kimos-vcard .kvcx-seg-s button { font-size: 11.5px; padding: 4px 8px; }\n.kimos-vcard .kvcx-reco ul { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: 12.5px; }\n.kimos-vcard .kvcx-reco { border-color: color-mix(in srgb, var(--vx-accent) 40%, var(--vx-border)); }\n.kimos-vcard .kvcx-bar-row .kvcx-bar-lw { white-space: nowrap; }\n.kimos-vcard .kvcx-bars:has(.kvcx-bar-lw) .kvcx-bar-row { grid-template-columns: minmax(150px, 210px) 1fr 34px; }\n.kimos-vcard .kvcx-table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }\n.kimos-vcard .kvcx-table th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: .04em; color: var(--vx-muted); padding: 4px 6px; border-bottom: 1px solid var(--vx-border); }\n.kimos-vcard .kvcx-table td { padding: 5px 6px; border-bottom: 1px solid var(--vx-soft); }\n.kimos-vcard .kvcx-table td:not(:first-child), .kimos-vcard .kvcx-table th:not(:first-child) { text-align: right; }\n.kimos-vcard .kvcx-stages { display: grid; grid-template-columns: repeat(auto-fit, minmax(88px, 1fr)); gap: 6px; }\n.kimos-vcard .kvcx-stage-k { display: grid; gap: 2px; padding: 8px 10px; border-radius: 10px; background: var(--vx-soft); border-left: 3px solid var(--vx-border); font-size: 11px; color: var(--vx-muted); }\n.kimos-vcard .kvcx-stage-k strong { font-size: 18px; color: var(--vx-fg); }\n.kimos-vcard .kvcx-due strong { color: var(--vx-err); font-size: 11px; }\n.kimos-vcard .kvcx-day-lead { fill: var(--vx-ok); }\n.kimos-vcard .kvcx-body-wide { grid-template-columns: minmax(0, 1fr); }\n.kimos-vcard .kvcx-body-wide .kvcx-editor { border-right: 0; }\n.kimos-vcard .kvcx-body-wide .kvcx-pane { max-width: 1100px; margin: 0 auto; width: 100%; }\n.kimos-vcard .kvcx-body-wide .kvcx-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }\n@media (max-width: 720px) { .kimos-vcard .kvcx-body-wide .kvcx-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }\n.kimos-vcard .kvcx-body-wide .kvcx-leads { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 10px; align-items: start; }\n";

/* ── Un solo núcleo (v1.3) ──
   El núcleo de la tarjeta (interfaz, QR, vCard) vive en assets/kvc-core.js y
   lo comparten la app, la página pública y el HTML exportado. Se carga una vez
   y se exige que su versión sea la de la app. */
function loadCore(shell) {
  const want = APP_VERSION;
  const g = globalThis;
  if (g.KVC && g.KVC.VERSION === want) return Promise.resolve(g.KVC);
  if (g.__kvcCoreLoading && g.__kvcCoreLoading.v === want) return g.__kvcCoreLoading.p;
  const p = new Promise((resolve, reject) => {
    let url;
    try { url = shell.assetUrl('kvc-core.js'); } catch (e) { reject(new Error('Este KIMOS no sirve los archivos de la app.')); return; }
    const sc = document.createElement('script');
    sc.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + encodeURIComponent(want);
    sc.async = true;
    sc.onload = () => (g.KVC && g.KVC.VERSION === want
      ? resolve(g.KVC)
      : reject(new Error('El núcleo cargado (v' + ((g.KVC && g.KVC.VERSION) || '?') + ') no coincide con la app v' + want + '. Recarga la página.')));
    sc.onerror = () => { g.__kvcCoreLoading = null; reject(new Error('No se pudo cargar kvc-core.js. Reinstala la app desde la Tienda.')); };
    document.head.appendChild(sc);
  });
  g.__kvcCoreLoading = { v: want, p };
  return p;
}

const TABS = [
  { id: 'perfil', label: 'Perfil' },
  { id: 'canales', label: 'Canales' },
  { id: 'marca', label: 'Marca' },
  { id: 'publicar', label: 'Publicar' },
  { id: 'prospectos', label: 'Prospectos' },
  { id: 'medicion', label: 'Informe' },
  { id: 'equipo', label: 'Equipo' },
  { id: 'nfc', label: 'NFC' },
];

/* ── Marca de la empresa (shell.brands) → tarjeta ──────────────────────
   La tarjeta asume la identidad de la marca elegida: color base y acento,
   color de texto, superficie suave, logotipos (sobre fondo claro) y la
   tipografía de títulos. Lo personal (nombre, WhatsApp, correo…) no se toca. */
function hexOk(x) { return /^#[0-9a-f]{6}$/i.test(String(x || '')); }
function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const WHITE = '#FFFFFF';
const BLACK = '#000000';

function brandToPatch(brand) {
  if (!brand) return null;
  const pal = Array.isArray(brand.palette) ? brand.palette : [];
  const byRole = (r) => { const c = pal.find((x) => x && x.role === r && hexOk(x.hex)); return c ? c.hex.toUpperCase() : ''; };
  const primary = hexOk((brand.baseColor || {}).hex) ? brand.baseColor.hex.toUpperCase() : byRole('base');
  if (!primary) return null;
  let accent = hexOk((brand.accentColor || {}).hex) ? brand.accentColor.hex.toUpperCase() : (byRole('accent') || byRole('baseAlt'));
  if (!accent || accent === primary) accent = mix(primary, WHITE, 0.35);
  let ink = byRole('text');
  if (!ink || lum(ink) > 0.12) ink = mix(primary, BLACK, 0.55);
  let soft = byRole('surface') || byRole('background');
  if (!soft || lum(soft) < 0.75) soft = mix(primary, WHITE, 0.87);

  const logos = Array.isArray(brand.logos) ? brand.logos.filter((l) => l && l.url) : [];
  const isMark = (l) => /iso|icon|ícono|mark|s[ií]mbolo|favicon|monogram/i.test((l.key || '') + ' ' + (l.name || ''));
  const onLight = (l) => l.background === 'light' || l.background === 'transparent' || l.background === 'color';
  const full = brand.logoLight || (logos.find((l) => onLight(l) && !isMark(l)) || {}).url || brand.logoDark || (logos[0] || {}).url || '';
  const mark = (logos.find((l) => isMark(l) && onLight(l)) || logos.find(isMark) || {}).url || full;
  const heading = (Array.isArray(brand.typography) ? brand.typography : []).find((f) => f && (f.usage === 'headings' || f.usage === 'body'));

  const patch = {
    brandId: brand.id || '',
    brandName: brand.name || '',
    theme: { primary, accent, ink, soft },
    font: heading ? String(heading.family || '') : '',
  };
  if (brand.name) patch.company = brand.name;
  if (brand.website) patch.website = brand.website;
  if (brand.tagline || brand.description) patch.motto = brand.tagline || brand.description;
  if (full) { patch.logo = full; patch.logoMark = mark; patch.logoWord = ''; }
  return patch;
}

function baseApi(shell) {
  try {
    const u = shell.assetUrl('x');
    const i = u.indexOf('/api/apps/');
    if (i > 0) return u.slice(0, i);
    if (i === 0) return typeof location !== 'undefined' ? location.origin : '';
  } catch (e) { /* host sin assetUrl */ }
  return typeof location !== 'undefined' ? location.origin : '';
}

function fileToDataUrl(file, kind) {
  // Foto: recorte cuadrado 480 px JPEG. Logos: hasta 640 px, PNG (transparencia).
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('No se pudo leer el archivo'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('La imagen no es válida'));
      img.onload = () => {
        const c = document.createElement('canvas');
        const g = c.getContext('2d');
        if (kind === 'photo') {
          const s = 480; c.width = s; c.height = s;
          const r = Math.max(s / img.naturalWidth, s / img.naturalHeight);
          const w = img.naturalWidth * r, hh = img.naturalHeight * r;
          g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
          g.drawImage(img, (s - w) / 2, (s - hh) / 2, w, hh);
          resolve(c.toDataURL('image/jpeg', 0.86));
        } else {
          const max = 640;
          const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
          g.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/png'));
        }
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

function dataUrlToFile(dataUrl, name) {
  const [head, b64] = dataUrl.split(',');
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], name, { type: mime });
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => resolve(''); fr.readAsDataURL(blob); });
}

/* ── Medición (v1.3) ──
   Resume las visitas que manda la tarjeta pública (canal 'visita') y los
   prospectos de un periodo. `days` = 0 → todo el historial. */
const CHANNELS = [
  ['whatsapp', 'WhatsApp'], ['email', 'Correo'], ['linkedin', 'LinkedIn'], ['website', 'Sitio web'],
  ['instagram', 'Instagram'], ['phone', 'Llamar'], ['maps', 'Ubicación'],
];
/* ── Informe (v2.4) ──
   Origen de cada apertura (?src= del QR o enlace que la trajo) y de cada
   prospecto (`via`), etapas del seguimiento y lo que la app Android anota. */
const ORIGINS = [
  ['qr', 'QR en pantalla'], ['pdf', 'QR del PDF'], ['lock', 'QR fondo de bloqueo'], ['app-qr', 'QR en la app o widget'],
  ['nfc', 'Etiqueta NFC'], ['app-nfc', 'NFC teléfono a teléfono'], ['link', 'Enlace compartido'],
  ['app', 'Anotado en la app'], ['', 'Directo o sin marca'],
];
const ORIGIN_LABEL = Object.fromEntries(ORIGINS);
const originOf = (src) => { const k = String(src || ''); return k in ORIGIN_LABEL ? k : (k.indexOf('app') === 0 ? 'app' : ''); };
const STAGES = [
  ['new', 'Nuevo'], ['contacted', 'Contactado'], ['meeting', 'Reunión'], ['converted', 'Cliente'], ['lost', 'Descartado'], ['archived', 'Archivado'],
];
const STAGE_LABEL = Object.fromEntries(STAGES);
const OPEN_STAGES = ['new', 'contacted', 'meeting'];
const MET_LABEL = { 'app-nfc': 'NFC', qr: 'QR', nfc: 'Etiqueta NFC', evento: 'Evento o reunión', referido: 'Referido', otro: 'Otro' };
/* Seguimiento pendiente: fecha acordada vencida, o «Nuevo» sin contactar en 48 h. */
function dueOf(l, nowMs) {
  const st = l.status || 'new';
  if (OPEN_STAGES.indexOf(st) < 0) return '';
  const next = Date.parse(l.nextAt || '');
  if (!isNaN(next)) return next <= nowMs ? 'vencido' : '';
  const t = Date.parse(l.createdAt || '');
  return st === 'new' && !isNaN(t) && nowMs - t > 48 * 3600000 ? 'sin respuesta' : '';
}
function summarize(visits, leads, days, now, member) {
  const end = now ? new Date(now) : new Date();
  if (member !== undefined && member !== null && member !== '*') {
    visits = (visits || []).filter((v) => String((v.d || {}).m || '') === member);
    leads = (leads || []).filter((l) => String((l.data || {}).for || '') === member);
  }
  const from = days ? new Date(end.getTime() - days * 86400000) : null;
  const inRange = (iso) => { const t = Date.parse(iso || ''); return !isNaN(t) && (!from || t >= from.getTime()); };
  const vs = (visits || []).filter((v) => inRange(v.at));
  // Los envíos de prueba desde la vista previa no cuentan como prospectos reales.
  const ls = (leads || []).filter((l) => inRange(l.createdAt) && ((l.data || {}).source || '') !== 'vista previa');
  const clicks = {};
  CHANNELS.forEach(([k]) => { clicks[k] = 0; });
  let opens = 0, saved = 0, shared = 0, qr = 0, mobile = 0, en = 0, touched = 0, nfc = 0, goes = 0;
  const refs = {};
  const origins = {};
  ORIGINS.forEach(([k]) => { origins[k] = { opens: 0, touched: 0, saved: 0, leads: 0, clients: 0 }; });
  const app = { nfc: 0, shares: 0, tags: 0, contacts: 0 };
  vs.forEach((v) => {
    const d = v.d || {};
    // Resumen que manda la app Android (no es una visita a la tarjeta).
    if (d.app === '1') {
      app.nfc += Number(d.nfc) || 0; app.shares += Number(d.shares) || 0; app.tags += Number(d.tags) || 0;
      return;
    }
    const o = origins[originOf(d.src)];
    const cs = String(d.clicks || '').split(',').filter(Boolean);
    if (d.visit === '1') {
      opens++; o.opens++;
      if (d.mobile === '1') mobile++;
      if (d.lang === 'en') en++;
      if (d.src === 'nfc' || d.src === 'app-nfc') nfc++;
      if (d.go) goes++;
      const r = d.ref ? String(d.ref).replace(/^www\./, '') : 'Directo o QR';
      refs[r] = (refs[r] || 0) + 1;
      if (cs.length || d.saved === '1') o.touched++;
    }
    if (cs.length) touched++;
    cs.forEach((c) => { if (c in clicks) clicks[c]++; });
    if (d.saved === '1') { saved++; o.saved++; }
    if (d.shared === '1') shared++;
    if (d.qr === '1') qr++;
  });
  const nowMs = end.getTime();
  const pipeline = {};
  STAGES.forEach(([k]) => { pipeline[k] = 0; });
  const due = [];
  const waits = [];
  let contacted = 0, meetings = 0, clients = 0;
  ls.forEach((l) => {
    const d = l.data || {};
    const st = l.status || 'new';
    pipeline[st] = (pipeline[st] || 0) + 1;
    const o = origins[d.source === 'app' ? 'app' : originOf(d.via)];
    o.leads++;
    if (st === 'converted') { o.clients++; clients++; }
    if (d.source === 'app') app.contacts++;
    if (l.contactedAt || ['contacted', 'meeting', 'converted'].indexOf(st) >= 0) contacted++;
    if (l.meetingAt || st === 'meeting' || (st === 'converted' && l.meetingAt)) meetings++;
    const c = Date.parse(l.contactedAt || ''), t = Date.parse(l.createdAt || '');
    if (!isNaN(c) && !isNaN(t) && c >= t) waits.push((c - t) / 3600000);
    const why = dueOf(l, nowMs);
    if (why) due.push({ id: l.id, name: d.name || '(sin nombre)', company: d.company || '', why, nextAt: l.nextAt || '', stage: st });
  });
  waits.sort((a, b) => a - b);
  const responseH = waits.length ? Math.round(waits[Math.floor((waits.length - 1) / 2)] * 10) / 10 : null;
  const n = days || 30;
  const daily = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = new Date(end.getTime() - i * 86400000).toISOString().slice(0, 10);
    daily.push({
      day,
      opens: vs.filter((v) => (v.d || {}).visit === '1' && (v.d || {}).app !== '1' && String(v.at).slice(0, 10) === day).length,
      leads: ls.filter((l) => String(l.createdAt).slice(0, 10) === day).length,
    });
  }
  const totalClicks = Object.keys(clicks).reduce((a, k) => a + clicks[k], 0);
  // «Match» = intercambio completo: la persona recibió tu tarjeta y tú tienes
  // sus datos (dejó el formulario o la anotaste en la app).
  const matches = ls.length;
  const engaged = Math.min(opens, ORIGINS.reduce((a, [k]) => a + origins[k].touched, 0));
  return {
    opens, totalClicks, clicks, saved, shared, qr, leads: ls.length,
    conversion: opens ? Math.min(100, Math.round((ls.length / opens) * 1000) / 10) : 0,
    mobile, en, refs, daily, touched, nfc, goes, origins, app, pipeline, due, responseH,
    matches, contacted, meetings, clients, engaged,
    funnel: [['Aperturas de la tarjeta', opens], ['Interactuaron (canal o guardar)', engaged], ['Matches (tienes sus datos)', matches],
      ['Contactados', contacted], ['Reuniones', meetings], ['Clientes', clients]],
  };
}
/* Recomendaciones del informe: reglas simples y verificables sobre los números. */
function insights(st) {
  const out = [];
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const rows = ORIGINS.map(([k, label]) => Object.assign({ k, label }, st.origins[k])).filter((r) => r.opens >= 3);
  const best = rows.slice().sort((a, b) => (b.leads / b.opens) - (a.leads / a.opens))[0];
  if (best && best.leads) out.push('Tu origen que más convierte es «' + best.label + '»: ' + pct(best.leads, best.opens) + '% de sus aperturas terminó en un match. Úsalo más.');
  const top = rows.slice().sort((a, b) => b.opens - a.opens)[0];
  if (top && (!best || top.k !== best.k)) out.push('«' + top.label + '» trae más aperturas (' + top.opens + '), pero convierte menos: agrega una invitación a dejar tus datos cuando lo uses.');
  if (st.opens >= 10 && st.leads / st.opens < 0.05) out.push('Menos del 5% de las aperturas deja sus datos: activa «Déjame tus datos» y menciónalo al compartir tu tarjeta.');
  if (st.due.length) out.push(st.due.length + (st.due.length === 1 ? ' seguimiento está pendiente' : ' seguimientos están pendientes') + ': contáctalos hoy (pestaña Prospectos).');
  if (st.responseH !== null && st.responseH > 24) out.push('Respondes en ' + st.responseH + ' h (mediana). Contestar el mismo día multiplica las reuniones.');
  if (st.responseH !== null && st.responseH <= 24) out.push('Buen ritmo: respondes en ' + st.responseH + ' h (mediana).');
  if (st.matches && st.contacted < st.matches) out.push((st.matches - st.contacted) + ' de ' + st.matches + ' matches aún no han sido contactados.');
  const wa = st.clicks.whatsapp || 0;
  if (st.totalClicks >= 5 && wa / st.totalClicks >= 0.5) out.push('WhatsApp concentra el ' + pct(wa, st.totalClicks) + '% de los toques: tenlo siempre a mano para responder.');
  if (!st.nfc && !st.app.nfc && st.opens >= 5) out.push('Aún no hay aperturas por NFC: graba una tarjeta o sticker, o comparte desde la app Android.');
  if (!out.length) out.push('Aún hay pocos datos para recomendar. Comparte tu QR y tu tarjeta NFC esta semana y vuelve a mirar.');
  return out;
}
const csvCell = (v) => { const t = String(v == null ? '' : v); return /[",\n;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function leadsCsv(list, memberName) {
  const head = ['Fecha', 'Nombre', 'Empresa', 'Correo', 'Teléfono', 'Origen', 'Cómo se conocieron', 'Lugar', 'Para', 'Etapa', 'Próximo seguimiento', 'Contactado', 'Mensaje o nota'];
  const rows = (list || []).map((l) => {
    const d = l.data || {};
    return [l.createdAt, d.name, d.company, d.email, d.phone, ORIGIN_LABEL[d.source === 'app' ? 'app' : originOf(d.via)], d.met ? MET_LABEL[d.met] || d.met : '', d.place || '',
      memberName ? memberName(d.for || '') : d.for || '', STAGE_LABEL[l.status || 'new'] || l.status, l.nextAt || '', l.contactedAt || '', d.message || ''];
  });
  return '\ufeff' + [head].concat(rows).map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export default function mount(shell) {
  const React = globalThis.React;
  const h = React.createElement;
  const { useState, useEffect, useRef, useMemo } = React;

  const instanceId = (shell.app && shell.app.instanceId) || '';
  const resolveAsset = (name) => { try { return shell.assetUrl(name); } catch (e) { return name; } };

  let KVC = null;
  let coreErr = '';

  /* ── Estado (un modelo en el closure; UI y agente mutan lo mismo) ── */
  let model = { profile: null, team: [], published: false, publishedAt: '', loaded: false };
  let ui = { tab: 'perfil', device: 'mobile', busy: '', error: '' };
  const listeners = new Set();
  let leads = { list: [], visits: [], loaded: false, error: '' };
  let directory = { list: [], loaded: false, loading: false, error: '' };
  const emit = () => listeners.forEach((l) => l({ model, ui, leads, directory }));
  let saveT = null;
  let pubT = null;
  let disposed = false;

  function setUi(patch) { ui = Object.assign({}, ui, patch); emit(); }
  function commit(next, opts) {
    model = Object.assign({}, model, next);
    emit();
    clearTimeout(saveT);
    saveT = setTimeout(save, 600);
    if (model.published && !(opts && opts.noPublish)) {
      clearTimeout(pubT);
      pubT = setTimeout(() => { void publish(true); }, 1500);
    }
  }
  function updateProfile(patch) {
    const p = Object.assign({}, model.profile, patch);
    if (patch.theme) p.theme = Object.assign({}, model.profile.theme, patch.theme);
    commit({ profile: KVC.normalize(p) });
  }

  /* ── Equipo (v2.0) ── cada persona: { key, on, profile (solo lo personal) } */
  function cleanTeam(t) {
    return (Array.isArray(t) ? t : []).filter((x) => x && /^[\w-]{1,64}$/.test(String(x.key || ''))).map((x) => {
      const prof = {};
      KVC.PERSONAL_KEYS.forEach((k) => { if (x.profile && typeof x.profile[k] === 'string') prof[k] = x.profile[k].slice(0, k === 'photo' ? 800000 : 400); });
      return { key: String(x.key), on: x.on !== false, profile: prof };
    }).slice(0, 300);
  }
  function memberUrl(key) { return kimosUrl() ? kimosUrl() + '&m=' + encodeURIComponent(key) : ''; }
  function memberProfile(mem) { return KVC.teamMerge(model.profile, mem.profile); }
  function setTeam(next) { commit({ team: cleanTeam(next) }); }
  function upsertMember(key, patch, on) {
    const t = model.team.slice();
    const i = t.findIndex((x) => x.key === key);
    if (i < 0) t.push({ key, on: on !== false, profile: patch });
    else t[i] = { key, on: on === undefined ? t[i].on : on, profile: Object.assign({}, t[i].profile, patch) };
    setTeam(t);
  }
  function keyFor(actor) { return String(actor.id || actor.email || '').toLowerCase().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'p' + Date.now(); }
  function personalFromActor(a) {
    const name = String(a.displayName || a.name || a.email || '').trim();
    const phone = String(a.phone || '');
    return {
      name, firstName: name.split(' ')[0] || '', lastName: name.split(' ').slice(1).join(' '),
      title: String(a.description || ''), email: String(a.email || '').toLowerCase(), phone, whatsapp: phone.replace(/\D/g, ''),
      photo: String(a.photoUrl || ''),
    };
  }
  async function loadDirectory() {
    if (directory.loading) return;
    directory = Object.assign({}, directory, { loading: true, error: '' }); emit();
    try {
      if (typeof shell.authFetch !== 'function') throw new Error('Este KIMOS no permite leer el directorio desde apps.');
      const r = await shell.authFetch('/api/identity/actors', { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const list = (j.actors || []).filter((a) => a && (a.type || 'human') === 'human' && a.active !== false)
        .sort((x, y) => String(x.displayName || x.email).localeCompare(String(y.displayName || y.email), 'es'));
      directory = { list, loaded: true, loading: false, error: '' };
    } catch (e) {
      directory = { list: [], loaded: true, loading: false, error: 'No se pudo leer el directorio: ' + String((e && e.message) || e) };
    }
    emit();
  }

  async function save() {
    if (!instanceId || disposed) return;
    try {
      await shell.saveData({ v: 1, profile: model.profile, team: model.team, published: model.published, publishedAt: model.publishedAt });
    } catch (e) {
      setUi({ error: 'No se pudo guardar: ' + String((e && e.message) || e) });
    }
  }

  /* Marcas del tenant: TODAS, para elegir (una empresa puede tener submarcas). */
  let brands = { list: [], currentId: '', loaded: false, error: '' };
  async function loadBrands() {
    if (!shell.brands || !shell.brands.list) { brands = Object.assign({}, brands, { loaded: true }); emit(); return; }
    try {
      const r = await shell.brands.list();
      brands = { list: (r && r.brands) || [], currentId: (r && r.currentId) || '', loaded: true, error: '' };
    } catch (e) {
      brands = Object.assign({}, brands, { loaded: true, error: 'No se pudieron leer las marcas.' });
    }
    emit();
  }
  function applyBrand(brand, quiet) {
    const patch = brandToPatch(brand);
    if (!patch) { if (!quiet) shell.notify({ level: 'warn', text: 'Esa marca no define un color base: complétala en la app Marcas.' }); return false; }
    updateProfile(patch);
    if (!quiet) shell.notify({ level: 'success', text: 'Tarjeta con la identidad de ' + (brand.name || 'la marca') });
    return true;
  }

  /* Instancia nueva en OTRA empresa: la tarjeta nace con la persona conectada
     (/api/identity/me) y con la marca por defecto del tenant, no con FIGIT. */
  /* Persona conectada (/api/identity/me), una sola lectura. */
  let mePromise = null;
  function fetchMe() {
    if (!mePromise) {
      mePromise = (async () => {
        try {
          if (typeof shell.authFetch !== 'function') return null;
          const res = await shell.authFetch('/api/identity/me', { cache: 'no-store' });
          return res.ok ? await res.json() : null;
        } catch (e) { return null; }
      })();
    }
    return mePromise;
  }
  const fold = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  /* ¿La persona conectada es la del perfil de fábrica (Bryan · FIGIT.ai)? */
  function isOwner(me) {
    if (!me) return false;
    const def = KVC.DEFAULT_PROFILE;
    const email = String(me.email || '').toLowerCase();
    const meName = fold(me.displayName || me.name);
    return email === def.email || (!!meName && fold(def.name).indexOf(meName.split(' ').slice(0, 2).join(' ')) === 0);
  }
  /* Datos personales desde la identidad de KIMOS (o vacíos). */
  function personFromMe(me) {
    if (!me) return {};
    const name = String(me.displayName || me.name || '').trim();
    const phone = String(me.phone || '');
    const first = name.split(' ')[0] || '';
    return {
      name, firstName: first, lastName: name.split(' ').slice(1).join(' '),
      title: String(me.description || ''), email: String(me.email || '').toLowerCase(), phone, whatsapp: phone.replace(/\D/g, ''),
      whatsappMsg: first ? 'Hola ' + first + ', te contacto desde tu tarjeta digital.' : '',
      whatsappMsgEn: first ? 'Hi ' + first + ", I'm reaching out from your digital card." : '',
      photo: String(me.photoUrl || ''), location: String(me.location || ''),
    };
  }
  /* La identidad visual de FIGIT de fábrica, sin los datos personales de Bryan. */
  function figitBranding() {
    const d = KVC.DEFAULT_PROFILE;
    return { company: d.company, website: d.website, instagram: d.instagram, logo: d.logo, logoMark: d.logoMark, logoWord: d.logoWord,
      motto: d.motto, mottoEn: d.mottoEn, theme: d.theme, hashtag: d.hashtag, brandId: '', brandName: 'FIGIT.ai' };
  }

  /* ── Plantillas (v1.2) ──
     · «FIGIT · Bryan (fábrica)»: la tarjeta original completa.
     · «En blanco»: solo la persona conectada.
     · Una por cada marca del registro de KIMOS: persona conectada + esa marca.
     Se conserva siempre el dominio propio (publicUrl). */
  async function buildTemplate(kind, brand) {
    const keep = { publicUrl: model.profile.publicUrl, leadForm: model.profile.leadForm };
    if (kind === 'figit') return KVC.normalize(Object.assign({}, KVC.DEFAULT_PROFILE, keep));
    const me = await fetchMe();
    let p = Object.assign({}, KVC.EMPTY_PROFILE, personFromMe(me), keep);
    if (kind === 'brand' && brand) {
      if (/figit/i.test(brand.name || '') && !brandToPatch(brand)) p = Object.assign(p, figitBranding());
      else p = Object.assign(p, brandToPatch(brand) || {});
    }
    return KVC.normalize(p);
  }

  /* Instancia nueva: el dueño recibe su tarjeta FIGIT; cualquier otra persona
     recibe una tarjeta en blanco con SUS datos y la marca de su empresa. Los
     datos de Bryan nunca aparecen en la tarjeta de otra persona. */
  async function seedNewInstance() {
    const me = await fetchMe();
    if (isOwner(me)) return;
    let p = Object.assign({}, KVC.EMPTY_PROFILE, personFromMe(me));
    let cur = null;
    if (shell.brands && shell.brands.current) {
      try { cur = await shell.brands.current(); } catch (e) { cur = null; }
    }
    if (cur && /figit/i.test(cur.name || '')) p = Object.assign(p, figitBranding(), brandToPatch(cur) ? { theme: brandToPatch(cur).theme } : {});
    else if (cur && brandToPatch(cur)) p = Object.assign(p, brandToPatch(cur));
    commit({ profile: KVC.normalize(p) });
  }

  async function load() {
    if (!instanceId) { model = Object.assign({}, model, { loaded: true }); emit(); return; }
    let fresh = true;
    try {
      const d = await shell.loadData();
      if (d && d.profile) {
        fresh = false;
        model = Object.assign({}, model, {
          profile: KVC.normalize(d.profile), team: cleanTeam(d.team), published: d.published === true, publishedAt: d.publishedAt || '',
        });
      }
    } catch (e) { /* instancia nueva */ }
    if (fresh) await seedNewInstance();
    model = Object.assign({}, model, { loaded: true });
    emit();
  }

  /* ── Enlace público ── */
  function gatewayUrl(channel) {
    if (!instanceId) return '';
    return baseApi(shell) + '/api/public/app/' + encodeURIComponent(instanceId) + '/submit/' + channel;
  }
  function kimosUrl() {
    if (!instanceId) return '';
    return baseApi(shell) + '/api/apps/' + APP_ID + '/asset/card.html?i=' + encodeURIComponent(instanceId);
  }
  /* Destino del QR: siempre una URL https pública y abrible desde otro
     teléfono. Un dominio propio inválido NO se usa (se avisa en Publicar). */
  function qrTarget() {
    const cands = [model.profile.publicUrl, kimosUrl(), model.profile.website];
    return cands.find((u) => u && KVC.checkQrUrl(u).ok) || kimosUrl() || 'https://figit.ai';
  }

  /* Prueba real del enlace: el QR de KIMOS se comprueba pidiendo lo mismo
     que pedirá el teléfono que escanee (la definición pública) y mirando que
     traiga ESTA tarjeta. Un dominio propio solo puede comprobarse que responde. */
  async function testLink() {
    const url = qrTarget();
    const chk = KVC.checkQrUrl(url);
    if (!chk.ok) return { ok: false, text: chk.reason };
    if (url === kimosUrl()) {
      if (!model.published) return { ok: false, text: 'El QR apunta a tu página de KIMOS, pero la tarjeta aún no está publicada: quien escanee verá «no publicada».' };
      try {
        const r = await fetch(baseApi(shell) + '/api/public/app/' + encodeURIComponent(instanceId) + '/definition', { cache: 'no-store' });
        if (!r.ok) return { ok: false, text: 'La página pública respondió ' + r.status + '. Vuelve a publicar.' };
        const j = await r.json();
        const pub = j && j.data && j.data.profile;
        if (!pub || pub.name !== model.profile.name) return { ok: false, text: 'La página pública aún muestra datos anteriores. Espera unos segundos y prueba otra vez.' };
        return { ok: true, text: 'Verificado: el QR abre la tarjeta de ' + pub.name + ' con ' + KVC.channels(KVC.normalize(pub)).length + ' canales de contacto.' };
      } catch (e) {
        return { ok: false, text: 'No se pudo comprobar: ' + String((e && e.message) || e) };
      }
    }
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store' });
      return { ok: true, text: 'El dominio responde. Ábrelo una vez en tu teléfono para confirmar que muestra tu tarjeta.' + (chk.warn ? ' ' + chk.warn : '') };
    } catch (e) {
      return { ok: false, text: 'El dominio no responde: el QR no abriría nada. Revisa la dirección o súbele el HTML exportado.' };
    }
  }

  /* Imágenes subidas: con `shell.files` pasan a URL pública (no ocupan el
     documento); sin él quedan embebidas como data: comprimido. */
  async function storeImage(dataUrl, name) {
    if (shell.files && shell.files.upload) {
      try {
        return await shell.files.upload(dataUrlToFile(dataUrl, name), { folder: 'tarjeta', maxMB: 4 });
      } catch (e) { /* sin cuota o permiso: se embebe */ }
    }
    return dataUrl;
  }

  async function publish(enabled) {
    if (!instanceId || !shell.items) {
      setUi({ error: 'Abre la app como documento (🗂️ Nuevo) para poder publicarla.' });
      return false;
    }
    const definicion = {
      kind: 'definition',
      public: {
        enabled: !!enabled,
        // «Déjame tus datos»: el gateway acepta envíos solo en el canal 'lead'.
        // 'lead' queda abierto aunque el formulario esté apagado: la app Android
        // de cada persona anota ahí los contactos que hace en persona.
        channels: ['lead'].concat(model.profile.stats === 'on' ? ['visita'] : []),
        // Lo que ve el mundo: SOLO la tarjeta. Es información de contacto
        // pensada para compartirse; nada más de la instancia sale de aquí.
        data: enabled ? {
          profile: model.profile, leads: model.profile.leadForm === 'on', stats: model.profile.stats === 'on',
          // Equipo: solo lo personal de cada uno; la marca la pone la tarjeta principal.
          team: model.team.filter((x) => x.on).map((x) => ({ key: x.key, profile: x.profile })),
          app: APP_ID, version: APP_VERSION,
        } : {},
      },
    };
    try {
      const existentes = await shell.items.list();
      const previo = (existentes || []).find((it) => it && it.id === 'definition');
      if (previo) await shell.items.update('definition', definicion);
      else await shell.items.create(Object.assign({ id: 'definition' }, definicion));
      commit({ published: !!enabled, publishedAt: enabled ? new Date().toISOString() : '' }, { noPublish: true });
      setUi({ error: '' });
      return true;
    } catch (e) {
      setUi({ error: 'No se pudo publicar: ' + String((e && e.message) || e) });
      return false;
    }
  }

  /* ── Prospectos (v1.2) ──
     Lo que envían desde «Déjame tus datos» llega por el gateway como item
     (kind 'submission', channel 'lead'). Aquí se listan, se contactan y se
     pasan a Clientes con shell.records (identidad compartida, sin duplicar). */
  async function loadLeads() {
    if (!instanceId || !shell.items || disposed) return;
    try {
      const all = await shell.items.list();
      const subs = (all || []).filter((it) => it && it.id !== 'definition' && (it.kind || '') === 'submission');
      const list = subs
        .filter((it) => it.channel === 'lead')
        .map((it) => Object.assign({}, it, { data: it.data || {} }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const visits = subs.filter((it) => it.channel === 'visita').map((it) => ({ at: it.createdAt || '', d: it.data || {} }));
      const sig = JSON.stringify(list.map((l) => [l.id, l.status, l.recordRef || '', l.updatedAt || '', l.nextAt || ''])) + '|' + visits.length;
      if (sig !== leads.sig || !leads.loaded) { leads = { list, visits, loaded: true, error: '', sig }; emit(); }
    } catch (e) {
      leads = Object.assign({}, leads, { loaded: true, error: 'No se pudieron leer los prospectos: ' + String((e && e.message) || e) });
      emit();
    }
  }
  async function setLeadStatus(lead, patch) {
    try {
      await shell.items.update(lead.id, Object.assign({ updatedAt: new Date().toISOString() }, patch));
      await loadLeads();
    } catch (e) { shell.notify({ level: 'error', text: 'No se pudo actualizar: ' + String((e && e.message) || e) }); }
  }
  /* Etapa del seguimiento con historial (quién sabe cuándo se contactó,
     cuándo hubo reunión) y la próxima fecha acordada. */
  async function setStage(lead, stage, extra) {
    const now = new Date().toISOString();
    const patch = Object.assign({ status: stage }, extra || {});
    if (stage === 'contacted' && !lead.contactedAt) patch.contactedAt = now;
    if (stage === 'meeting') { if (!lead.meetingAt) patch.meetingAt = now; if (!lead.contactedAt) patch.contactedAt = now; }
    if (['converted', 'lost', 'archived'].indexOf(stage) >= 0) patch.nextAt = '';
    const note = (extra && extra.note) || '';
    delete patch.note;
    patch.history = (lead.history || []).concat([{ at: now, stage, note }]).slice(-40);
    await setLeadStatus(lead, patch);
  }
  async function convertLead(lead) {
    const d = lead.data || {};
    if (!shell.records || !shell.records.findOrCreate) {
      shell.notify({ level: 'warn', text: 'Este KIMOS no tiene el registro de clientes compartido: copia los datos a mano.' });
      return;
    }
    const keys = {};
    if (d.email) keys.email = d.email;
    if (d.phone) keys.phone = d.phone;
    try {
      const r = await shell.records.findOrCreate('contact', { keys, label: d.name || d.email || d.phone });
      if (r.warning) shell.notify({ level: 'warn', text: r.warning });
      try {
        await shell.records.link(r.ref, { instanceId, itemId: lead.id, kind: 'prospecto', label: (d.name || '') + (d.company ? ' · ' + d.company : '') });
      } catch (e) { /* el enlace es índice inverso: el contacto ya existe */ }
      await setStage(lead, 'converted', { recordRef: r.ref, convertedAt: new Date().toISOString() });
      shell.notify({ level: 'success', text: (r.created ? 'Contacto creado: ' : 'Ya existía; quedó enlazado: ') + (d.name || '') });
    } catch (e) {
      shell.notify({ level: 'error', text: 'No se pudo pasar a Clientes: ' + String((e && e.message) || e) });
    }
  }
  /* ── Seguimiento (v2.0) ──
     Redacta el primer mensaje al prospecto con sus datos. (Que lo redacte un
     agente de KIMOS exige KIMOS ≥ 0.96 y el permiso agent.ask, que hace
     rechazar el .kapp en versiones anteriores: queda para cuando se actualice.) */
  function followUpDraft(lead, tone, channel) {
    const d = lead.data || {};
    const owner = d.for ? (model.team.find((x) => x.key === d.for) || {}).profile || {} : model.profile;
    const me = (owner.name || model.profile.name || '').trim();
    const co = model.profile.company || '';
    const first = String(d.name || '').trim().split(' ')[0] || '';
    const en = d.lang === 'en';
    const topic = String(d.message || '').trim().replace(/[.!?\s]+$/, '');
    const L = KVC.links(model.profile);
    if (en) {
      const open = tone === 'formal' ? 'Dear ' + (d.name || first) + ',' : 'Hi ' + first + '!';
      const body = topic ? 'Thanks for reaching out about “' + topic + '”.' : 'Thanks for leaving your details on my digital card.';
      const ask = tone === 'breve' ? 'Do you have 15 minutes this week for a quick call?' : 'I would love to understand what you need' + (d.company ? ' at ' + d.company : '') + ' and show you how ' + co + ' can help. Would a 20-minute call this week work for you?';
      const sign = channel === 'email' ? '\n\nBest regards,\n' + me + '\n' + (owner.title || model.profile.titleEn || '') + ' · ' + co + (L.website ? '\n' + L.website : '') : '\n— ' + me + ', ' + co;
      return open + (channel === 'email' ? '\n\n' : ' ') + body + ' ' + ask + sign;
    }
    const open = tone === 'formal' ? 'Estimado/a ' + (d.name || first) + ':' : '¡Hola ' + first + '!';
    const body = topic ? 'Gracias por escribirme sobre «' + topic + '».' : 'Gracias por dejarme tus datos en mi tarjeta digital.';
    const ask = tone === 'breve'
      ? '¿Tienes 15 minutos esta semana para una llamada corta?'
      : 'Me gustaría entender qué necesitas' + (d.company ? ' en ' + d.company : '') + ' y mostrarte cómo ' + co + ' puede ayudarte. ¿Te acomoda una llamada de 20 minutos esta semana?';
    const sign = channel === 'email'
      ? '\n\nSaludos cordiales,\n' + me + '\n' + (owner.title || model.profile.title || '') + ' · ' + co + (L.website ? '\n' + L.website : '')
      : '\n— ' + me + ', ' + co;
    return open + (channel === 'email' ? '\n\n' : ' ') + body + ' ' + ask + sign;
  }
  const leadsTimer = setInterval(() => {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void loadLeads();
  }, 15000);

  async function exportHtml() {
    setUi({ busy: 'export' });
    try {
      const coreSrc = await fetch(resolveAsset('kvc-core.js')).then((r) => {
        if (!r.ok) throw new Error('asset kvc-core.js (' + r.status + ')');
        return r.text();
      });
      const p = Object.assign({}, model.profile);
      for (const k of ['photo', 'logo', 'logoMark', 'logoWord']) {
        const src = KVC.resolveImg(p[k], resolveAsset);
        if (src && src.indexOf('data:') !== 0) {
          try { p[k] = await blobToDataUrl(await fetch(src).then((r) => r.blob())); } catch (e) { /* se deja la URL */ }
        }
      }
      // El QR del HTML exportado apunta al enlace público real (dominio propio
      // o la página de KIMOS), nunca a «donde se abra el archivo».
      // Imagen para compartir: con shell.files queda en una URL pública y el
      // HTML la declara como og:image (vista previa en WhatsApp y LinkedIn).
      let ogImage = '';
      if (shell.files && shell.files.upload) {
        try {
          const blob = await KVC.shareImage(p, { qrUrl: KVC.withSrc(qrTarget(), 'qr') });
          ogImage = await shell.files.upload(new File([blob], 'compartir.png', { type: 'image/png' }), { folder: 'tarjeta', maxMB: 3 });
        } catch (e) { ogImage = ''; }
      }
      // Publicada: el HTML alojado fuera de KIMOS manda prospectos y visitas a
      // esta app por el gateway público (CORS abierto en /api/public/*).
      const live = model.published;
      const html = KVC.standaloneHtml(p, coreSrc, {
        qrUrl: qrTarget(), ogImage,
        leadEndpoint: live && p.leadForm === 'on' ? gatewayUrl('lead') : '',
        statsEndpoint: live && p.stats === 'on' ? gatewayUrl('visita') : '',
      });
      KVC.download(KVC.slug(p.name) + '_tarjeta.html', new Blob([html], { type: 'text/html;charset=utf-8' }));
      shell.notify({ level: 'success', text: 'HTML exportado: súbelo como index.html a tu dominio.' });
    } catch (e) {
      shell.notify({ level: 'error', text: 'No se pudo exportar: ' + String((e && e.message) || e) });
    }
    setUi({ busy: '' });
  }

  /* ── Agente ── */
  const EDITABLE = ['name', 'firstName', 'lastName', 'title', 'company', 'tagline', 'phone', 'whatsapp', 'whatsappMsg',
    'email', 'website', 'linkedin', 'instagram', 'address', 'city', 'region', 'country', 'publicUrl', 'cardId', 'motto', 'location', 'hashtag'];
  let agentOff = null;
  if (shell.agent && typeof shell.agent.register === 'function') {
    const props = {};
    EDITABLE.forEach((k) => { props[k] = { type: 'string' }; });
    agentOff = shell.agent.register({
      label: 'KIMOS vCard',
      description: 'Tarjeta de contacto virtual con QR: consulta y edita los datos (nombre, cargo, WhatsApp, correo, LinkedIn, web, Instagram, dirección), publica o despublica la página que abre el QR y entrega su enlace.',
      tools: [
        { name: 'GET_CARD', description: 'Devuelve los datos de la tarjeta, si está publicada y el enlace del QR.', inputSchema: { type: 'object', properties: {} } },
        { name: 'UPDATE_CARD', description: 'Actualiza campos de la tarjeta. Solo se cambian los campos enviados. whatsapp va en dígitos con código de país (56987161097).', inputSchema: { type: 'object', properties: props } },
        { name: 'LIST_TEAM', description: 'Lista las tarjetas del equipo publicadas en esta instancia (clave, nombre, cargo, enlace).', inputSchema: { type: 'object', properties: {} } },
        { name: 'SET_TEAM_MEMBER', description: 'Crea o actualiza la tarjeta de una persona del equipo. key: identificador corto. Campos personales: name, title, titleEn, email, phone, whatsapp, linkedin. on=false la despublica.', inputSchema: { type: 'object', properties: { key: { type: 'string' }, on: { type: 'boolean' }, name: { type: 'string' }, title: { type: 'string' }, titleEn: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, whatsapp: { type: 'string' }, linkedin: { type: 'string' } }, required: ['key'] } },
        { name: 'DRAFT_FOLLOW_UP', description: 'Redacta el mensaje de seguimiento para un prospecto (id de LIST_LEADS). tone: breve | cordial | formal. channel: whatsapp | email.', inputSchema: { type: 'object', properties: { leadId: { type: 'string' }, tone: { type: 'string' }, channel: { type: 'string' } }, required: ['leadId'] } },
        { name: 'GET_STATS', description: 'Informe de contactos: aperturas por origen (QR en pantalla, PDF, fondo de bloqueo, app, etiqueta NFC, NFC teléfono a teléfono, enlace), toques por canal, matches (personas de las que tienes los datos), embudo hasta clientes, etapas del seguimiento, pendientes, tiempo de respuesta y recomendaciones. days: 7, 30, 90 o 0 (todo). member: clave de la persona del equipo («» = principal).', inputSchema: { type: 'object', properties: { days: { type: 'number' }, member: { type: 'string' } } } },
        { name: 'SET_LEAD_STAGE', description: 'Mueve un prospecto (id de LIST_LEADS) a una etapa: new | contacted | meeting | converted | lost | archived. nextAt: fecha ISO del próximo seguimiento. note: nota para el historial.', inputSchema: { type: 'object', properties: { leadId: { type: 'string' }, stage: { type: 'string' }, nextAt: { type: 'string' }, note: { type: 'string' } }, required: ['leadId', 'stage'] } },
        { name: 'LIST_LEADS', description: 'Lista los prospectos que dejaron sus datos en la tarjeta (nombre, empresa, correo, teléfono, mensaje, estado).', inputSchema: { type: 'object', properties: {} } },
        { name: 'SET_PUBLISHED', description: 'Publica (true) o despublica (false) la página pública que abre el QR.', inputSchema: { type: 'object', properties: { published: { type: 'boolean' } }, required: ['published'] } },
      ],
      getSnapshot: () => (!model.profile ? { app: APP_ID, version: APP_VERSION, loading: true } : {
        app: APP_ID, version: APP_VERSION, profile: Object.assign({}, model.profile, {
          photo: model.profile.photo ? '(imagen)' : '', logo: '(imagen)', logoMark: '(imagen)', logoWord: '(imagen)',
        }), published: model.published, qrUrl: qrTarget(), kimosPublicUrl: kimosUrl(),
        stats: KVC ? summarize(leads.visits, leads.list, 30) : null,
      }),
      dispatchAction: async (action) => {
        const t = action && action.type;
        const pl = (action && action.payload) || {};
        if (t === 'GET_CARD') return { success: true, message: JSON.stringify({ profile: model.profile.name, published: model.published, qrUrl: qrTarget() }) };
        if (t === 'UPDATE_CARD') {
          const patch = {};
          EDITABLE.forEach((k) => { if (typeof pl[k] === 'string') patch[k] = pl[k].slice(0, 400); });
          if (!Object.keys(patch).length) return { success: false, error: 'No llegó ningún campo editable.' };
          updateProfile(patch);
          return { success: true, message: 'Tarjeta actualizada: ' + Object.keys(patch).join(', ') };
        }
        if (t === 'LIST_TEAM') {
          return { success: true, message: JSON.stringify(model.team.map((x) => ({ key: x.key, on: x.on, name: x.profile.name, title: x.profile.title, url: memberUrl(x.key) }))) };
        }
        if (t === 'SET_TEAM_MEMBER') {
          const key = String(pl.key || '').toLowerCase().replace(/[^\w-]+/g, '-').slice(0, 60);
          if (!key) return { success: false, error: 'Falta key.' };
          const patch = {};
          ['name', 'title', 'titleEn', 'email', 'phone', 'whatsapp', 'linkedin'].forEach((k) => { if (typeof pl[k] === 'string') patch[k] = pl[k].slice(0, 400); });
          if (patch.name && !patch.firstName) { patch.firstName = patch.name.split(' ')[0]; patch.lastName = patch.name.split(' ').slice(1).join(' '); }
          upsertMember(key, patch, typeof pl.on === 'boolean' ? pl.on : undefined);
          return { success: true, message: 'Tarjeta de ' + (patch.name || key) + ' lista: ' + memberUrl(key) };
        }
        if (t === 'DRAFT_FOLLOW_UP') {
          await loadLeads();
          const lead = leads.list.find((x) => x.id === pl.leadId);
          if (!lead) return { success: false, error: 'No existe ese prospecto.' };
          const tone = ['breve', 'cordial', 'formal'].indexOf(pl.tone) >= 0 ? pl.tone : 'cordial';
          return { success: true, message: followUpDraft(lead, tone, pl.channel === 'email' ? 'email' : 'whatsapp') };
        }
        if (t === 'GET_STATS') {
          await loadLeads();
          const days = [7, 30, 90, 0].indexOf(Number(pl.days)) >= 0 ? Number(pl.days) : 30;
          const st = summarize(leads.visits, leads.list, days, undefined, typeof pl.member === 'string' ? pl.member : undefined);
          delete st.daily;
          return { success: true, message: JSON.stringify(Object.assign({ periodo: days ? days + ' días' : 'todo', recomendaciones: insights(st) }, st)) };
        }
        if (t === 'SET_LEAD_STAGE') {
          await loadLeads();
          const lead = leads.list.find((x) => x.id === pl.leadId);
          if (!lead) return { success: false, error: 'No existe ese prospecto' };
          if (!STAGE_LABEL[pl.stage]) return { success: false, error: 'Etapa no válida' };
          const extra = { note: String(pl.note || '').slice(0, 300) };
          if (pl.nextAt && !isNaN(Date.parse(pl.nextAt))) extra.nextAt = new Date(pl.nextAt).toISOString();
          await setStage(lead, pl.stage, extra);
          return { success: true, message: (lead.data.name || 'Prospecto') + ' → ' + STAGE_LABEL[pl.stage] };
        }
        if (t === 'LIST_LEADS') {
          await loadLeads();
          return { success: true, message: JSON.stringify(leads.list.slice(0, 50).map((l) => Object.assign({ id: l.id, status: l.status || 'new', at: l.createdAt, nextAt: l.nextAt || '', origen: ORIGIN_LABEL[(l.data || {}).source === 'app' ? 'app' : originOf((l.data || {}).via)] }, l.data))) };
        }
        if (t === 'SET_PUBLISHED') {
          const ok = await publish(pl.published === true);
          return ok ? { success: true, message: pl.published ? 'Publicada en ' + qrTarget() : 'Despublicada' } : { success: false, error: ui.error };
        }
        return { success: false, error: 'Acción desconocida: ' + t };
      },
    });
  }

  if (shell.documents) {
    try {
      shell.documents.onSerialize(() => ({ profile: model.profile }));
      shell.documents.onLoad((cfg) => { if (cfg && cfg.profile && KVC) commit({ profile: KVC.normalize(cfg.profile) }); });
    } catch (e) { /* host sin documentos */ }
  }

  loadCore(shell).then((core) => {
    if (disposed) return;
    KVC = core;
    KVC.injectCss(document, 'kvcx-app-css', APP_CSS);
    model = Object.assign({}, model, { profile: KVC.normalize(KVC.DEFAULT_PROFILE) });
    emit();
    void load();
    void loadBrands();
    void loadLeads();
  }).catch((e) => {
    coreErr = String((e && e.message) || e);
    emit();
  });

  /* ── Componentes ── */
  function Field(props) {
    const { label, k, profile, type, placeholder, help, area } = props;
    const val = profile[k] || '';
    const onChange = (e) => updateProfile({ [k]: e.target.value });
    return h('label', { className: 'kvcx-field' + (props.wide ? ' kvcx-wide' : '') },
      h('span', { className: 'kvcx-label' }, label),
      area
        ? h('textarea', { className: 'kvcx-input', rows: 3, value: val, placeholder, onChange })
        : h('input', { className: 'kvcx-input', type: type || 'text', value: val, placeholder, onChange }),
      help ? h('span', { className: 'kvcx-help' }, help) : null);
  }

  function ImageField(props) {
    const { label, k, kind, profile } = props;
    const inputRef = useRef(null);
    const [busy, setBusy] = useState(false);
    const src = KVC.resolveImg(profile[k], resolveAsset);
    const onFile = async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (!/^image\//.test(f.type)) { shell.notify({ level: 'warn', text: 'Elige una imagen (JPG, PNG o WebP).' }); return; }
      setBusy(true);
      try {
        const data = await fileToDataUrl(f, kind);
        const url = await storeImage(data, k + (kind === 'photo' ? '.jpg' : '.png'));
        updateProfile({ [k]: url });
      } catch (err) {
        shell.notify({ level: 'error', text: String((err && err.message) || err) });
      }
      setBusy(false);
    };
    return h('div', { className: 'kvcx-img' },
      h('div', { className: 'kvcx-img-prev' + (kind === 'photo' ? ' kvcx-round' : '') }, src ? h('img', { src, alt: '' }) : h('span', null, 'Sin imagen')),
      h('div', { className: 'kvcx-img-meta' },
        h('span', { className: 'kvcx-label' }, label),
        h('div', { className: 'kvcx-row' },
          h('button', { type: 'button', className: 'kvcx-btn', disabled: busy, onClick: () => inputRef.current && inputRef.current.click() }, busy ? 'Subiendo…' : 'Cambiar'),
          h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => updateProfile({ [k]: KVC.DEFAULT_PROFILE[k] }) }, 'Original')),
        h('input', { ref: inputRef, type: 'file', accept: 'image/*', hidden: true, onChange: onFile })));
  }

  function ColorField({ label, k, profile }) {
    return h('label', { className: 'kvcx-color' },
      h('input', { type: 'color', value: profile.theme[k], onChange: (e) => updateProfile({ theme: { [k]: e.target.value } }) }),
      h('span', null, label));
  }

  function Preview({ profile, qrUrl, device, leads: leadsOn, member }) {
    const ref = useRef(null);
    const key = useMemo(() => JSON.stringify(profile) + '|' + qrUrl + '|' + leadsOn + '|' + (member || ''), [profile, qrUrl, leadsOn, member]);
    useEffect(() => {
      if (!ref.current) return undefined;
      let inst = null;
      const t = setTimeout(() => {
        inst = KVC.mount(ref.current, profile, {
          preview: true, storage: false, resolve: resolveAsset, qrUrl,
          // Publicada: el formulario de la vista previa envía de verdad (queda
          // marcado «vista previa») y el prospecto aparece al instante.
          leadEndpoint: leadsOn && profile.leadForm === 'on' ? gatewayUrl('lead') : '',
          onLead: () => { void loadLeads(); shell.notify({ level: 'success', text: 'Prospecto registrado en la pestaña Prospectos.' }); },
          member: member ? { key: member } : null,
        });
      }, 180);
      return () => { clearTimeout(t); if (inst) inst.destroy(); };
    }, [key]);
    return h('div', { className: 'kvcx-device kvcx-device-' + device },
      h('div', { className: 'kvcx-device-screen', ref }));
  }

  function PublishPane({ m }) {
    const url = qrTarget();
    const kurl = kimosUrl();
    const qrRef = useRef(null);
    const [test, setTest] = useState(null);
    const own = m.profile.publicUrl ? KVC.checkQrUrl(m.profile.publicUrl) : null;
    const runTest = async () => { setTest({ busy: true, text: 'Comprobando…' }); setTest(await testLink()); };
    useEffect(() => { setTest(null); }, [url, m.published]);
    useEffect(() => {
      if (!qrRef.current) return;
      try { qrRef.current.replaceChildren(KVC.qrSvg(url, { dark: m.profile.theme.ink, logo: KVC.resolveImg(m.profile.logoMark, resolveAsset) })); }
      catch (e) { qrRef.current.textContent = 'Enlace demasiado largo para un QR.'; }
    }, [url, m.profile.theme.ink, m.profile.logoMark]);
    const copy = () => {
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => shell.notify({ level: 'success', text: 'Enlace copiado' }));
    };
    const png = () => {
      fetch(KVC.resolveImg(m.profile.logoMark, resolveAsset)).then((r) => r.blob()).then(blobToDataUrl).catch(() => '')
        .then((logo) => KVC.qrPng(url, { dark: m.profile.theme.ink, logo, px: 1400 }))
        .then((b) => KVC.download('QR_' + KVC.slug(m.profile.name) + '.png', b))
        .catch(() => shell.notify({ level: 'error', text: 'No se pudo generar el PNG' }));
    };
    return h('div', { className: 'kvcx-pane' },
      h('div', { className: 'kvcx-status ' + (m.published ? 'kvcx-ok' : 'kvcx-off') },
        h('span', { className: 'kvcx-status-dot' }),
        h('div', null,
          h('strong', null, m.published ? 'Tarjeta publicada' : 'Tarjeta sin publicar'),
          h('small', null, m.published
            ? 'Quien escanee el QR verá tu tarjeta. Los cambios se publican solos.'
            : 'Publícala para que el QR abra tu tarjeta en cualquier teléfono.')),
        h('button', { type: 'button', className: 'kvcx-btn ' + (m.published ? 'kvcx-btn-ghost' : 'kvcx-btn-primary'), disabled: !instanceId, onClick: () => publish(!m.published) },
          m.published ? 'Despublicar' : 'Publicar ahora')),
      !m.profile.whatsapp ? h('p', { className: 'kvcx-warn' }, 'Tu tarjeta no tiene WhatsApp: agrégalo en Canales para que sea el contacto principal.') : null,
      !instanceId ? h('p', { className: 'kvcx-warn' }, 'Esta ventana no tiene documento: abre la app desde 🗂️ Documentos → Nuevo para guardar y publicar.') : null,
      h('div', { className: 'kvcx-qr' },
        h('div', { className: 'kvcx-qr-img', ref: qrRef }),
        h('div', { className: 'kvcx-qr-meta' },
          h('span', { className: 'kvcx-label' }, 'El QR abre'),
          h('code', { className: 'kvcx-url' }, url),
          h('div', { className: 'kvcx-row kvcx-wrap' },
            h('button', { type: 'button', className: 'kvcx-btn', onClick: copy }, 'Copiar enlace'),
            h('a', { className: 'kvcx-btn', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir'),
            h('button', { type: 'button', className: 'kvcx-btn', onClick: png }, 'QR en PNG'),
            h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-primary', disabled: test && test.busy, onClick: runTest }, 'Probar el QR')),
          test ? h('p', { className: 'kvcx-test ' + (test.busy ? '' : test.ok ? 'kvcx-test-ok' : 'kvcx-test-bad') }, (test.busy ? '' : test.ok ? '✔ ' : '✖ ') + test.text) : null)),
      own && !own.ok ? h('p', { className: 'kvcx-warn' }, 'Dominio propio no usado: ' + own.reason) : null,
      own && own.ok && own.warn ? h('p', { className: 'kvcx-help' }, own.warn) : null,
      h(Field, { label: 'Dominio propio (opcional)', k: 'publicUrl', profile: m.profile, placeholder: 'https://figit.ai/bryan', wide: true,
        help: 'Si alojas la tarjeta en tu dominio (con «Exportar HTML»), el QR apunta ahí. Vacío = enlace público de KIMOS' + (kurl ? '.' : ' (requiere documento).') }),
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('button', { type: 'button', className: 'kvcx-btn', disabled: ui.busy === 'export', onClick: exportHtml }, ui.busy === 'export' ? 'Exportando…' : 'Exportar HTML autónomo'),
        h('button', { type: 'button', className: 'kvcx-btn', onClick: () => KVC.saveVcf(m.profile, resolveAsset) }, 'Descargar contacto .vcf'),
        h('button', { type: 'button', className: 'kvcx-btn', title: 'Un QR que guarda tu contacto aunque no haya señal', onClick: () => {
          KVC.qrPng(KVC.vcardLite(m.profile), { dark: m.profile.theme.ink, px: 1400, ec: 'M' })
            .then((b) => KVC.download('QR_sin_internet_' + KVC.slug(m.profile.name) + '.png', b))
            .catch(() => shell.notify({ level: 'error', text: 'No se pudo generar el QR sin internet' }));
        } }, 'QR sin internet (PNG)')),
      m.published && instanceId ? h('div', { className: 'kvcx-qr-meta' },
        h('span', { className: 'kvcx-label' }, 'Enlace para formularios externos'),
        h('code', { className: 'kvcx-url' }, gatewayUrl('')),
        h('small', { className: 'kvcx-help' }, 'Si tu tarjeta vive en otro sitio (GitHub Pages, figit.ai), este enlace conecta su formulario y su medición con esta app.')) : null,
      m.published ? h('p', { className: 'kvcx-help' }, 'El HTML exportado lleva el formulario y la medición conectados a esta app: aunque lo subas a tu dominio o a GitHub Pages, cada prospecto y cada visita llegan aquí.') : null,
      h(ShareImage, { m }),
      h(WalletBox, { m }));
  }

  function BrandPicker({ p }) {
    const [sel, setSel] = useState(p.brandId || brands.currentId || '');
    if (!shell.brands) {
      return h('div', { className: 'kvcx-brand kvcx-brand-off' },
        h('strong', null, 'Marca de la empresa'),
        h('small', null, 'Este KIMOS aún no expone el registro de marcas: ajusta logos y colores a mano aquí abajo.'));
    }
    const list = brands.list;
    const chosen = list.find((b) => b.id === sel);
    const sw = (c) => h('span', { className: 'kvcx-sw', style: { background: c }, title: c });
    return h('div', { className: 'kvcx-brand' },
      h('div', { className: 'kvcx-brand-head' },
        h('div', null,
          h('strong', null, 'Marca de la empresa'),
          h('small', null, 'La tarjeta asume el manual de marca: colores, logos y tipografía.')),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: loadBrands }, 'Recargar')),
      !brands.loaded ? h('small', null, 'Cargando marcas…') :
      list.length === 0 ? h('small', null, 'No hay marcas registradas. Créalas en la app «Marcas» de KIMOS y vuelve aquí.') :
      h('div', { className: 'kvcx-brand-list' }, list.map((b) => {
        const pt = brandToPatch(b);
        return h('button', { key: b.id, type: 'button', className: 'kvcx-brand-opt' + (sel === b.id ? ' kvcx-on' : ''), onClick: () => setSel(b.id) },
          (b.logoLight || b.logoDark) ? h('img', { src: b.logoLight || b.logoDark, alt: '' }) : h('span', { className: 'kvcx-brand-ph' }, (b.name || '?').slice(0, 1)),
          h('span', { className: 'kvcx-brand-name' }, b.name || 'Marca', b.isDefault ? h('em', null, 'por defecto') : null),
          pt ? h('span', { className: 'kvcx-sws' }, sw(pt.theme.primary), sw(pt.theme.accent), sw(pt.theme.ink), sw(pt.theme.soft)) : h('small', null, 'sin color base'));
      })),
      chosen && Array.isArray(chosen.warnings) && chosen.warnings.length ? h('ul', { className: 'kvcx-warns' }, chosen.warnings.map((w, i) => h('li', { key: i }, w))) : null,
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-primary', disabled: !chosen, onClick: () => applyBrand(chosen) },
          p.brandId && p.brandId === sel ? 'Volver a aplicar la marca' : 'Aplicar esta marca'),
        p.brandName ? h('small', { className: 'kvcx-help' }, 'Aplicada: ' + p.brandName) : null));
  }

  const newLeads = (l) => (l && l.list ? l.list.filter((x) => (x.status || 'new') === 'new').length : 0);

  function TemplatePicker() {
    const [busy, setBusy] = useState('');
    const apply = async (kind, brand, label) => {
      if (typeof confirm === 'function' && !confirm('¿Reemplazar la tarjeta actual por la plantilla «' + label + '»? El enlace público se mantiene.')) return;
      setBusy(label);
      try { commit({ profile: await buildTemplate(kind, brand) }); shell.notify({ level: 'success', text: 'Plantilla aplicada: ' + label }); }
      finally { setBusy(''); }
    };
    const opts = [
      { kind: 'figit', label: 'FIGIT · Bryan Valdes (fábrica)', sub: 'La tarjeta original completa.' },
      { kind: 'blank', label: 'En blanco', sub: 'Solo tus datos de KIMOS, sin marca.' },
    ].concat((brands.list || []).map((b) => ({ kind: 'brand', brand: b, label: 'Marca: ' + (b.name || 'sin nombre'), sub: 'Tus datos con los colores y logos de esta marca.' })));
    return h('div', { className: 'kvcx-preset' },
      h('div', null,
        h('strong', null, 'Plantillas'),
        h('small', null, 'Empieza desde una tarjeta lista. Cada empresa tiene la suya, tomada del registro de marcas de KIMOS.')),
      h('div', { className: 'kvcx-tpls' }, opts.map((o) =>
        h('button', { key: o.label, type: 'button', className: 'kvcx-tpl', disabled: !!busy, onClick: () => apply(o.kind, o.brand, o.label) },
          h('strong', null, busy === o.label ? 'Aplicando…' : o.label), h('small', null, o.sub)))));
  }

  function memberName(key) {
    if (!key) return model.profile.name;
    const x = model.team.find((t) => t.key === key);
    return x ? x.profile.name || key : key;
  }
  function MemberFilter({ value, onChange }) {
    if (!model.team.length) return null;
    return h('select', { className: 'kvcx-input kvcx-select', value, onChange: (e) => onChange(e.target.value), 'aria-label': 'Persona' },
      h('option', { value: '*' }, 'Todo el equipo'),
      h('option', { value: '' }, model.profile.name + ' (principal)'),
      model.team.map((x) => h('option', { key: x.key, value: x.key }, x.profile.name || x.key)));
  }

  function FollowUp({ lead, m, onDone }) {
    const d = lead.data || {};
    const [tone, setTone] = useState('cordial');
    const [channel, setChannel] = useState(d.phone ? 'whatsapp' : 'email');
    const [text, setText] = useState(() => followUpDraft(lead, 'cordial', d.phone ? 'whatsapp' : 'email'));
    const regen = (t, c) => setText(followUpDraft(lead, t, c));
    const wa = String(d.phone || '').replace(/\D/g, '');
    const send = () => {
      if (lead.status === 'new' || !lead.status) void setStage(lead, 'contacted');
      onDone && onDone();
    };
    return h('div', { className: 'kvcx-fu' },
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('div', { className: 'kvcx-seg' }, [['breve', 'Breve'], ['cordial', 'Cordial'], ['formal', 'Formal']].map(([k, t]) =>
          h('button', { key: k, type: 'button', className: tone === k ? 'kvcx-on' : '', onClick: () => { setTone(k); regen(k, channel); } }, t))),
        h('div', { className: 'kvcx-seg' },
          wa ? h('button', { type: 'button', className: channel === 'whatsapp' ? 'kvcx-on' : '', onClick: () => { setChannel('whatsapp'); regen(tone, 'whatsapp'); } }, 'WhatsApp') : null,
          d.email ? h('button', { type: 'button', className: channel === 'email' ? 'kvcx-on' : '', onClick: () => { setChannel('email'); regen(tone, 'email'); } }, 'Correo') : null)),
      h('textarea', { className: 'kvcx-input', rows: channel === 'email' ? 8 : 5, value: text, onChange: (e) => setText(e.target.value), 'aria-label': 'Mensaje de seguimiento' }),
      h('div', { className: 'kvcx-row kvcx-wrap' },
        channel === 'whatsapp' && wa
          ? h('a', { className: 'kvcx-btn kvcx-btn-primary', href: 'https://wa.me/' + wa + '?text=' + encodeURIComponent(text), target: '_blank', rel: 'noopener noreferrer', onClick: send }, 'Enviar por WhatsApp')
          : d.email ? h('a', { className: 'kvcx-btn kvcx-btn-primary', href: 'mailto:' + d.email + '?subject=' + encodeURIComponent((d.lang === 'en' ? 'Following up · ' : 'Seguimiento · ') + m.profile.company) + '&body=' + encodeURIComponent(text), onClick: send }, 'Abrir en el correo') : null,
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => { if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => shell.notify({ level: 'success', text: 'Mensaje copiado' })); } }, 'Copiar')),
      h('p', { className: 'kvcx-help' }, 'Borrador escrito con los datos del prospecto. Edítalo antes de enviar.'));
  }

  function LeadsPane({ l, m }) {
    useEffect(() => { void loadLeads(); }, []);
    const [filter, setFilter] = useState('open');
    const [who, setWho] = useState('*');
    const [open, setOpen] = useState('');
    const [noteFor, setNoteFor] = useState('');
    const [note, setNote] = useState('');
    if (!instanceId) return h('p', { className: 'kvcx-warn' }, 'Abre la app como documento para recibir prospectos.');
    const nowMs = Date.now();
    const all = (l.list || []).filter((x) => who === '*' || String((x.data || {}).for || '') === who);
    const isOpen = (x) => OPEN_STAGES.indexOf(x.status || 'new') >= 0;
    const list = all.filter((x) => (filter === 'open' ? isOpen(x) : filter === 'due' ? !!dueOf(x, nowMs) : filter === 'closed' ? ['converted', 'lost'].indexOf(x.status) >= 0 : x.status === 'archived'));
    const dueN = all.filter((x) => !!dueOf(x, nowMs)).length;
    const fmt = (iso) => { try { return new Date(iso).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso || ''; } };
    const day = (iso) => { try { return new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
    const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); return d.toISOString(); };
    return h('div', { className: 'kvcx-pane' },
      m.profile.leadForm !== 'on' ? h('p', { className: 'kvcx-warn' }, 'El formulario está apagado (pestaña Canales): solo llegan los contactos que anotes en la app Android.') : null,
      !m.published ? h('p', { className: 'kvcx-warn' }, 'Publica la tarjeta para que el formulario y la app Android registren prospectos.') : null,
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('div', { className: 'kvcx-seg' },
          [['open', 'En curso'], ['due', 'Pendientes' + (dueN ? ' (' + dueN + ')' : '')], ['closed', 'Cerrados'], ['archived', 'Archivados']].map(([k, t]) =>
            h('button', { key: k, type: 'button', className: filter === k ? 'kvcx-on' : '', onClick: () => setFilter(k) }, t))),
        h(MemberFilter, { value: who, onChange: setWho }),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: loadLeads }, 'Actualizar'),
        all.length ? h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => KVC.download('Prospectos_' + KVC.slug(m.profile.name) + '_' + new Date().toISOString().slice(0, 10) + '.csv', new Blob([leadsCsv(all, memberName)], { type: 'text/csv;charset=utf-8' })) }, 'Exportar CSV') : null),
      l.error ? h('p', { className: 'kvcx-warn' }, l.error) : null,
      !l.loaded ? h('p', { className: 'kvcx-help' }, 'Cargando prospectos…') :
      list.length === 0 ? h('div', { className: 'kvcx-empty' },
        h('strong', null, filter === 'open' ? 'Aún no hay prospectos en curso' : filter === 'due' ? 'Nada pendiente: estás al día' : 'No hay nada aquí'),
        h('small', null, 'Llegan cuando alguien escanea tu QR o acerca su teléfono y completa «Déjame tus datos», y cuando anotas un contacto en la app Android. Cada uno muestra por dónde llegó.')) :
      h('div', { className: 'kvcx-leads' }, list.map((x) => {
        const d = x.data || {};
        const st = x.status || 'new';
        const due = dueOf(x, nowMs);
        const origin = ORIGIN_LABEL[d.source === 'app' ? 'app' : originOf(d.via)];
        return h('article', { key: x.id, className: 'kvcx-lead kvcx-lead-' + st + (due ? ' kvcx-lead-due' : '') },
          h('div', { className: 'kvcx-lead-h' },
            h('strong', null, d.name || '(sin nombre)'),
            h('select', { className: 'kvcx-stage', value: st, 'aria-label': 'Etapa', onChange: (e) => (e.target.value === 'converted' && st !== 'converted' ? convertLead(x) : setStage(x, e.target.value)) },
              STAGES.map(([k, t]) => h('option', { key: k, value: k }, t)))),
          d.company ? h('div', { className: 'kvcx-lead-co' }, d.company) : null,
          h('div', { className: 'kvcx-lead-meta' },
            d.email ? h('span', null, d.email) : null,
            d.phone ? h('span', null, d.phone) : null,
            h('span', null, fmt(x.createdAt)), d.lang === 'en' ? h('span', null, 'EN') : null,
            h('span', { className: 'kvcx-chip kvcx-chip-origin', title: 'Por dónde llegó' }, origin + (d.source === 'app' && d.met ? ' · ' + (MET_LABEL[d.met] || d.met) : '')),
            model.team.length || d.for ? h('span', { className: 'kvcx-chip' }, 'Para: ' + memberName(d.for || '')) : null,
            d.place ? h('span', { className: 'kvcx-chip' }, d.place) : null,
            d.source && ['tarjeta KIMOS', 'tarjeta', 'app'].indexOf(d.source) < 0 ? h('span', { className: 'kvcx-chip' }, d.source) : null,
            due ? h('span', { className: 'kvcx-chip kvcx-chip-due' }, due === 'vencido' ? 'Seguimiento vencido (' + day(x.nextAt) + ')' : 'Sin respuesta en 48 h') :
              x.nextAt && isOpen(x) ? h('span', { className: 'kvcx-chip' }, 'Seguir el ' + day(x.nextAt)) : null),
          d.message ? h('p', { className: 'kvcx-lead-msg' }, d.message) : null,
          (x.history || []).length ? h('details', { className: 'kvcx-hist' },
            h('summary', null, 'Historial (' + x.history.length + ')'),
            h('ul', null, x.history.slice().reverse().map((e, i) => h('li', { key: i }, h('span', null, fmt(e.at)), h('strong', null, STAGE_LABEL[e.stage] || e.stage), e.note ? h('em', null, e.note) : null)))) : null,
          noteFor === x.id ? h('div', { className: 'kvcx-row kvcx-wrap' },
            h('input', { className: 'kvcx-input', value: note, placeholder: 'Qué se habló, qué sigue…', maxLength: 300, onChange: (e) => setNote(e.target.value) }),
            h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-primary', onClick: () => { void setStage(x, st, { note }); setNoteFor(''); setNote(''); } }, 'Guardar nota')) : null,
          h('div', { className: 'kvcx-row kvcx-wrap' },
            h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-primary', onClick: () => setOpen(open === x.id ? '' : x.id) }, open === x.id ? 'Cerrar' : 'Redactar seguimiento'),
            isOpen(x) ? h('div', { className: 'kvcx-seg kvcx-seg-s', title: 'Próximo seguimiento' },
              [[1, 'Mañana'], [3, '3 días'], [7, '1 semana']].map(([n, t]) => h('button', { key: n, type: 'button', onClick: () => setStage(x, st, { nextAt: plusDays(n), note: 'Seguimiento: ' + t.toLowerCase() }) }, t))) : null,
            h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => { setNoteFor(noteFor === x.id ? '' : x.id); setNote(''); } }, 'Nota'),
            st !== 'converted' ? h('button', { type: 'button', className: 'kvcx-btn', onClick: () => convertLead(x) }, 'Pasar a Clientes') : null,
            st !== 'archived'
              ? h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => setStage(x, 'archived') }, 'Archivar')
              : h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => setStage(x, 'new') }, 'Restaurar')),
          open === x.id ? h(FollowUp, { lead: x, m, onDone: () => setOpen('') }) : null);
      })));
  }

  function TeamPane({ m, dir }) {
    useEffect(() => { if (!dir.loaded) void loadDirectory(); }, []);
    const [q, setQ] = useState('');
    const [edit, setEdit] = useState('');
    const team = m.team;
    const inTeam = (key) => team.find((x) => x.key === key);
    const addAll = () => {
      const t = team.slice();
      dir.list.forEach((a) => {
        const key = keyFor(a);
        if (!t.find((x) => x.key === key) && String(a.email || '').toLowerCase() !== String(m.profile.email || '').toLowerCase()) t.push({ key, on: true, profile: personalFromActor(a) });
      });
      setTeam(t);
      shell.notify({ level: 'success', text: 'Tarjetas creadas para el equipo. Publica para activarlas.' });
    };
    const toggle = (a) => {
      const key = keyFor(a);
      const cur = inTeam(key);
      if (cur) upsertMember(key, {}, !cur.on); else upsertMember(key, personalFromActor(a), true);
    };
    const copy = (u) => { if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => shell.notify({ level: 'success', text: 'Enlace copiado' })); };
    const png = (mem) => {
      const u = memberUrl(mem.key);
      if (!u) { shell.notify({ level: 'warn', text: 'Abre la app como documento para tener enlaces.' }); return; }
      const p = memberProfile(mem);
      KVC.qrPng(u, { dark: p.theme.ink, px: 1400 }).then((b) => KVC.download('QR_' + KVC.slug(p.name) + '.png', b));
    };
    const manual = team.filter((x) => !dir.list.some((a) => keyFor(a) === x.key));
    const rows = dir.list.filter((a) => !q || (String(a.displayName || '') + ' ' + String(a.email || '')).toLowerCase().indexOf(q.toLowerCase()) >= 0);
    const memberRow = (key, label, sub, photo, actor) => {
      const mem = inTeam(key);
      const on = !!(mem && mem.on);
      return h('article', { key, className: 'kvcx-member' + (on ? ' kvcx-member-on' : '') },
        h('div', { className: 'kvcx-member-h' },
          photo ? h('img', { src: photo, alt: '', className: 'kvcx-member-ph' }) : h('span', { className: 'kvcx-member-ph kvcx-member-ini' }, (label || '?').slice(0, 1)),
          h('div', { className: 'kvcx-member-t' }, h('strong', null, label), h('small', null, sub)),
          actor && String(actor.email || '').toLowerCase() === String(m.profile.email || '').toLowerCase()
            ? h('span', { className: 'kvcx-chip' }, 'Tarjeta principal')
            : h('label', { className: 'kvcx-switch' },
              h('input', { type: 'checkbox', checked: on, onChange: () => (actor ? toggle(actor) : upsertMember(key, {}, !on)) }),
              h('span', null, on ? 'Con tarjeta' : 'Sin tarjeta'))),
        on ? h('div', { className: 'kvcx-row kvcx-wrap' },
          h('button', { type: 'button', className: 'kvcx-btn', onClick: () => setUi({ previewMember: ui.previewMember === key ? '' : key }) }, ui.previewMember === key ? 'Ver la principal' : 'Vista previa'),
          h('button', { type: 'button', className: 'kvcx-btn', onClick: () => setEdit(edit === key ? '' : key) }, edit === key ? 'Listo' : 'Editar datos'),
          memberUrl(key) ? h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => copy(memberUrl(key)) }, 'Copiar enlace') : null,
          memberUrl(key) ? h('a', { className: 'kvcx-btn kvcx-btn-ghost', href: memberUrl(key), target: '_blank', rel: 'noopener noreferrer' }, 'Abrir') : null,
          h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => png(mem) }, 'QR (PNG)')) : null,
        on && edit === key ? h('div', { className: 'kvcx-grid' },
          [['name', 'Nombre'], ['title', 'Cargo'], ['titleEn', 'Cargo (inglés)'], ['phone', 'Teléfono'], ['whatsapp', 'WhatsApp (dígitos)'], ['email', 'Correo'], ['linkedin', 'LinkedIn']].map(([k, lab]) =>
            h('label', { key: k, className: 'kvcx-field' }, h('span', { className: 'kvcx-label' }, lab),
              h('input', { className: 'kvcx-input', value: (mem.profile[k] || ''), onChange: (e) => upsertMember(key, { [k]: e.target.value }) })))) : null);
    };
    return h('div', { className: 'kvcx-pane' },
      h('div', { className: 'kvcx-preset' },
        h('div', null,
          h('strong', null, 'Tarjetas del equipo'),
          h('small', null, 'Cada persona recibe su propia tarjeta con su foto, cargo y contacto, y la marca de esta tarjeta. Los prospectos que deje cada una llegan aquí, marcados con su nombre.'))),
      !m.published ? h('p', { className: 'kvcx-warn' }, 'Publica la tarjeta principal para que los enlaces del equipo funcionen.') : null,
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('input', { className: 'kvcx-input kvcx-search', placeholder: 'Buscar persona…', value: q, onChange: (e) => setQ(e.target.value), 'aria-label': 'Buscar persona' }),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-primary', disabled: !dir.list.length, onClick: addAll }, 'Crear tarjetas para todos'),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: loadDirectory }, dir.loading ? 'Cargando…' : 'Recargar directorio')),
      dir.error ? h('p', { className: 'kvcx-warn' }, dir.error) : null,
      h('p', { className: 'kvcx-help' }, team.filter((x) => x.on).length + ' tarjetas activas · ' + dir.list.length + ' personas en el directorio de KIMOS'),
      h('div', { className: 'kvcx-members' },
        rows.map((a) => memberRow(keyFor(a), a.displayName || a.email, [a.description, a.email].filter(Boolean).join(' · '), a.photoUrl, a)),
        manual.map((x) => memberRow(x.key, x.profile.name || x.key, [x.profile.title, x.profile.email].filter(Boolean).join(' · ') + ' · fuera del directorio', x.profile.photo, null))),
      h(AddManual, null));
  }
  function AddManual() {
    const [name, setName] = useState('');
    const add = () => {
      const n = name.trim(); if (!n) return;
      const key = n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || ('p' + Date.now());
      upsertMember(key, { name: n, firstName: n.split(' ')[0], lastName: n.split(' ').slice(1).join(' ') }, true);
      setName('');
    };
    return h('div', { className: 'kvcx-row kvcx-wrap' },
      h('input', { className: 'kvcx-input kvcx-search', placeholder: 'Agregar a alguien fuera del directorio (nombre)', value: name, onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') add(); } }),
      h('button', { type: 'button', className: 'kvcx-btn', onClick: add }, 'Agregar'));
  }

  function WalletBox({ m }) {
    const p = m.profile;
    const card = qrTarget();
    const dl = (name, obj) => KVC.download(name, new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    return h('div', { className: 'kvcx-share' },
      h('div', null,
        h('strong', null, 'Apple Wallet y Google Wallet'),
        h('small', null, 'Un pase que guarda SOLO tu tarjeta de contacto en la billetera del teléfono: nombre, cargo, empresa, contacto y el QR de tu tarjeta. No tiene relación con tarjetas ni métodos de pago.')),
      h('ol', { className: 'kvcx-steps' },
        h('li', null, 'Descarga el contenido del pase (abajo) o usa la herramienta del repositorio: ', h('code', null, 'node tools/wallet.mjs')),
        h('li', null, 'Fírmalo con tu certificado de Apple (Pass Type ID) y tu cuenta de emisor de Google Wallet. Las llaves nunca pasan por la app.'),
        h('li', null, 'Pega aquí los dos enlaces: aparecerán los botones «Agregar a Apple Wallet» y «Guardar en Google Wallet» en tu tarjeta.')),
      h('div', { className: 'kvcx-grid' },
        h(Field, { label: 'Enlace del pase de Apple (.pkpass)', k: 'walletApple', profile: p, placeholder: 'https://…/bryan.pkpass', wide: true }),
        h(Field, { label: 'Enlace «Guardar en Google Wallet»', k: 'walletGoogle', profile: p, placeholder: 'https://pay.google.com/gp/v/save/…', wide: true })),
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('button', { type: 'button', className: 'kvcx-btn', onClick: () => dl('pass.json', KVC.walletApplePass(p, { cardUrl: card })) }, 'Contenido del pase Apple (pass.json)'),
        h('button', { type: 'button', className: 'kvcx-btn', onClick: () => dl('google-wallet.json', KVC.walletGoogleObject(p, { cardUrl: card })) }, 'Objeto Google Wallet (JSON)')));
  }

  function ShareImage({ m }) {
    const [url, setUrl] = useState('');
    const [busy, setBusy] = useState(false);
    const blobRef = useRef(null);
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
    const make = async () => {
      setBusy(true);
      try {
        const b = await KVC.shareImage(m.profile, { qrUrl: KVC.withSrc(qrTarget(), 'qr'), resolve: resolveAsset });
        blobRef.current = b;
        setUrl(URL.createObjectURL(b));
      } catch (e) { shell.notify({ level: 'error', text: 'No se pudo crear la imagen: ' + String((e && e.message) || e) }); }
      setBusy(false);
    };
    return h('div', { className: 'kvcx-share' },
      h('div', null,
        h('strong', null, 'Imagen para compartir'),
        h('small', null, 'La vista previa que aparece al enviar tu enlace por WhatsApp, LinkedIn o correo (1200 × 630). Va incluida en el HTML exportado.')),
      url ? h('img', { src: url, alt: 'Vista previa al compartir', className: 'kvcx-share-img' }) : null,
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('button', { type: 'button', className: 'kvcx-btn', disabled: busy, onClick: make }, busy ? 'Creando…' : url ? 'Actualizar imagen' : 'Crear imagen'),
        url ? h('button', { type: 'button', className: 'kvcx-btn', onClick: () => KVC.download('compartir_' + KVC.slug(m.profile.name) + '.png', blobRef.current) }, 'Descargar PNG') : null));
  }

  /* Informe descargable: HTML autónomo, listo para imprimir o guardar como PDF. */
  function reportHtml(st, days, who, recs) {
    const p = model.profile;
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—');
    const period = days ? 'Últimos ' + days + ' días' : 'Todo el historial';
    const whoT = who === '*' ? 'Todo el equipo' : memberName(who);
    const maxF = Math.max(1, ...st.funnel.map((f) => f[1]));
    const rows = ORIGINS.filter(([k]) => { const o = st.origins[k]; return o.opens || o.leads; });
    const maxC = Math.max(1, ...CHANNELS.map(([k]) => st.clicks[k]));
    return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Informe de contactos · ' + esc(p.name) + '</title><style>' +
      'body{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;margin:0;background:#f8fafc}main{max-width:860px;margin:0 auto;padding:32px 24px}' +
      'header{border-bottom:3px solid ' + esc(p.theme.primary) + ';padding-bottom:14px;margin-bottom:20px}h1{margin:0;font-size:24px;color:' + esc(p.theme.ink) + '}h2{font-size:16px;margin:26px 0 10px;color:' + esc(p.theme.ink) + '}' +
      '.s{color:#64748b}.k{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.k div{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px}.k b{display:block;font-size:24px;color:' + esc(p.theme.ink) + '}' +
      '.f{display:grid;grid-template-columns:220px 1fr 60px;gap:8px;align-items:center;margin:6px 0}.bar{height:14px;border-radius:7px;background:' + esc(p.theme.primary) + '}' +
      'table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden}th,td{padding:8px 10px;text-align:left;border-bottom:1px solid #eef2f7}th{background:#f1f5f9;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#475569}td.n{text-align:right;font-variant-numeric:tabular-nums}' +
      'ul.r li{margin:6px 0}.due{color:#be123c}footer{margin-top:30px;color:#94a3b8;font-size:12px}@media print{body{background:#fff}main{padding:0}.k div,table{break-inside:avoid}}</style></head><body><main>' +
      '<header><h1>Informe de contactos y matches</h1><div class="s">' + esc(p.name) + ' · ' + esc(p.company) + ' — ' + esc(whoT) + ' · ' + esc(period) + ' · generado el ' + esc(new Date().toLocaleString('es-CL')) + '</div></header>' +
      '<div class="k"><div>Aperturas<b>' + st.opens + '</b><span class="s">' + st.mobile + ' desde teléfono</span></div><div>Matches<b>' + st.matches + '</b><span class="s">' + st.conversion + '% de las aperturas</span></div>' +
      '<div>Contactados<b>' + st.contacted + '</b><span class="s">' + pct(st.contacted, st.matches) + ' de los matches</span></div><div>Clientes<b>' + st.clients + '</b><span class="s">' + pct(st.clients, st.matches) + ' de los matches</span></div></div>' +
      '<h2>Embudo</h2>' + st.funnel.map((f) => '<div class="f"><span>' + esc(f[0]) + '</span><span><div class="bar" style="width:' + Math.max(1, (f[1] / maxF) * 100) + '%"></div></span><b>' + f[1] + '</b></div>').join('') +
      '<h2>Por origen (QR, NFC, enlace, app)</h2><table><tr><th>Origen</th><th>Aperturas</th><th>Interactuaron</th><th>Guardaron contacto</th><th>Matches</th><th>Clientes</th><th>Conversión</th></tr>' +
      (rows.length ? rows.map(([k, label]) => { const o = st.origins[k]; return '<tr><td>' + esc(label) + '</td><td class="n">' + o.opens + '</td><td class="n">' + o.touched + '</td><td class="n">' + o.saved + '</td><td class="n">' + o.leads + '</td><td class="n">' + o.clients + '</td><td class="n">' + pct(o.leads, o.opens) + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="s">Sin datos en el periodo.</td></tr>') + '</table>' +
      (st.goes ? '<p class="s">' + (st.goes === 1 ? '1 escaneo fue de un QR directo a un canal' : st.goes + ' escaneos fueron de QR directos a un canal') + ' (WhatsApp, web, Instagram o LinkedIn).</p>' : '') +
      '<h2>Canales de contacto tocados</h2><table><tr><th>Canal</th><th>Toques</th><th></th></tr>' + CHANNELS.map(([k, label]) => '<tr><td>' + esc(label) + '</td><td class="n">' + st.clicks[k] + '</td><td><div class="bar" style="width:' + (st.clicks[k] / maxC) * 100 + '%;height:10px"></div></td></tr>').join('') + '</table>' +
      '<h2>App Android</h2><p>' + st.app.nfc + ' tarjetas entregadas por NFC teléfono a teléfono · ' + st.app.contacts + ' contactos anotados · ' + st.app.shares + ' enlaces compartidos · ' + st.app.tags + ' etiquetas grabadas.</p>' +
      '<h2>Seguimiento</h2><p>' + STAGES.map(([k, t]) => t + ': <b>' + (st.pipeline[k] || 0) + '</b>').join(' · ') + '</p>' +
      '<p>Tiempo de respuesta (mediana): <b>' + (st.responseH === null ? '—' : st.responseH + ' h') + '</b></p>' +
      (st.due.length ? '<p class="due"><b>Pendientes (' + st.due.length + '):</b> ' + st.due.slice(0, 30).map((d) => esc(d.name) + (d.company ? ' (' + esc(d.company) + ')' : '') + ' — ' + esc(d.why)).join('; ') + '</p>' : '<p>Sin seguimientos pendientes.</p>') +
      '<h2>Recomendaciones</h2><ul class="r">' + recs.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ul>' +
      '<footer>KIMOS vCard · Una apertura cuenta una vez por visita, sin cookies. Match = persona que recibió tu tarjeta y de la que tienes sus datos (formulario o anotada en la app).</footer></main></body></html>';
  }

  function StatsPane({ l, m }) {
    const [days, setDays] = useState(30);
    const [who, setWho] = useState('*');
    useEffect(() => { void loadLeads(); }, []);
    const st = summarize(l.visits, l.list, days, undefined, who);
    const recs = insights(st);
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    const maxC = Math.max(1, ...CHANNELS.map(([k]) => st.clicks[k]));
    const maxD = Math.max(1, ...st.daily.map((d) => Math.max(d.opens, d.leads)));
    const maxF = Math.max(1, ...st.funnel.map((f) => f[1]));
    const kpi = (label, value, sub) => h('div', { className: 'kvcx-kpi' }, h('span', null, label), h('strong', null, String(value)), sub ? h('small', null, sub) : null);
    const refs = Object.keys(st.refs).sort((a, b) => st.refs[b] - st.refs[a]).slice(0, 5);
    const rows = ORIGINS.filter(([k]) => st.origins[k].opens || st.origins[k].leads);
    const W = 560, H = 120, bw = W / st.daily.length;
    const stamp = new Date().toISOString().slice(0, 10);
    const whoSlug = who === '*' ? 'equipo' : KVC.slug(memberName(who));
    return h('div', { className: 'kvcx-pane' },
      m.profile.stats !== 'on' ? h('p', { className: 'kvcx-warn' }, 'La medición está apagada (pestaña Canales): solo se ven los prospectos.') : null,
      !m.published ? h('p', { className: 'kvcx-warn' }, 'Publica la tarjeta para empezar a medir.') : null,
      h('div', { className: 'kvcx-row kvcx-wrap' },
        h('div', { className: 'kvcx-seg' }, [[7, '7 días'], [30, '30 días'], [90, '90 días'], [0, 'Todo']].map(([d, t]) =>
          h('button', { key: t, type: 'button', className: days === d ? 'kvcx-on' : '', onClick: () => setDays(d) }, t))),
        h(MemberFilter, { value: who, onChange: setWho }),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: loadLeads }, 'Actualizar'),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-primary', onClick: () => KVC.download('Informe_contactos_' + whoSlug + '_' + stamp + '.html', new Blob([reportHtml(st, days, who, recs)], { type: 'text/html;charset=utf-8' })) }, 'Descargar informe'),
        h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => KVC.download('Contactos_' + whoSlug + '_' + stamp + '.csv', new Blob([leadsCsv((l.list || []).filter((x) => who === '*' || String((x.data || {}).for || '') === who), memberName)], { type: 'text/csv;charset=utf-8' })) }, 'CSV')),
      h('div', { className: 'kvcx-kpis' },
        kpi('Aperturas', st.opens, st.mobile ? pct(st.mobile, st.opens) + '% desde el teléfono' : null),
        kpi('Matches', st.matches, st.opens ? st.conversion + '% de las aperturas' : 'personas de las que tienes los datos'),
        kpi('Contactados', st.contacted, st.matches ? pct(st.contacted, st.matches) + '% de los matches' : null),
        kpi('Clientes', st.clients, st.matches ? pct(st.clients, st.matches) + '% de los matches' : null)),
      st.opens === 0 && st.matches === 0 ? h('div', { className: 'kvcx-empty' },
        h('strong', null, 'Aún no hay actividad en este periodo'),
        h('small', null, 'Cada vez que alguien abra tu tarjeta (QR, NFC o enlace), toque un canal, deje sus datos o lo anotes en la app Android, se suma aquí con su origen.')) : null,
      h('section', { className: 'kvcx-chart kvcx-reco' },
        h('h4', null, 'Recomendaciones'),
        h('ul', null, recs.map((r, i) => h('li', { key: i }, r)))),
      h('section', { className: 'kvcx-chart' },
        h('h4', null, 'Embudo: de la apertura al cliente'),
        h('div', { className: 'kvcx-bars' }, st.funnel.map(([label, v], i) =>
          h('div', { key: label, className: 'kvcx-bar-row' },
            h('span', { className: 'kvcx-bar-l kvcx-bar-lw' }, label),
            h('span', { className: 'kvcx-bar-t' }, h('span', { className: 'kvcx-bar-f' + (i === 2 ? ' kvcx-bar-wa' : ''), style: { width: (v / maxF) * 100 + '%' } })),
            h('span', { className: 'kvcx-bar-v' }, String(v)))))),
      h('section', { className: 'kvcx-chart' },
        h('h4', null, 'Por origen: QR, NFC, enlace y app'),
        rows.length ? h('table', { className: 'kvcx-table' },
          h('thead', null, h('tr', null, ['Origen', 'Aperturas', 'Interactuaron', 'Guardaron', 'Matches', 'Clientes', 'Conversión'].map((t) => h('th', { key: t }, t)))),
          h('tbody', null, rows.map(([k, label]) => {
            const o = st.origins[k];
            return h('tr', { key: k || 'directo' }, h('td', null, label), h('td', null, o.opens), h('td', null, o.touched), h('td', null, o.saved), h('td', null, h('strong', null, o.leads)), h('td', null, o.clients), h('td', null, o.opens ? pct(o.leads, o.opens) + '%' : '—'));
          }))) : h('p', { className: 'kvcx-help' }, 'Sin datos en el periodo.'),
        h('p', { className: 'kvcx-help' }, 'Cada QR y enlace lleva su origen: el de tu pantalla, el del PDF, el del fondo de bloqueo, el de la app o widget, la etiqueta NFC y el teléfono a teléfono.' + (st.goes ? ' ' + (st.goes === 1 ? '1 escaneo fue de un QR directo a un canal.' : st.goes + ' escaneos fueron de QR directos a un canal.') : ''))),
      h('section', { className: 'kvcx-chart' },
        h('h4', null, 'Seguimiento'),
        h('div', { className: 'kvcx-stages' }, STAGES.map(([k, t]) => h('div', { key: k, className: 'kvcx-stage-k kvcx-lead-' + k }, h('span', null, t), h('strong', null, String(st.pipeline[k] || 0))))),
        h('p', { className: 'kvcx-help' }, 'Tiempo de respuesta (mediana): ' + (st.responseH === null ? '— (marca como Contactado a quien escribas)' : st.responseH + ' h') + '.'),
        st.due.length ? h('ul', { className: 'kvcx-refs kvcx-due' }, st.due.slice(0, 8).map((d) => h('li', { key: d.id }, h('span', null, d.name + (d.company ? ' · ' + d.company : '')), h('strong', null, d.why)))) : h('p', { className: 'kvcx-help' }, 'Sin seguimientos pendientes.')),
      h('section', { className: 'kvcx-chart' },
        h('h4', null, 'Toques por canal'),
        h('div', { className: 'kvcx-bars' }, CHANNELS.map(([k, label]) =>
          h('div', { key: k, className: 'kvcx-bar-row' },
            h('span', { className: 'kvcx-bar-l' }, label),
            h('span', { className: 'kvcx-bar-t' }, h('span', { className: 'kvcx-bar-f' + (k === 'whatsapp' ? ' kvcx-bar-wa' : ''), style: { width: (st.clicks[k] / maxC) * 100 + '%' } })),
            h('span', { className: 'kvcx-bar-v' }, String(st.clicks[k])))))),
      h('section', { className: 'kvcx-chart' },
        h('h4', null, 'Aperturas y matches por día · últimos ' + (days || 30) + ' días'),
        h('div', { className: 'kvcx-days' },
          h('svg', { viewBox: '0 0 ' + W + ' ' + (H + 18), preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Aperturas y matches por día' },
            h('line', { x1: 0, x2: W, y1: H, y2: H, className: 'kvcx-axis' }),
            st.daily.map((d, i) => {
              const hh = (d.opens / maxD) * (H - 8), hl = (d.leads / maxD) * (H - 8);
              return h('g', { key: d.day },
                h('rect', { x: i * bw + bw * 0.15, y: H - hh, width: Math.max(1, bw * 0.7), height: Math.max(d.opens ? 2 : 0, hh), rx: 2, className: 'kvcx-day' },
                  h('title', null, d.day + ': ' + d.opens + ' aperturas, ' + d.leads + ' matches')),
                d.leads ? h('rect', { x: i * bw + bw * 0.3, y: H - hl, width: Math.max(1, bw * 0.4), height: Math.max(2, hl), rx: 2, className: 'kvcx-day-lead' }) : null);
            }),
            h('text', { x: 0, y: H + 14, className: 'kvcx-axis-t' }, st.daily[0] ? st.daily[0].day.slice(5) : ''),
            h('text', { x: W, y: H + 14, textAnchor: 'end', className: 'kvcx-axis-t' }, st.daily.length ? st.daily[st.daily.length - 1].day.slice(5) : ''),
            h('text', { x: 4, y: 12, className: 'kvcx-axis-t' }, 'máx. ' + maxD)))),
      h('div', { className: 'kvcx-kpis' },
        kpi('NFC', st.nfc, st.opens ? pct(st.nfc, st.opens) + '% de las aperturas' : 'etiqueta o teléfono'),
        kpi('Entregas desde la app', st.app.nfc, st.app.contacts + ' contactos anotados'),
        kpi('Contactos guardados', st.saved, '.vcf descargados'),
        kpi('En inglés', st.opens ? pct(st.en, st.opens) + '%' : '—', st.en + ' aperturas')),
      refs.length ? h('section', { className: 'kvcx-chart' },
        h('h4', null, 'Sitios desde donde llegan'),
        h('ul', { className: 'kvcx-refs' }, refs.map((r) => h('li', { key: r }, h('span', null, r), h('strong', null, String(st.refs[r])))))) : null,
      h('p', { className: 'kvcx-help' }, 'Una apertura cuenta una vez por visita, sin cookies. Match = persona que recibió tu tarjeta y de la que tienes sus datos (dejó el formulario o la anotaste en la app). «Descargar informe» crea un HTML listo para imprimir o guardar como PDF.'));
  }

  /* ── NFC (v2.1) ──
     Lo que hacen Wave Connect, Spreadly o Knowee, sin salir de KIMOS: la
     página de perfil ya es la tarjeta publicada; aquí se prepara la tarjeta
     NFC física (qué grabar y desde dónde) y el QR de respaldo. */
  function NfcPane({ m }) {
    const [who, setWho] = useState('');
    const qrRef = useRef(null);
    const mem = who ? m.team.find((x) => x.key === who) : null;
    const base = mem ? memberUrl(mem.key) : qrTarget();
    const add = (u, q) => u + (u.indexOf('?') >= 0 ? '&' : '?') + q;
    const writeUrl = base ? add(base, 'src=nfc') : '';
    const toolsUrl = base ? add(base, 'nfc=1') : '';
    useEffect(() => {
      if (!qrRef.current || !toolsUrl) return;
      try { qrRef.current.replaceChildren(KVC.qrSvg(toolsUrl, { dark: m.profile.theme.ink })); } catch (e) { qrRef.current.textContent = toolsUrl; }
    }, [toolsUrl]);
    const copy = (t, ok) => { if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => shell.notify({ level: 'success', text: ok })); };
    const prof = mem ? memberProfile(mem) : m.profile;
    const vcf = KVC.vcardLite(prof);
    const vcfBytes = new TextEncoder().encode(vcf).length + 17;
    return h('div', { className: 'kvcx-pane' },
      h('div', { className: 'kvcx-preset' },
        h('div', null,
          h('strong', null, 'Tarjeta NFC física'),
          h('small', null, 'Tu página de perfil ya existe: es tu tarjeta publicada, con foto, WhatsApp, LinkedIn, Instagram, guardar contacto y QR de respaldo. Graba su enlace en una tarjeta, llavero o sticker NFC y basta acercarla a un teléfono para abrirla.'))),
      !m.published ? h('p', { className: 'kvcx-warn' }, 'Publica la tarjeta primero: la etiqueta NFC abre tu página publicada.') : null,
      m.team.length ? h('label', { className: 'kvcx-field' }, h('span', { className: 'kvcx-label' }, 'Tarjeta de'),
        h('select', { className: 'kvcx-input kvcx-select', value: who, onChange: (e) => setWho(e.target.value) },
          h('option', { value: '' }, m.profile.name + ' (principal)'),
          m.team.filter((x) => x.on).map((x) => h('option', { key: x.key, value: x.key }, x.profile.name || x.key)))) : null,
      h('ol', { className: 'kvcx-nfc-steps' },
        h('li', null, h('strong', null, 'Consigue la etiqueta. '), 'NTAG215 o NTAG216: tarjeta PVC, llavero o sticker. Una tarjeta metálica necesita antena «on-metal».'),
        h('li', null, h('strong', null, 'Abre las herramientas NFC en tu Android. '), 'Escanea este QR con el teléfono (Chrome) y elige qué grabar: tu perfil, tu contacto sin internet o WhatsApp directo.'),
        h('li', null, h('strong', null, 'Graba, verifica y bloquea. '), 'Verificar lee la etiqueta y confirma que abre tu tarjeta. Bloquear es permanente: hazlo al final.'),
        h('li', null, h('strong', null, '¿iPhone? '), 'Safari no graba NFC: usa la app gratuita NFC Tools y pega el enlace de abajo (Escribir → Añadir un registro → URL).')),
      toolsUrl ? h('div', { className: 'kvcx-qr' },
        h('div', { className: 'kvcx-qr-img', ref: qrRef }),
        h('div', { className: 'kvcx-qr-meta' },
          h('span', { className: 'kvcx-label' }, 'Herramientas NFC (abrir en Android)'),
          h('code', { className: 'kvcx-url' }, toolsUrl),
          h('div', { className: 'kvcx-row kvcx-wrap' },
            h('button', { type: 'button', className: 'kvcx-btn', onClick: () => copy(toolsUrl, 'Enlace copiado') }, 'Copiar'),
            h('a', { className: 'kvcx-btn', href: toolsUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir')))) : h('p', { className: 'kvcx-warn' }, 'Abre la app como documento para tener enlaces.'),
      writeUrl ? h('div', { className: 'kvcx-qr-meta' },
        h('span', { className: 'kvcx-label' }, 'Enlace que se graba en la etiqueta'),
        h('code', { className: 'kvcx-url' }, writeUrl),
        h('div', { className: 'kvcx-row kvcx-wrap' },
          h('button', { type: 'button', className: 'kvcx-btn', onClick: () => copy(writeUrl, 'Enlace para NFC copiado') }, 'Copiar enlace (para NFC Tools)'),
          h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => copy(vcf, 'Contacto copiado') }, 'Copiar contacto (vCard, ' + vcfBytes + ' bytes)')),
        h('small', { className: 'kvcx-help' }, 'Lleva «src=nfc»: en Informe verás cuántas veces abrieron tu tarjeta acercando el teléfono a la etiqueta.')) : null,
      h('div', { className: 'kvcx-share' },
        h('div', null,
          h('strong', null, 'Tu QR en la pantalla de bloqueo'),
          h('small', null, 'Para quien tenga el NFC apagado o un teléfono sin NFC: descarga el fondo y ponlo como pantalla de bloqueo desde la galería.')),
        h('div', { className: 'kvcx-row kvcx-wrap' },
          ['iphone', 'android'].map((d) => h('button', { key: d, type: 'button', className: 'kvcx-btn', onClick: () => {
            KVC.lockscreenImage(prof, { device: d, qrUrl: base || qrTarget(), resolve: resolveAsset })
              .then((b) => KVC.download('Fondo_QR_' + d + '_' + KVC.slug(prof.name) + '.png', b))
              .catch(() => shell.notify({ level: 'error', text: 'No se pudo generar el fondo' }));
          } }, d === 'iphone' ? 'Fondo para iPhone' : 'Fondo para Android')))),
      h(PhoneSetup, { base, prof }),
      h('div', { className: 'kvcx-compare' },
        h('strong', null, 'Lo que ya tienes, como en Wave Connect, Spreadly o Knowee'),
        h('ul', null,
          h('li', null, '✔ Página de perfil con foto, WhatsApp, LinkedIn, Instagram, web y correo'),
          h('li', null, '✔ Botón para guardar tu contacto en la agenda (.vcf con foto)'),
          h('li', null, '✔ Código QR de respaldo y QR que funciona sin internet'),
          h('li', null, '✔ Tarjeta NFC: grabar, verificar, borrar y bloquear desde Android'),
          h('li', null, '✔ Formulario de prospectos, medición y tarjetas para todo el equipo'),
          h('li', null, m.profile.walletGoogle || m.profile.walletApple ? '✔ Pase en Google Wallet y Apple Wallet' : '○ Pase en Google Wallet y Apple Wallet: falta firmarlo (pestaña Publicar)'))));
  }

  /* «Tu tarjeta en tu teléfono» (v2.3): cada persona vincula la app Android
     con SU tarjeta. El código lleva a su tarjeta con ?app=1, que guía la
     instalación (APK servido por KIMOS desde este .kapp) y el vínculo. */
  function PhoneSetup({ base, prof }) {
    const ref = useRef(null);
    const setup = base ? base + (base.indexOf('?') >= 0 ? '&' : '?') + 'app=1' : '';
    const apk = resolveAsset(ANDROID_APK_ASSET);
    useEffect(() => {
      if (!ref.current || !setup) return;
      try { ref.current.replaceChildren(KVC.qrSvg(setup, { dark: prof.theme.ink })); } catch (e) { ref.current.textContent = setup; }
    }, [setup]);
    const copy = (t, ok) => { if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => shell.notify({ level: 'success', text: ok })); };
    return h('div', { className: 'kvcx-share' },
      h('div', null,
        h('strong', null, 'Tarjeta de ' + prof.name + ' en su teléfono'),
        h('small', null, 'Con este código, ' + prof.name.split(' ')[0] + ' instala la app KIMOS vCard para Android y la deja identificada como su tarjeta: compartir acercando teléfonos, grabar etiquetas, widget y fondo de bloqueo con su QR. Sus toques NFC y prospectos le llegan a esa persona.')),
      setup ? h('div', { className: 'kvcx-qr' },
        h('div', { className: 'kvcx-qr-img', ref }),
        h('div', { className: 'kvcx-qr-meta' },
          h('ol', { className: 'kvcx-nfc-steps' },
            h('li', null, 'Escanea el código con la cámara del Android.'),
            h('li', null, 'Toca «Descargar la app (APK)» e instálala.'),
            h('li', null, 'Toca «Abrir y vincular en la app».')),
          h('div', { className: 'kvcx-row kvcx-wrap' },
            h('button', { type: 'button', className: 'kvcx-btn', onClick: () => copy(setup, 'Enlace de vinculación copiado') }, 'Copiar enlace'),
            h('a', { className: 'kvcx-btn kvcx-btn-primary', href: apk, download: 'KIMOS-vCard.apk' }, 'Descargar la app (APK)')))) :
        h('p', { className: 'kvcx-warn' }, 'Abre la app como documento y publica la tarjeta para tener el código de vinculación.'),
      h('small', { className: 'kvcx-help' }, 'En iPhone no hay app: el mismo enlace muestra cómo agregar la tarjeta al inicio y poner el QR como fondo.'));
  }

  function Component() {
    const [st, setSt] = useState({ model, ui, leads, directory });
    useEffect(() => { listeners.add(setSt); return () => listeners.delete(setSt); }, []);
    const m = st.model, u = st.ui, p = m.profile;
    if (!KVC || !p) {
      return h('div', { className: 'kimos-vcard' },
        h('div', { className: 'kvcx-boot' },
          h('strong', null, coreErr ? 'No se pudo abrir KIMOS vCard' : 'Abriendo KIMOS vCard…'),
          coreErr ? h('small', null, coreErr) : null));
    }
    const pane = {
      perfil: h('div', { className: 'kvcx-pane' },
        h(TemplatePicker, null),
        !p.whatsapp ? h('p', { className: 'kvcx-warn' }, 'Falta tu WhatsApp (pestaña Canales): es el canal principal de la tarjeta.') : null,
        h(ImageField, { label: 'Foto de perfil', k: 'photo', kind: 'photo', profile: p }),
        h('div', { className: 'kvcx-grid' },
          h(Field, { label: 'Nombre en la tarjeta', k: 'name', profile: p, wide: true }),
          h(Field, { label: 'Nombre(s)', k: 'firstName', profile: p, help: 'Para la agenda del teléfono' }),
          h(Field, { label: 'Apellidos', k: 'lastName', profile: p }),
          h(Field, { label: 'Cargo', k: 'title', profile: p }),
          h(Field, { label: 'Empresa', k: 'company', profile: p }),
          h(Field, { label: 'Frase', k: 'tagline', profile: p, area: true, wide: true })),
        h('div', { className: 'kvcx-sub' }, 'English · tarjeta en inglés'),
        h('div', { className: 'kvcx-grid' },
          h(Field, { label: 'Cargo (inglés)', k: 'titleEn', profile: p, placeholder: 'CEO · Founder' }),
          h(Field, { label: 'Lema del reverso (inglés)', k: 'mottoEn', profile: p }),
          h(Field, { label: 'Frase (inglés)', k: 'taglineEn', profile: p, area: true, wide: true,
            help: 'Quien abre la tarjeta con el teléfono en inglés la ve en inglés; el botón EN/ES la cambia. Vacío = se usa el texto en español.' }))),
      canales: h('div', { className: 'kvcx-pane' },
        h('div', { className: 'kvcx-grid' },
          h(Field, { label: 'WhatsApp · canal principal', k: 'whatsapp', profile: p, placeholder: '56987161097', type: 'tel', help: 'Con código de país, solo dígitos. Vacío = el del teléfono.' }),
          h(Field, { label: 'Teléfono visible', k: 'phone', profile: p, placeholder: '+56 9 8716 1097', type: 'tel' }),
          h(Field, { label: 'Mensaje inicial de WhatsApp', k: 'whatsappMsg', profile: p, area: true, wide: true }),
          h(Field, { label: 'Mensaje inicial de WhatsApp (inglés)', k: 'whatsappMsgEn', profile: p, area: true, wide: true }),
          h('label', { className: 'kvcx-check kvcx-wide' },
            h('input', { type: 'checkbox', checked: p.leadForm === 'on', onChange: (e) => updateProfile({ leadForm: e.target.checked ? 'on' : 'off' }) }),
            h('span', null, h('strong', null, 'Formulario «Déjame tus datos»'),
              h('small', null, 'Quien escanea puede dejarte nombre, empresa, correo y teléfono. Llegan a la pestaña Prospectos.'))),
          h('label', { className: 'kvcx-check kvcx-wide' },
            h('input', { type: 'checkbox', checked: p.stats === 'on', onChange: (e) => updateProfile({ stats: e.target.checked ? 'on' : 'off' }) }),
            h('span', null, h('strong', null, 'Medición'),
              h('small', null, 'Cuenta aperturas de la tarjeta y toques en cada canal. Sin cookies ni datos personales de quien la abre.'))),
          h(Field, { label: 'Correo', k: 'email', profile: p, type: 'email' }),
          h(Field, { label: 'Sitio web', k: 'website', profile: p, type: 'url' }),
          h(Field, { label: 'LinkedIn', k: 'linkedin', profile: p, type: 'url' }),
          h(Field, { label: 'Instagram', k: 'instagram', profile: p, placeholder: '@cuenta o URL' }),
          h(Field, { label: 'Dirección', k: 'address', profile: p, wide: true }),
          h(Field, { label: 'Ciudad', k: 'city', profile: p }),
          h(Field, { label: 'País', k: 'country', profile: p }))),
      marca: h('div', { className: 'kvcx-pane' },
        h(BrandPicker, { p }),
        h('div', { className: 'kvcx-sub' }, 'Ajuste manual'),
        h(ImageField, { label: 'Logo completo (tarjeta 3D)', k: 'logo', kind: 'logo', profile: p }),
        h(ImageField, { label: 'Isotipo (cabecera y centro del QR)', k: 'logoMark', kind: 'logo', profile: p }),
        h(ImageField, { label: 'Logotipo en texto (cabecera)', k: 'logoWord', kind: 'logo', profile: p }),
        h('div', { className: 'kvcx-colors' },
          h(ColorField, { label: 'Principal', k: 'primary', profile: p }),
          h(ColorField, { label: 'Acento', k: 'accent', profile: p }),
          h(ColorField, { label: 'Texto / QR', k: 'ink', profile: p }),
          h(ColorField, { label: 'Panel suave', k: 'soft', profile: p }),
          h('button', { type: 'button', className: 'kvcx-btn kvcx-btn-ghost', onClick: () => updateProfile({ theme: KVC.DEFAULT_PROFILE.theme }) }, 'Colores por defecto')),
        h('div', { className: 'kvcx-grid' },
          h(Field, { label: 'ID de la tarjeta', k: 'cardId', profile: p }),
          h(Field, { label: 'Ubicación (reverso)', k: 'location', profile: p }),
          h(Field, { label: 'Lema (reverso)', k: 'motto', profile: p, area: true, wide: true }),
          h(Field, { label: 'Hashtag', k: 'hashtag', profile: p }),
          h(Field, { label: 'Tipografía', k: 'font', profile: p, help: 'Familia de la marca (si está instalada en el equipo).' }))),
      publicar: h(PublishPane, { m }),
      prospectos: h(LeadsPane, { l: st.leads, m }),
      medicion: h(StatsPane, { l: st.leads, m }),
      equipo: h(TeamPane, { m, dir: st.directory }),
      nfc: h(NfcPane, { m }),
    }[u.tab];

    return h('div', { className: 'kimos-vcard' },
      h('header', { className: 'kvcx-top' },
        h('div', { className: 'kvcx-title' },
          h('strong', null, 'KIMOS vCard'),
          h('span', { className: 'kvcx-ver', title: 'KIMOS vCard v' + APP_VERSION }, 'v' + APP_VERSION),
          m.published ? h('span', { className: 'kvcx-pill-ok' }, '● Publicada') : null),
        h('nav', { className: 'kvcx-tabs' }, TABS.map((t) =>
          h('button', { key: t.id, type: 'button', className: 'kvcx-tab' + (u.tab === t.id ? ' kvcx-tab-on' : ''), onClick: () => { setUi({ tab: t.id }); if (t.id === 'prospectos' || t.id === 'medicion') void loadLeads(); } },
            t.label,
            t.id === 'prospectos' && newLeads(st.leads) ? h('span', { className: 'kvcx-badge' }, newLeads(st.leads)) : null))),
        h('div', { className: 'kvcx-actions' },
          h('div', { className: 'kvcx-seg' },
            h('button', { type: 'button', className: u.device === 'mobile' ? 'kvcx-on' : '', onClick: () => setUi({ device: 'mobile' }) }, 'Móvil'),
            h('button', { type: 'button', className: u.device === 'desktop' ? 'kvcx-on' : '', onClick: () => setUi({ device: 'desktop' }) }, 'Escritorio')))),
      u.error ? h('div', { className: 'kvcx-error' }, u.error, h('button', { type: 'button', onClick: () => setUi({ error: '' }) }, '×')) : null,
      // Prospectos e Informe usan todo el ancho: tablas y gráficos no caben junto a la vista previa.
      h('div', { className: 'kvcx-body' + (u.tab === 'medicion' || u.tab === 'prospectos' ? ' kvcx-body-wide' : '') },
        h('section', { className: 'kvcx-editor' }, m.loaded ? pane : h('p', { className: 'kvcx-help' }, 'Cargando…')),
        u.tab === 'medicion' || u.tab === 'prospectos' ? null : h('section', { className: 'kvcx-preview' },
          h('div', { className: 'kvcx-preview-k' }, 'Así la verá quien escanee tu QR'),
          u.previewMember && m.team.find((x) => x.key === u.previewMember)
            ? h('div', { className: 'kvcx-preview-who' }, 'Tarjeta de ' + memberName(u.previewMember) + ' · ',
              h('button', { type: 'button', onClick: () => setUi({ previewMember: '' }) }, 'volver a la principal'))
            : null,
          m.loaded ? (() => {
            const mem = u.previewMember ? m.team.find((x) => x.key === u.previewMember) : null;
            return mem
              ? h(Preview, { profile: memberProfile(mem), qrUrl: memberUrl(mem.key) || qrTarget(), device: u.device, leads: m.published, member: mem.key })
              : h(Preview, { profile: p, qrUrl: qrTarget(), device: u.device, leads: m.published });
          })() : null)));
  }

  return {
    Component,
    unmount() {
      disposed = true;
      clearTimeout(saveT);
      clearTimeout(pubT);
      clearInterval(leadsTimer);
      listeners.clear();
      if (typeof agentOff === 'function') agentOff();
    },
  };
}
