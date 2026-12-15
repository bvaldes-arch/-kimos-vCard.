package dev.kimos.vcard;

import java.util.Arrays;

/**
 * Etiqueta NFC Forum «Type 4» emulada (Tag Operation Specification 2.0).
 *
 * Sin dependencias de Android: recibe comandos APDU y responde como lo haría
 * una tarjeta NTAG con un mensaje NDEF de solo lectura. Así otro teléfono que
 * acerque el suyo lee tu tarjeta igual que leería una etiqueta física.
 */
public final class Type4Tag {
    public static final byte[] NDEF_AID = { (byte) 0xD2, 0x76, 0x00, 0x00, (byte) 0x85, 0x01, 0x01 };
    static final byte[] OK = { (byte) 0x90, 0x00 };
    static final byte[] NOT_FOUND = { (byte) 0x6A, (byte) 0x82 };
    static final byte[] WRONG_PARAMS = { (byte) 0x6B, 0x00 };
    static final byte[] DENIED = { (byte) 0x69, (byte) 0x82 };
    static final byte[] UNKNOWN_INS = { (byte) 0x6D, 0x00 };
    static final int CC_FILE = 0xE103, NDEF_FILE = 0xE104;
    static final int MAX_NDEF = 0x7FFF;

    private final byte[] cc;
    private final byte[] ndefFile;
    private boolean appSelected = false;
    private int selected = 0;

    public Type4Tag(byte[] ndefMessage) {
        int n = ndefMessage.length;
        ndefFile = new byte[n + 2];
        ndefFile[0] = (byte) ((n >> 8) & 0xFF);
        ndefFile[1] = (byte) (n & 0xFF);
        System.arraycopy(ndefMessage, 0, ndefFile, 2, n);
        int max = Math.min(MAX_NDEF, Math.max(n + 2, 0x0400));
        cc = new byte[] {
            0x00, 0x0F,                 // CCLEN
            0x20,                       // versión 2.0
            0x00, (byte) 0xFF,          // MLe: lectura de hasta 255 bytes
            0x00, (byte) 0xFF,          // MLc
            0x04, 0x06,                 // TLV de control del archivo NDEF
            (byte) 0xE1, 0x04,          // id del archivo NDEF
            (byte) ((max >> 8) & 0xFF), (byte) (max & 0xFF),
            0x00,                       // lectura libre
            (byte) 0xFF                 // escritura prohibida
        };
    }

    public byte[] process(byte[] apdu) {
        if (apdu == null || apdu.length < 4) return WRONG_PARAMS;
        int ins = apdu[1] & 0xFF, p1 = apdu[2] & 0xFF, p2 = apdu[3] & 0xFF;
        if (ins == 0xA4) { // SELECT
            int lc = apdu.length > 4 ? apdu[4] & 0xFF : 0;
            if (apdu.length < 5 + lc) return WRONG_PARAMS;
            byte[] data = Arrays.copyOfRange(apdu, 5, 5 + lc);
            if (p1 == 0x04) { // por nombre (AID)
                if (Arrays.equals(data, NDEF_AID)) { appSelected = true; selected = 0; return OK; }
                appSelected = false; return NOT_FOUND;
            }
            if (p1 == 0x00 && lc == 2 && appSelected) { // por id de archivo
                int id = ((data[0] & 0xFF) << 8) | (data[1] & 0xFF);
                if (id == CC_FILE || id == NDEF_FILE) { selected = id; return OK; }
            }
            return NOT_FOUND;
        }
        if (ins == 0xB0) { // READ BINARY
            byte[] file = selected == CC_FILE ? cc : selected == NDEF_FILE ? ndefFile : null;
            if (file == null) return NOT_FOUND;
            int offset = (p1 << 8) | p2;
            int le = apdu.length > 4 ? apdu[apdu.length - 1] & 0xFF : 0;
            if (le == 0) le = 256;
            if (offset > file.length) return WRONG_PARAMS;
            int len = Math.min(le, file.length - offset);
            byte[] out = new byte[len + 2];
            System.arraycopy(file, offset, out, 0, len);
            out[len] = (byte) 0x90; out[len + 1] = 0x00;
            return out;
        }
        if (ins == 0xD6) return DENIED; // UPDATE BINARY: solo lectura
        return UNKNOWN_INS;
    }

    public void reset() { appSelected = false; selected = 0; }
}
