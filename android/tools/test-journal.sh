#!/bin/sh
# Prueba el registro de contactos (Journal), la vCard compartida y el envío a KIMOS en la JVM.
# Necesita org.json: curl -sO https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar
set -e
cd "$(dirname "$0")/.."
JAR=${JSON_JAR:-json-20240303.jar}
OUT=$(mktemp -d)
javac -cp "$JAR" -d "$OUT" app/src/main/java/dev/kimos/vcard/Journal.java app/src/main/java/dev/kimos/vcard/VcardText.java app/src/main/java/dev/kimos/vcard/KimosLink.java tools/JournalTest.java
java -cp "$OUT:$JAR" JournalTest
