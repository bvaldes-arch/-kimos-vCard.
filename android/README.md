# KIMOS vCard para Android

App nativa (Java, sin AndroidX) que reemplaza a NFC Tools y a los emuladores de
etiquetas para compartir la tarjeta digital de KIMOS vCard.

| Pestaña | Qué hace |
|---|---|
| **Compartir** | El teléfono se presenta como una etiqueta NFC Forum Type 4 con tu tarjeta (HCE). Mientras la pantalla está abierta, **apaga su propia lectura NFC**, para que los dos teléfonos no intenten leer a la vez, que es por lo que fallan los emuladores genéricos. Android 15+: `setDiscoveryTechnology(READER_DISABLE, LISTEN_KEEP)`; Android 7–14: modo lector sin tecnologías. Elige qué se comparte: tu perfil (con `src=nfc`), tu contacto (vCard, sin internet) o WhatsApp. El QR queda en la misma pantalla de respaldo. |
| **Etiquetas** | Grabar, verificar, leer, borrar y bloquear tarjetas, llaveros y stickers NFC (NTAG213/215/216), con el tamaño en bytes y la etiqueta recomendada. |
| **Pantalla** | Fondo de pantalla de bloqueo con tu QR (en un toque) y widget de inicio con tu QR. |
| **Perfil** | Enlace de tu tarjeta y datos para el contacto sin internet. También se configura desde la tarjeta web: `kimosvcard://config?url=…&name=…`. |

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

`node tools/build.mjs` copia el APK a `docs/app/KIMOS-vCard.apk` para
descargarlo desde la tarjeta publicada.
