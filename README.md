# KIMOS vCard

Tarjeta de contacto virtual con **código QR real** para KIMOS Enterprise.
Quien escanea el QR abre la tarjeta digital —**Hub** de canales, **Tarjeta 3D**
y **Código QR**— con WhatsApp como canal principal, correo, LinkedIn, sitio web,
Instagram, llamada y ubicación, y guarda el contacto (.vcf con foto) en su
agenda en un toque.

Perfil de fábrica: **Bryan Valdes Ch. · CEO & Fundador · FIGIT.ai**. Para otra
empresa, la app asume su identidad desde el registro de marcas de KIMOS
(colores, logos, tipografía) y la persona conectada.

## Entregables

| Archivo | Qué es |
|---|---|
| [`kimos-vcard-2.4.0.kapp`](kimos-vcard-2.4.0.kapp) | La app para KIMOS: Tienda → *Instalar desde archivo* (superadmin). |
| [`docs/index.html`](docs/index.html) | La tarjeta pública autónoma (lo que se abre al escanear). Publicada con GitHub Pages. |
| [`docs/Bryan_Valdes_FIGIT_Tarjeta_Digital.pdf`](docs/Bryan_Valdes_FIGIT_Tarjeta_Digital.pdf) | PDF interactivo: QR protagonista + botones con enlace (WhatsApp, contacto, correo, LinkedIn, web, Instagram, llamar, ubicación) y la tarjeta ejecutiva. |
| [`docs/contacto.vcf`](docs/contacto.vcf) | Contacto con foto, enlazado desde el PDF («Guardar contacto»). |
| [`app/kimos-vcard/`](app/kimos-vcard) | La app desempaquetada, con la misma forma que `kimos-packages/apps/kimos-vcard`. |

## Activar el enlace del QR (una sola vez)

El QR del PDF y de `docs/` apunta a **https://bvaldes-arch.github.io/-kimos-vCard./**.
Para que esa dirección responda:

1. GitHub → este repositorio → **Settings → Pages**.
2. *Source*: **Deploy from a branch** · rama con estos archivos · carpeta **`/docs`** → *Save*.
3. En 1–2 minutos la tarjeta queda en línea. Ábrela una vez en tu teléfono para confirmarlo.

¿Prefieres tu dominio (p. ej. `figit.ai/bryan`)? Sube el contenido de `docs/`
a esa ruta y regenera con tu URL:

```bash
KVC_PUBLIC_URL=https://figit.ai/bryan/ node tools/build.mjs
```

```bash
KVC_PUBLIC_URL=https://figit.ai/bryan/ node tools/make-pdf.mjs
```

Dentro de KIMOS no hace falta nada de esto: al **Publicar**, el QR apunta a
`{tu KIMOS}/api/apps/kimos-vcard/asset/card.html?i={documento}`, que sirve el
propio KIMOS. El botón **Probar el QR** comprueba que ese enlace abre tu tarjeta.

## Novedades 2.4 «Contactos»

Registro, seguimiento e informe de cada contacto (match) hecho con la tarjeta,
por todos sus canales:

- **Origen en cada QR y enlace** (`?src=`): QR en pantalla (`qr`), del PDF
  (`pdf`), del fondo de bloqueo (`lock`), de la app o el widget (`app-qr`),
  etiqueta NFC (`nfc`), teléfono a teléfono (`app-nfc`) y enlace compartido
  (`link`). Cada apertura, toque de canal, contacto guardado y prospecto queda
  atribuido a su origen.
- **QR directo a WhatsApp, web, Instagram o LinkedIn medibles**: con la
  medición activa pasan un instante por la tarjeta (`?go=whatsapp&src=qr`),
  se cuentan y abren el canal.
- **Prospectos con seguimiento**: etapas (Nuevo, Contactado, Reunión,
  Cliente, Descartado), próximo seguimiento (mañana, 3 días, 1 semana), notas
  con historial, filtro de pendientes (vencidos o «Nuevo» sin respuesta en
  48 h) y exportación CSV.
- **Informe** (antes Medición): embudo apertura → interacción → match →
  contactado → reunión → cliente, tabla por origen, canales tocados, etapas,
  tiempo de respuesta, pendientes y recomendaciones. «Descargar informe» crea
  un HTML listo para imprimir o guardar como PDF.
- **App Android 1.2.0**: pestaña **Contactos** para anotar a cada persona
  (cómo se conocieron: NFC, QR, etiqueta, evento, referido; dónde; nota),
  seguimiento con WhatsApp, llamada o correo en un toque, informe propio
  (entregas por NFC, matches, contactados, clientes) para compartir y CSV.
  Cuenta cada tarjeta entregada por NFC y, vinculada con KIMOS, envía los
  contactos a Prospectos y los totales al Informe de esa persona. Acepta
  contactos compartidos desde la agenda (.vcf).
- Agente: `GET_STATS` (informe con recomendaciones) y `SET_LEAD_STAGE`.

## Novedades 2.3 «Mi teléfono»

- **Cada usuario, su identidad**: en KIMOS → pestaña NFC, elige la persona y
  escanea su código con su Android. Su tarjeta (`?app=1`) guía la instalación
  y abre la app ya identificada como esa persona.
- **El APK viaja en el .kapp**: KIMOS lo sirve en
  `/api/apps/kimos-vcard/asset/KIMOS-vCard.apk`.

## Novedades 2.2 «Conectar»

