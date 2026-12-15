#!/bin/sh
# Prueba la etiqueta NFC emulada (Type4Tag) con la secuencia APDU de un lector real.
set -e
cd "$(dirname "$0")/.."
OUT=$(mktemp -d)
javac -d "$OUT" app/src/main/java/dev/kimos/vcard/Type4Tag.java tools/Type4TagTest.java
java -cp "$OUT" Type4TagTest
