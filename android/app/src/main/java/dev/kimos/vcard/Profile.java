package dev.kimos.vcard;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import java.nio.charset.StandardCharsets;

/** Tu tarjeta: el enlace de tu página de perfil y los datos para el contacto sin internet. */
public final class Profile {
    public static final String DEFAULT_URL = "https://bvaldes-arch.github.io/-kimos-vCard./";
    public String url, name, title, company, phone, email, website;
    /** Qué se comparte por NFC: "card" (página de perfil), "vcard" (contacto) o "whatsapp". */
    public String mode;
    /** Identidad en KIMOS: instancia y clave de la persona («» = tarjeta principal). */
    public String instance, key;
    public long syncedAt;

    public static Profile load(Context c) {
        SharedPreferences p = c.getSharedPreferences("perfil", Context.MODE_PRIVATE);
        Profile r = new Profile();
        r.url = p.getString("url", DEFAULT_URL);
        r.name = p.getString("name", "Bryan Valdes Ch.");
        r.title = p.getString("title", "CEO · Fundador");
        r.company = p.getString("company", "FIGIT.ai");
        r.phone = p.getString("phone", "+56 9 8716 1097");
        r.email = p.getString("email", "bvaldes@figit.ai");
        r.website = p.getString("website", "https://figit.ai");
        r.mode = p.getString("mode", "card");
        r.instance = p.getString("instance", "");
        r.key = p.getString("key", "");
        r.syncedAt = p.getLong("syncedAt", 0);
        return r;
    }

    public void save(Context c) {
        c.getSharedPreferences("perfil", Context.MODE_PRIVATE).edit()
            .putString("url", url).putString("name", name).putString("title", title)
            .putString("company", company).putString("phone", phone).putString("email", email)
            .putString("website", website).putString("mode", mode)
            .putString("instance", instance).putString("key", key).putLong("syncedAt", syncedAt).apply();
    }

    public boolean linked() { return instance != null && !instance.isEmpty(); }

    public void apply(KimosLink.Result r, String cardUrl) {
        url = KimosLink.cleanCardUrl(cardUrl);
        name = r.name; title = r.title; company = r.company; phone = r.phone; email = r.email; website = r.website;
        instance = r.instance; key = r.key; syncedAt = System.currentTimeMillis();
    }

    /**
     * Enlaces con la marca de origen (?src=): el Informe de KIMOS cuenta aparte
     * lo que se abre desde una etiqueta (nfc), acercando este teléfono (app-nfc),
     * desde el QR de la app o el widget (app-qr) y desde el fondo de bloqueo (lock).
     */
    public String tagUrl() { return withSrc(url, "nfc"); }
    public String nfcUrl() { return withSrc(url, "app-nfc"); }
    public String qrUrl() { return withSrc(url, "app-qr"); }
    public String lockUrl() { return withSrc(url, "lock"); }
    public String linkUrl() { return withSrc(url, "link"); }

    static String withSrc(String u, String src) {
        if (u == null || !u.startsWith("http")) return u;
        String c = u.replaceAll("([?&])(src|go|app|nfc)=[^&#]*&?", "$1").replaceAll("[?&]$", "").replace("?&", "?");
        return c + (c.contains("?") ? "&" : "?") + "src=" + src;
    }

    public String digits() { return phone == null ? "" : phone.replaceAll("[^0-9]", ""); }

    public String whatsappUrl() {
        String first = name == null ? "" : name.trim().split("\\s+")[0];
        return "https://wa.me/" + digits() + "?text=" + Uri.encode("Hola " + first + ", te contacto desde tu tarjeta digital.");
    }

    static String esc(String v) { return v == null ? "" : v.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;"); }

    /** vCard 3.0 compacta: cabe en una etiqueta NTAG215 y en un QR legible. */
    public String vcard() {
        String[] parts = name == null ? new String[0] : name.trim().split("\\s+", 2);
        String first = parts.length > 0 ? parts[0] : "", last = parts.length > 1 ? parts[1] : "";
        StringBuilder b = new StringBuilder("BEGIN:VCARD\nVERSION:3.0\n");
        b.append("N:").append(esc(last)).append(';').append(esc(first)).append(";;;\n");
        b.append("FN:").append(esc(name)).append('\n');
        if (company != null && !company.isEmpty()) b.append("ORG:").append(esc(company)).append('\n');
        if (title != null && !title.isEmpty()) b.append("TITLE:").append(esc(title)).append('\n');
        if (phone != null && !phone.isEmpty()) b.append("TEL;TYPE=CELL:").append(phone.replaceAll("[^0-9+]", "")).append('\n');
        if (email != null && !email.isEmpty()) b.append("EMAIL:").append(email).append('\n');
        if (website != null && !website.isEmpty()) b.append("URL:").append(website).append('\n');
        if (url != null && !url.isEmpty()) b.append("URL;TYPE=card:").append(url).append('\n');
        return b.append("END:VCARD").toString();
    }

    /** Lo que entrega este teléfono al acercarlo a otro. */
    public NdefMessage message(String which) { return message(which, false); }

    /** forTag = true: lo que se graba en una etiqueta física (origen «nfc»). */
    public NdefMessage message(String which, boolean forTag) {
        if ("vcard".equals(which)) {
            return new NdefMessage(NdefRecord.createMime("text/vcard", vcard().getBytes(StandardCharsets.UTF_8)));
        }
        String u = "whatsapp".equals(which) ? whatsappUrl() : forTag ? tagUrl() : nfcUrl();
        return new NdefMessage(NdefRecord.createUri(u));
    }

    public String label(String which) {
        return "vcard".equals(which) ? "tu contacto (sin internet)" : "whatsapp".equals(which) ? "WhatsApp directo" : "tu página de perfil";
    }
}