- **App KIMOS vCard para Android** (`android/`, APK en
  `https://bvaldes-arch.github.io/-kimos-vCard./app/KIMOS-vCard.apk`):
  compartir acercando teléfonos, grabar y bloquear etiquetas, widget y fondo
  de bloqueo con tu QR. Reemplaza a NFC Tools y a los emuladores. Ver
  [`android/README.md`](android/README.md).
- **Fondo de pantalla de bloqueo con tu QR** desde la tarjeta (Código QR) y
  desde la app de KIMOS (pestaña NFC), para iPhone y Android.
- **Sticker en la carcasa**: guía en las herramientas NFC.

## Novedades 2.1 «NFC»

Como NFC Tools, Wave Connect, Spreadly o Knowee, sin salir de KIMOS:

1. **Página de perfil**: tu tarjeta publicada (foto, WhatsApp, LinkedIn,
   Instagram, guardar contacto, QR de respaldo, Wallet).
2. **Tarjeta NFC física**: en la app, pestaña **NFC**, escanea el QR con tu
   Android (Chrome). Se abren las herramientas: elige qué grabar (perfil,
   contacto sin internet o WhatsApp directo), **graba, verifica, borra o
   bloquea**. Etiquetas recomendadas: NTAG215 o NTAG216.
3. **iPhone**: Safari no graba NFC; copia el enlace y grábalo con la app NFC Tools.
4. **Informe**: los toques con la etiqueta se cuentan aparte (origen «Etiqueta NFC»).

Para GitHub Pages: `https://bvaldes-arch.github.io/-kimos-vCard./?nfc=1`.

## Novedades 2.0 «Equipo»

- **Tarjetas del equipo**: pestaña Equipo → «Crear tarjetas para todos». Cada
  persona del directorio de KIMOS recibe su tarjeta con la marca de la
  principal, su enlace y su QR. Sus prospectos llegan marcados con su nombre.
- **Seguimiento**: en Prospectos, «Redactar seguimiento» prepara el primer
  mensaje (breve, cordial o formal) por WhatsApp o correo.
- **Apple Wallet y Google Wallet**: solo guardan la tarjeta de contacto. Se
  firman con tus credenciales:

```bash
node tools/wallet.mjs --apple-cert pass.pem --apple-key pass.key --wwdr wwdr.pem --pass-type pass.ai.figit.tarjeta --team TU_TEAM_ID
```

```bash
node tools/wallet.mjs --google-sa cuenta-servicio.json --issuer TU_ISSUER_ID
```

- **NFC**: en Chrome para Android, Código QR → «Grabar en tarjeta NFC».

## Novedades 1.3 «Medición»

- **Todo formulario llega a Prospectos**: la página de KIMOS, la vista previa
  de la app y el HTML exportado aunque viva en otro dominio.
- **Medición**: aperturas, toques por canal, contactos guardados, prospectos y
  conversión, sin cookies.
- **Imagen para compartir** (vista previa del enlace en WhatsApp y LinkedIn) y
  **agregar a inicio** del teléfono.
- Para que `docs/` (GitHub Pages) también registre prospectos: copia el
  «Enlace para formularios externos» de la pestaña Publicar en
  `package.json → kvc.gateway` y ejecuta `node tools/build.mjs`.

## Novedades 1.2 «Captura»

- **Déjame tus datos**: quien escanea deja nombre, empresa, correo y teléfono.
  En KIMOS llegan a la pestaña **Prospectos** y se pasan a Clientes con un
  toque. En la versión alojada fuera de KIMOS (GitHub Pages o tu dominio) el
  formulario abre WhatsApp con los datos ya escritos.
- **QR sin internet**: en Código QR → «Contacto sin internet», el contacto va
  dentro del código y se guarda sin señal. En la app: Publicar → «QR sin internet (PNG)».
- **Inglés**: botón ES/EN; un teléfono en inglés la abre en inglés.
- **Plantillas**: FIGIT (fábrica), en blanco y una por cada marca de KIMOS.

## QR 100 % reales

- Solo se generan QR hacia direcciones `https://` públicas. Se rechazan `blob:`,
  `file:`, `data:`, `localhost` y redes locales: funcionan en la pantalla de
  quien los crea y en la cámara de otro teléfono no abren nada.
- `tools/test.mjs` decodifica **cada** QR visible (y el PNG HD con el logo al
  centro) con jsQR y exige la URL exacta; también revisa cada enlace de canal y
  el vCard. `tools/make-pdf.mjs` no genera el PDF si su QR no decodifica bien.

## Desarrollo

```
src/card-core.js   núcleo compartido: interfaz Hub · Tarjeta 3D · Código QR, QR, vCard
src/card.css       estilos de la tarjeta (tokens --kvc-*, re-definibles por marca)
src/app.js         la app de KIMOS (editor, vista previa, publicar, marcas, agente)
src/app.css        estilos de la app (tokens del tema del host, APP-SPEC §9)
src/card.html      página pública del QR servida por KIMOS
src/img/           foto y logo oficial FIGIT.ai
tools/             build, pruebas, PDF y empaquetador (.kapp)
```

```bash
node tools/build.mjs        # app/kimos-vcard + docs/
```

```bash
node tools/test.mjs         # pruebas en Chromium (Playwright)
```

```bash
node tools/make-pdf.mjs     # PDF interactivo
```

```bash
node tools/pack.mjs app/kimos-vcard   # .kapp
```

Sin dependencias de npm en runtime: React lo pone el host; QR
([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT) e
íconos ([Simple Icons](https://simpleicons.org), CC0 · [Lucide](https://lucide.dev), ISC)
van embebidos. Las pruebas usan [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0)
y el Playwright/Chromium del entorno.
