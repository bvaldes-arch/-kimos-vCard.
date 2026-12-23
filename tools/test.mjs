#!/usr/bin/env node
/**
 * Prueba de punta a punta de la tarjeta en Chromium (Playwright):
 *  - la tarjeta autónoma (docs/) se pinta en móvil y escritorio, en sus 3 vistas;
 *  - CADA QR visible se decodifica (jsQR) y debe dar exactamente la URL esperada;
 *  - todos los enlaces de canal son reales (wa.me, mailto, linkedin, https…);
 *  - el vCard generado tiene los campos y la foto.
 * Uso: node tools/test.mjs [--shots dir]
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const EXPECTED = process.env.KVC_PUBLIC_URL || pkg.kvc.publicUrl;
const EXPECTED_NFC = EXPECTED + (EXPECTED.includes('?') ? '&' : '?') + 'src=nfc';
// v2.4: cada QR lleva su origen (?src=) para el Informe.
const EXPECTED_QR = EXPECTED + (EXPECTED.includes('?') ? '&' : '?') + 'src=qr';
const EXPECTED_LOCK = EXPECTED + (EXPECTED.includes('?') ? '&' : '?') + 'src=lock';
const shotsIdx = process.argv.indexOf('--shots');
const SHOTS = shotsIdx > 0 ? process.argv[shotsIdx + 1] : '';
const jsqrSrc = fs.readFileSync(path.join(ROOT, 'tools/vendor/jsQR.js'), 'utf8');

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.vcf': 'text/vcard' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, 'docs', decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(path.join(ROOT, 'docs')) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✖ ') + m); if (!c) fails++; };

async function decodeQrs(page, label, expected = EXPECTED_QR) {
  const results = await page.evaluate(async (src) => {
    // eslint-disable-next-line no-new-func
    const jsQR = new Function(src + '; return jsQR;')();
    const out = [];
    for (const svg of document.querySelectorAll('.kvc-qr-slot svg')) {
      const r = svg.getBoundingClientRect();
      if (!r.width || svg.closest('[hidden]')) continue;
      const xml = new XMLSerializer().serializeToString(svg);
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); });
      const px = 600, c = document.createElement('canvas'); c.width = px + 80; c.height = px + 80;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
      g.drawImage(img, 40, 40, px, px);
      const d = g.getImageData(0, 0, c.width, c.height);
      const code = jsQR(d.data, d.width, d.height);
      out.push(code ? code.data : null);
    }
    return out;
  }, jsqrSrc);
  ok(results.length > 0, `${label}: ${results.length} QR visibles`);
  results.forEach((r, i) => ok(r === expected, `${label}: QR #${i + 1} decodifica → ${r}`));
}

const browser = await chromium.launch();
for (const [name, ctxOpts] of [
  ['móvil', { viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: true, hasTouch: true }],
  ['escritorio', { viewport: { width: 1280, height: 860 }, deviceScaleFactor: SHOTS ? 2 : 1 }],
]) {
  console.log(`\n▶ ${name}`);
  const ctx = await browser.newContext(Object.assign({ acceptDownloads: true, locale: 'es-CL' }, ctxOpts));
  await ctx.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'wa' }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('.kvc-hub');
  await page.waitForTimeout(600);
  ok(await page.locator('.kvc-hub').isVisible(), 'arranca en la vista Hub (lo primero que ve quien escanea)');
  ok((await page.locator('.kvc-name').textContent()) === 'Bryan Valdes Ch.', 'nombre correcto');
  const imgs = await page.$$eval('.kvc img', (els) => els.filter((e) => e.offsetParent).map((e) => [e.getAttribute('src'), e.naturalWidth]));
  ok(imgs.every(([, w]) => w > 0), `imágenes cargadas (${imgs.length}): foto y logo oficial`);
  const hrefs = await page.$$eval('.kvc-hl', (els) => els.map((e) => e.href));
  const want = [/^https:\/\/wa\.me\/56987161097\?text=/, /^mailto:bvaldes@figit\.ai/, /^https:\/\/www\.linkedin\.com\/in\//, /^https:\/\/figit\.ai/, /^https:\/\/www\.instagram\.com\/figit\.chile\/$/, /^tel:\+56987161097$/, /^https:\/\/www\.google\.com\/maps\//];
  want.forEach((re, i) => ok(re.test(hrefs[i] || ''), `canal ${i + 1}: ${hrefs[i]}`));
  ok((await page.locator('.kvc-hl').first().textContent()).includes('WhatsApp'), 'WhatsApp es el primer canal');
  ok(await page.locator('.kvc-pill-wa').isVisible(), 'acceso rápido de WhatsApp en el Hub');
  ok((await page.locator('.kvc-hub a[href^="mailto:"]').count()) === 1, 'el correo aparece una sola vez en el Hub');
  ok(await page.locator('.kvc-hub .kvc-corner-logo img').isVisible(), 'logo de la marca arriba a la izquierda del Hub');
  ok(/CEO · Fundador/i.test(await page.locator('.kvc-hub .kvc-title').textContent()) && (await page.locator('.kvc-hub .kvc-company').textContent()) === 'FIGIT.ai', 'cargo bajo el nombre y empresa debajo');
  await decodeQrs(page, 'Hub');

  // v1.2 · «Déjame tus datos» sin gateway: valida y abre WhatsApp con los datos.
  ok((await page.textContent('.kvc-lead-send')).trim() === 'Enviar mis datos', 'formulario: el botón dice «Enviar mis datos»');
  await page.click('.kvc-lead-send');
  ok((await page.locator('.kvc-lead-msg').textContent()).includes('nombre'), 'formulario: exige nombre');
  await page.fill('#kvc-lead-name', 'Ana Rojas');
  await page.click('.kvc-lead-send');
  ok((await page.locator('.kvc-lead-msg').textContent()).includes('correo o un teléfono'), 'formulario: exige correo o teléfono');
  await page.fill('#kvc-lead-email', 'ana@acme');
  await page.click('.kvc-lead-send');
  ok((await page.locator('.kvc-lead-msg').textContent()).includes('no parece válido'), 'formulario: valida el correo');
  await page.fill('#kvc-lead-email', 'ana@acme.cl');
  await page.fill('#kvc-lead-company', 'Acme');
  await page.fill('#kvc-lead-message', 'Quiero una demo');
  const [pop] = await Promise.all([ctx.waitForEvent('page'), page.click('.kvc-lead-send')]);
  await pop.waitForLoadState().catch(() => {});
  const waUrl = decodeURIComponent(pop.url());
  ok(waUrl.startsWith('https://wa.me/56987161097?text=') && waUrl.includes('soy Ana Rojas de Acme') && waUrl.includes('ana@acme.cl') && waUrl.includes('Quiero una demo'),
    'formulario: abre WhatsApp de Bryan con los datos → ' + waUrl.slice(0, 90) + '…');
  await pop.close();

  // v1.2 · inglés
  await page.click('.kvc-lang');
  await page.waitForTimeout(200);
  ok((await page.locator('.kvc-save span').first().textContent()) === 'Save Contact to Phone', 'EN: botón principal en inglés');
  ok(/CEO · Founder/.test(await page.locator('.kvc-hub .kvc-title').textContent()), 'EN: cargo en inglés');
  ok((await page.locator('.kvc-hl').first().getAttribute('href')).includes(encodeURIComponent("Hi Bryan")), 'EN: mensaje de WhatsApp en inglés');
  await page.click('.kvc-lang');
  await page.waitForTimeout(200);
  ok((await page.locator('.kvc-save span').first().textContent()) === 'Guardar Contacto en el Teléfono', 'ES: vuelve al español');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-1-hub.png`), fullPage: true });

  // vCard
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.kvc-save')]);
  const vcf = fs.readFileSync(await dl.path(), 'utf8');
  ok(/FN:Bryan Valdes Ch\./.test(vcf) && /TEL;TYPE=CELL,VOICE,PREF:\+56987161097/.test(vcf) && /EMAIL;[^:]*:bvaldes@figit\.ai/.test(vcf), 'vCard con nombre, teléfono y correo');
  ok(/PHOTO;ENCODING=b;TYPE=JPEG:/.test(vcf), 'vCard incluye la foto');

  await page.click('.kvc-tab[data-v="card"]');
  await page.waitForTimeout(500);
  await decodeQrs(page, 'Tarjeta 3D');
  ok(/^https:\/\/wa\.me\/56987161097/.test(await page.locator('.kvc-front .kvc-fr.kvc-c-whatsapp').getAttribute('href')), 'la Tarjeta 3D tiene enlace a WhatsApp');
  ok(await page.locator('.kvc-front-main .kvc-front-logo img').isVisible(), 'logo arriba a la derecha de la Tarjeta 3D');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-2-tarjeta.png`) });
  await page.click('.kvc-scene', { position: { x: 30, y: 30 } });
  await page.waitForTimeout(900);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-3-reverso.png`) });

  await page.click('.kvc-tab[data-v="qr"]');
  await page.waitForTimeout(400);
  await decodeQrs(page, 'Código QR');
  ok(await page.locator('.kvc-panel-qr .kvc-corner-logo img').isVisible(), 'logo arriba a la derecha en Código QR');
  for (const [k, re] of [['whatsapp', /^https:\/\/wa\.me\/56987161097/], ['website', /^https:\/\/figit\.ai/], ['instagram', /^https:\/\/www\.instagram\.com\/figit\.chile\/$/], ['linkedin', /^https:\/\/www\.linkedin\.com\/in\//]]) {
    await page.click(`.kvc-dest[data-k="${k}"]`);
    const url = await page.inputValue('.kvc-qrview .kvc-input');
    ok(re.test(url), `destino ${k} → ${url.slice(0, 60)}`);
    await decodeQrs(page, `QR → ${k}`, url);
  }
  // v1.2 · QR sin internet: el contacto va dentro del código.
  await page.click('.kvc-dest[data-k="vcard"]');
  const vc = (await page.evaluate(async (src) => {
    const jsQR = new Function(src + '; return jsQR;')();
    const svg = document.querySelector('.kvc-qrview .kvc-qr-slot svg');
    const im = svg.querySelector('image');
    if (im) { const r = await fetch(im.getAttribute('href')); const b = await r.blob(); im.setAttribute('href', await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); })); }
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image(); await new Promise((r) => { img.onload = r; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); });
    const c = document.createElement('canvas'); c.width = 760; c.height = 760; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 760, 760); g.drawImage(img, 40, 40, 680, 680);
    const d = g.getImageData(0, 0, 760, 760); const k = jsQR(d.data, 760, 760); return k ? k.data : '';
  }, jsqrSrc)) || '';
  ok(vc.startsWith('BEGIN:VCARD') && vc.includes('FN:Bryan Valdes Ch.') && vc.includes('TEL;TYPE=CELL:+56987161097') && vc.includes('EMAIL:bvaldes@figit.ai'),
    'QR sin internet (con logo) decodifica el contacto completo');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-6-qr-offline.png`), fullPage: true });
  if (SHOTS) await page.click('.kvc-dest[data-k="whatsapp"]');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-5-qr-whatsapp.png`), fullPage: true });
  await page.click('.kvc-dest[data-k="card"]');
  // El PNG HD (con el isotipo al centro) también debe leerse.
  const [pngDl] = await Promise.all([page.waitForEvent('download'), page.click('.kvc-qr-actions .kvc-btn-s-primary')]);
  const pngData = 'data:image/png;base64,' + fs.readFileSync(await pngDl.path()).toString('base64');
  const pngText = await page.evaluate(async ([src, url]) => {
    const jsQR = new Function(src + '; return jsQR;')();
    const img = new Image(); await new Promise((r) => { img.onload = r; img.src = url; });
    const c = document.createElement('canvas'); c.width = 700; c.height = 700;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 700, 700); g.drawImage(img, 50, 50, 600, 600);
    const d = g.getImageData(0, 0, 700, 700); const code = jsQR(d.data, 700, 700); return code ? code.data : null;
  }, [jsqrSrc, pngData]);
  ok(pngText === EXPECTED_QR, 'PNG HD con logo decodifica → ' + pngText);
  // Un destino no ejecutable se rechaza y el QR se queda con el real.
  await page.fill('.kvc-qrview .kvc-input', 'blob:https://x/123');
  await page.dispatchEvent('.kvc-qrview .kvc-input', 'input');
  ok((await page.locator('.kvc-field-err').textContent()).length > 0, 'rechaza un destino blob: (no ejecutable)');
  await decodeQrs(page, 'Código QR tras blob:');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-4-qr.png`), fullPage: true });
  ok(errors.length === 0, 'sin errores de consola' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}
// ── v2.1 · Herramientas NFC (lector NFC simulado: Web NFC no existe en el servidor de pruebas)
console.log('\n▶ NFC (Android con Chrome)');
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'es-CL',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36' });
  await ctx.addInitScript(() => {
    window.__tag = null; window.__ops = [];
    window.NDEFReader = function () { this.onreading = null; };
    window.NDEFReader.prototype.write = function (msg) { window.__ops.push('write'); window.__tag = msg.records[0]; return Promise.resolve(); };
    window.NDEFReader.prototype.makeReadOnly = function () { window.__ops.push('lock'); return Promise.resolve(); };
    window.NDEFReader.prototype.scan = function () {
      const self = this; window.__ops.push('scan');
      setTimeout(() => {
        const t = window.__tag; const enc = new TextEncoder();
        const rec = !t ? { recordType: 'empty' } : { recordType: t.recordType, mediaType: t.mediaType, data: new DataView((t.data instanceof Uint8Array ? t.data : enc.encode(t.data)).buffer) };
        self.onreading && self.onreading({ serialNumber: '04:aa', message: { records: [rec] } });
      }, 50);
      return Promise.resolve();
    };
  });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(base + '?nfc=1', { waitUntil: 'networkidle' });
  await page.waitForSelector('.kvc-nfcview:not([hidden])');
  ok(true, 'con ?nfc=1 abre en las herramientas NFC');
  ok(await page.locator('.kvc-tab[data-v="nfc"]').isVisible(), 'pestaña NFC visible');
  ok((await page.textContent('.kvc-nfc-status')).includes('puede grabar'), 'detecta que el teléfono puede grabar');
  ok(/bytes · cabe en una etiqueta NTAG213/.test(await page.textContent('.kvc-nfc-size')), 'tamaño y etiqueta recomendada: ' + await page.textContent('.kvc-nfc-size'));
  await page.click('.kvc-nfcview button:has-text("Grabar")');
  await page.waitForTimeout(150);
  const tag1 = await page.evaluate(() => window.__tag);
  const EXPECTED_NFC_PAGE = EXPECTED_NFC;
  ok(tag1 && tag1.recordType === 'url' && tag1.data === EXPECTED_NFC_PAGE, 'graba la URL del perfil con src=nfc → ' + (tag1 && tag1.data));
  await page.click('.kvc-nfcview button:has-text("Verificar")');
  await page.waitForTimeout(300);
  ok((await page.locator('.kvc-nfc-log li').first().textContent()).includes('Verificada'), 'verifica leyendo la etiqueta');
  await page.click('.kvc-nfc-opt[data-k="vcard"]');
  await page.click('.kvc-nfcview button:has-text("Grabar")');
  await page.waitForTimeout(150);
  const tag2 = await page.evaluate(() => ({ t: window.__tag.recordType, m: window.__tag.mediaType, d: new TextDecoder().decode(window.__tag.data) }));
  ok(tag2.t === 'mime' && tag2.m === 'text/vcard' && tag2.d.includes('FN:Bryan Valdes Ch.') && tag2.d.includes('TEL;TYPE=CELL:+56987161097'), 'graba el contacto (vCard) como registro MIME');
  await page.click('.kvc-nfcview button:has-text("Bloquear")');
  ok((await page.evaluate(() => window.__ops.filter((o) => o === 'lock').length)) === 0, 'bloquear pide un segundo toque');
  await page.click('.kvc-nfcview .kvc-nfc-lock');
  await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__ops.filter((o) => o === 'lock').length)) === 1, 'bloquea con el segundo toque');
  await page.click('.kvc-nfcview button:has-text("Borrar")');
  await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__tag.recordType)) === 'empty', 'borra la etiqueta');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'nfc-android.png'), fullPage: true });
  ok((await page.getAttribute('.kvc-nfc-more a[download]', 'href')) === 'app/KIMOS-vCard.apk', 'enlace a la app Android (APK)');
  ok((await page.getAttribute('.kvc-nfc-more a[href^="kimosvcard://"]', 'href')).includes('url=' + encodeURIComponent(EXPECTED)), 'botón «Configurar la app» con el enlace de la tarjeta');
  ok(errs.length === 0, 'sin errores' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
console.log('\n▶ Tu tarjeta en tu teléfono (?app=1)');
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, locale: 'es-CL',
    userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  const page = await ctx.newPage();
  await page.goto(base + '?app=1', { waitUntil: 'networkidle' });
  await page.waitForSelector('.kvc-app-steps');
  ok(true, 'con ?app=1 abre los pasos para instalar y vincular');
  ok((await page.getAttribute('.kvc-app-step a[download]', 'href')) === 'app/KIMOS-vCard.apk', 'paso 1: descarga del APK');
  const intent = await page.getAttribute('.kvc-app-step a[href^="intent://"]', 'href');
  ok(/^intent:\/\/config\?url=/.test(intent) && intent.includes('#Intent;scheme=kimosvcard;package=dev.kimos.vcard;S.browser_fallback_url=') && intent.includes(encodeURIComponent(EXPECTED)),
    'paso 2: abre la app vinculada (o descarga el APK si falta)');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'app-setup-android.png') });
  await ctx.close();
}
console.log('\n▶ Fondo de pantalla con QR');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-CL', acceptDownloads: true });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.click('.kvc-tab[data-v="qr"]');
  for (const [dev, W, H] of [['iPhone', 1179, 2556], ['Android', 1080, 2400]]) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.kvc-lock button:has-text("' + dev + '")')]);
    const data = 'data:image/png;base64,' + fs.readFileSync(await dl.path()).toString('base64');
    const r = await page.evaluate(async ([src, url]) => {
      const jsQR = new Function(src + '; return jsQR;')();
      const img = new Image(); await new Promise((ok) => { img.onload = ok; img.src = url; });
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const k = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      return { w: img.width, h: img.height, qr: k ? k.data : null };
    }, [jsqrSrc, data]);
    ok(r.w === W && r.h === H && r.qr === EXPECTED_LOCK, `fondo ${dev} ${r.w}×${r.h}, su QR abre ${r.qr}`);
    if (SHOTS) fs.copyFileSync(await dl.path(), path.join(SHOTS, 'fondo-' + dev + '.png'));
  }
  await ctx.close();
}
console.log('\n▶ NFC (iPhone y computador)');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, locale: 'es-CL',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage();
  await page.goto(base + '?nfc=1', { waitUntil: 'networkidle' });
  await page.waitForSelector('.kvc-nfcview:not([hidden])');
  ok((await page.textContent('.kvc-nfc-guide')).includes('NFC Tools'), 'iPhone: guía con la app NFC Tools');
  ok((await page.locator('.kvc-nfcview button:has-text("Grabar")').count()) === 0, 'iPhone: no ofrece grabar desde Safari');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'nfc-iphone.png'), fullPage: true });
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'es-CL' });
  const p2 = await c2.newPage();
  await p2.goto(base + '?nfc=1', { waitUntil: 'networkidle' });
  await p2.waitForSelector('.kvc-nfc-qr svg');
  ok(true, 'computador: QR para abrir las herramientas en el Android');
  await c2.close();
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-CL' });
  const p3 = await c3.newPage();
  await p3.goto(base, { waitUntil: 'networkidle' });
  ok((await p3.locator('.kvc-tab[data-v="nfc"]').count()) === 0, 'quien escanea la tarjeta no ve las herramientas NFC');
  await c3.close();
}

await browser.close();
server.close();
console.log(fails ? `\n✖ ${fails} fallos` : '\n✔ todo correcto');
process.exit(fails ? 1 : 0);
