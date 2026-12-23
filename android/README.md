# KIMOS vCard para Android

App nativa (Java, sin AndroidX) que reemplaza a NFC Tools y a los emuladores de
etiquetas para compartir la tarjeta digital de KIMOS vCard.

| Pestaña | Qué hace |
|---|---|
| **Compartir** | El teléfono se presenta como una etiqueta NFC Forum Type 4 con tu tarjeta (HCE). Mientras la pantalla está abierta, **apaga su propia lectura NFC**, para que los dos teléfonos no intenten leer a la vez, que es por lo que fallan los emuladores genéricos. Android 15+: `setDiscoveryTechnology(READER_DISABLE, LISTEN_KEEP)`; Android 7–14: modo lector sin tecnologías. Elige qué se comparte: tu perfil (con `src=app-nfc`), tu contacto (vCard, sin internet) o WhatsApp. El QR (`src=app-qr`) queda en la misma pantalla de respaldo. Cada entrega se cuenta y ofrece «anotar a esta persona». |
| **Contactos** | Registro de cada contacto o *match*: nombre, empresa, teléfono, correo, **cómo se conocieron** (NFC, QR, etiqueta, evento, referido, otro), dónde y nota. Seguimiento por etapas (Nuevo, Contactado, Reunión, Cliente, Descartado) con próxima fecha y pendientes marcados; WhatsApp, llamada o correo en un toque (marca «Contactado»). **Informe** de 7, 30 días o todo: entregas por NFC, matches, contactados, reuniones, clientes, tiempo de respuesta, por dónde se conocieron; se comparte como texto y se exporta a CSV. Vinculada con KIMOS, envía cada contacto a Prospectos (canal `lead`, `source: app`) y los totales al Informe (canal `visita`, `app=1`), en tandas que respetan el límite del gateway. Acepta contactos compartidos desde la agenda (.vcf). |
| **Etiquetas** | Grabar (con `src=nfc`), verificar, leer, borrar y bloquear tarjetas, llaveros y stickers NFC (NTAG213/215/216), con el tamaño en bytes y la etiqueta recomendada. |
| **Pantalla** | Fondo de pantalla de bloqueo con tu QR (`src=lock`, en un toque) y widget de inicio con tu QR (`src=app-qr`). |
| **Perfil** | **Vincular con KIMOS**: la app queda identificada como la persona de esa tarjeta (principal o del equipo) y sus datos se actualizan solos. También se configura desde la tarjeta: `kimosvcard://config?card=…` (KIMOS) o `?url=…&name=…` (tarjeta autónoma). |

Además: botón «Compartir tarjeta» en Ajustes rápidos.

**Límite honesto del modo teléfono a teléfono:** depende del lector del otro
teléfono. Android y iPhone XS o posterior leen etiquetas Type 4, pero algunos
modelos no leen a otro teléfono. Por eso la pantalla muestra siempre el QR. La
forma infalible de «tocar y compartir» sigue siendo la etiqueta física (tarjeta
o sticker), que la app graba.

## Compilar

```bash
export ANDROID_HOME=/ruta/al/android-sdk
```

```bash
cd android && ./gradlew assembleRelease
```

Sin `keystore.properties` firma con la llave de depuración. Para firmar la
distribución, crea `android/keystore.properties` (no va al repositorio):

```
storeFile=/ruta/kimos-vcard-release.jks
storePassword=…
keyAlias=kimosvcard
keyPassword=…
```

Las actualizaciones de la app deben firmarse **siempre con la misma llave**;
guárdala en un lugar seguro.

## Probar la etiqueta emulada

```bash
sh android/tools/test-type4.sh
```

Ejecuta la secuencia APDU de un lector real (SELECT de la aplicación NDEF,
archivo CC, archivo NDEF, lecturas por bloques) contra `Type4Tag`.

```bash
sh android/tools/test-journal.sh
```

Prueba el registro de contactos (`Journal`): una entrega NFC cuenta una vez
aunque el lector haga varias lecturas, informe, pendientes, CSV, lectura de
.vcf y el envío a KIMOS contra un gateway simulado que responde 429 al pasar
el límite (lo que falta sale en la siguiente apertura).

`node tools/build.mjs` copia el APK a `docs/app/KIMOS-vCard.apk` para
descargarlo desde la tarjeta publicada.

## Versiones

| Versión | Cambios |
|---|---|
| **1.2.0** | Pestaña **Contactos**: registro de matches con cómo y dónde se conocieron, seguimiento, informe compartible y CSV; sincroniza con Prospectos e Informe de KIMOS. Cada enlace lleva su origen (`app-nfc`, `app-qr`, `nfc`, `lock`, `link`). Importa contactos .vcf compartidos. Prueba en `tools/test-journal.sh`. |
| **1.1.0** | Identidad por usuario: se vincula con la tarjeta de una persona en KIMOS (`kimosvcard://config?card=…` o pegando el enlace en Perfil), descarga su ficha publicada y se actualiza sola (cada hora como máximo). Permiso `INTERNET` solo para eso. Prueba en `tools/test-kimoslink.sh`. |
| **1.0.1** | Corrige Android 15: la cabecera quedaba bajo la hora y la barra de estado, y las pestañas de abajo detrás de los botones del sistema. La app reserva esos espacios (y el del teclado) en todas las versiones. |
| **1.0.0** | Compartir acercando teléfonos, grabar/verificar/leer/borrar/bloquear etiquetas, widget y fondo de bloqueo con el QR, Ajustes rápidos. |
