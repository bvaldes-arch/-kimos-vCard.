package dev.kimos.vcard;

import android.nfc.cardemulation.HostApduService;
import android.os.Bundle;

/**
 * El teléfono se hace pasar por una etiqueta NFC con tu tarjeta. Solo responde
 * mientras la pantalla «Compartir» está abierta (MainActivity activa el modo y
 * apaga la lectura NFC propia para que los dos teléfonos no choquen).
 */
public class NdefHceService extends HostApduService {
    static volatile boolean sharing = false;
    static volatile byte[] message = null;
    static volatile Runnable onRead = null;
    private Type4Tag tag;
    private byte[] tagFor;

    @Override
    public byte[] processCommandApdu(byte[] apdu, Bundle extras) {
        byte[] msg = message;
        if (!sharing || msg == null) return Type4Tag.NOT_FOUND;
        if (tag == null || tagFor != msg) { tag = new Type4Tag(msg); tagFor = msg; }
        byte[] r = tag.process(apdu);
        // Lectura del archivo NDEF completada: aviso a la pantalla.
        if ((apdu[1] & 0xFF) == 0xB0 && r.length > 2 && onRead != null) {
            Runnable cb = onRead;
            if (cb != null) cb.run();
        }
        return r;
    }

    @Override
    public void onDeactivated(int reason) {
        if (tag != null) tag.reset();
    }
}
