package dev.kimos.vcard;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Identidad de cada usuario: la app se vincula con la tarjeta de UNA persona
 * publicada en KIMOS (…/api/apps/kimos-vcard/asset/card.html?i={instancia}[&m={persona}])
 * y toma sus datos de la ficha pública (/api/public/app/{instancia}/definition),
 * la misma que lee la página que abre el QR. Sin clases de Android: se prueba
 * en la JVM (tools/KimosLinkTest.java). Así cada persona del equipo tiene
 * en su teléfono SU tarjeta, y sus toques NFC y prospectos le llegan a ella.
 */
public final class KimosLink {
    /** Datos personales que vienen de la persona del equipo; el resto es de la empresa. */
    static final String[] PERSONAL = { "name", "title", "phone", "whatsapp", "email" };

    public static final class Result {
        public String name, title, company, phone, email, website, key, instance;
    }

    /** Parámetros de la consulta, en orden y decodificados. */
    static List<String[]> query(String url) {
        List<String[]> out = new ArrayList<>();
        try {
            String q = new URI(url).getRawQuery();
            if (q == null) return out;
            for (String part : q.split("&")) {
                if (part.isEmpty()) continue;
                int i = part.indexOf('=');
                String k = URLDecoder.decode(i < 0 ? part : part.substring(0, i), "UTF-8");
                String v = i < 0 ? "" : URLDecoder.decode(part.substring(i + 1), "UTF-8");
                out.add(new String[] { k, v });
            }
        } catch (Exception ignored) { }
        return out;
    }

    static String param(String url, String key) {
        for (String[] kv : query(url)) if (kv[0].equals(key)) return kv[1];
        return null;
    }

    /** ¿Es la dirección de una tarjeta publicada en KIMOS? */
    public static boolean isKimosCard(String cardUrl) {
        if (cardUrl == null) return false;
        try {
            URI u = new URI(cardUrl);
            return "https".equals(u.getScheme()) && u.getPath() != null
                && u.getPath().endsWith("/api/apps/kimos-vcard/asset/card.html") && param(cardUrl, "i") != null;
        } catch (Exception e) { return false; }
    }

    /** Dirección de la tarjeta sin parámetros de uso (app, nfc, src, lang). */
    public static String cleanCardUrl(String cardUrl) {
        try {
            URI u = new URI(cardUrl);
            StringBuilder q = new StringBuilder();
            for (String[] kv : query(cardUrl)) {
                if (kv[0].equals("app") || kv[0].equals("nfc") || kv[0].equals("src") || kv[0].equals("lang")) continue;
                q.append(q.length() == 0 ? "?" : "&").append(URLEncoder.encode(kv[0], "UTF-8")).append('=').append(URLEncoder.encode(kv[1], "UTF-8"));
            }
            return u.getScheme() + "://" + u.getRawAuthority() + u.getRawPath() + q;
        } catch (Exception e) { return cardUrl; }
    }

    static String definitionUrl(String cardUrl) throws Exception {
        URI u = new URI(cardUrl);
        String path = u.getRawPath();
        String apiBase = path.substring(0, path.indexOf("/api/apps/"));
        return u.getScheme() + "://" + u.getRawAuthority() + apiBase + "/api/public/app/" + URLEncoder.encode(param(cardUrl, "i"), "UTF-8") + "/definition";
    }

    /** Gateway público de la instancia: …/api/public/app/{instancia}/submit/{canal}. */
    public static String submitUrl(String cardUrl, String channel) throws Exception {
        String def = definitionUrl(cardUrl);
        return def.substring(0, def.length() - "definition".length()) + "submit/" + channel;
    }

    /**
     * Envía un registro al gateway (lo mismo que hace el formulario de la tarjeta).
     * Devuelve el código HTTP: 2xx = recibido, 429 = demasiados seguidos (reintentar luego).
     */
    public static int post(String url, JSONObject body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(15000);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "text/plain;charset=UTF-8");
        c.setRequestProperty("Accept", "application/json");
        byte[] b = body.toString().getBytes(StandardCharsets.UTF_8);
        c.setFixedLengthStreamingMode(b.length);
        c.getOutputStream().write(b);
        c.getOutputStream().close();
        int code = c.getResponseCode();
        try { (code < 400 ? c.getInputStream() : c.getErrorStream()).close(); } catch (Exception ignored) { }
        return code;
    }

    /** Descarga la ficha publicada. Se llama fuera del hilo de la interfaz. */
    public static Result fetch(String cardUrl) throws Exception {
        String key = param(cardUrl, "m");
        HttpURLConnection c = (HttpURLConnection) new URL(definitionUrl(cardUrl)).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(15000);
        c.setRequestProperty("Accept", "application/json");
        int code = c.getResponseCode();
        if (code == 403) throw new Exception("La tarjeta no está publicada en KIMOS. Publícala y vuelve a vincular.");
        if (code != 200) throw new Exception("KIMOS respondió " + code + ".");
        InputStream in = c.getInputStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        in.close();
        JSONObject data = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8)).optJSONObject("data");
        if (data == null || data.optJSONObject("profile") == null) throw new Exception("La tarjeta no está publicada en KIMOS.");
        JSONObject main = data.getJSONObject("profile");
        JSONObject person = main;
        if (key != null && !key.isEmpty()) {
            JSONArray team = data.optJSONArray("team");
            person = null;
            for (int i = 0; team != null && i < team.length(); i++) {
                JSONObject t = team.optJSONObject(i);
                if (t != null && key.equals(t.optString("key"))) { person = t.optJSONObject("profile"); break; }
            }
            if (person == null) throw new Exception("Esta tarjeta del equipo ya no está publicada.");
        }
        Result r = new Result();
        r.key = key == null ? "" : key;
        r.instance = param(cardUrl, "i");
        r.name = person.optString("name", "");
        r.title = person.optString("title", "");
        r.phone = person.optString("phone", "");
        if (r.phone.isEmpty() && !person.optString("whatsapp", "").isEmpty()) r.phone = "+" + person.optString("whatsapp");
        r.email = person.optString("email", "");
        r.company = main.optString("company", "");
        r.website = main.optString("website", "");
        if (r.name.isEmpty()) throw new Exception("La ficha publicada no tiene nombre.");
        return r;
    }
}
