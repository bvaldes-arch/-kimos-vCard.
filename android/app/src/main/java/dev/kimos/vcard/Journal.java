package dev.kimos.vcard;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Registro de la app: los contactos que haces en persona (con quién, por dónde
 * y dónde se conocieron), su seguimiento y lo que pasa al compartir (tarjetas
 * entregadas por NFC, enlaces compartidos, etiquetas grabadas). Se guarda en
 * el teléfono como JSON y, si la app está vinculada con KIMOS, se sincroniza:
 * cada contacto llega a Prospectos y los totales al Informe de la persona.
 * Sin clases de Android: se prueba en la JVM (tools/JournalTest.java).
 */
public final class Journal {
    /** Cómo se conocieron (clave → etiqueta). La clave viaja como «met» a KIMOS. */
    public static final String[][] MET = {
        { "app-nfc", "NFC" }, { "qr", "QR" }, { "nfc", "Etiqueta NFC" }, { "evento", "Evento o reunión" }, { "referido", "Referido" }, { "otro", "Otro" },
    };
    public static final String[][] STAGES = {
        { "new", "Nuevo" }, { "contacted", "Contactado" }, { "meeting", "Reunión" }, { "converted", "Cliente" }, { "lost", "Descartado" },
    };
    static final long DAY = 86_400_000L;
    /** Una lectura NFC del otro teléfono dispara varias peticiones: cuenta una cada 4 s. */
    static final long NFC_GAP = 4_000L;
    /** El gateway de KIMOS acepta 8 envíos cada 5 minutos: se mandan pocos por vez. */
    public static final int SYNC_BATCH = 6;

    final JSONObject root;

    public Journal(String json) {
        JSONObject r;
        try { r = new JSONObject(json == null || json.isEmpty() ? "{}" : json); } catch (Exception e) { r = new JSONObject(); }
        root = r;
        try {
            if (!root.has("contacts")) root.put("contacts", new JSONArray());
            if (!root.has("events")) root.put("events", new JSONArray());
        } catch (Exception ignored) { }
    }

    public String toJson() { return root.toString(); }

    JSONArray contactsArr() { return root.optJSONArray("contacts"); }
    JSONArray eventsArr() { return root.optJSONArray("events"); }

    public static String iso(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.ROOT);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(ms));
    }

    public static String label(String[][] table, String key) {
        for (String[] r : table) if (r[0].equals(key)) return r[1];
        return key == null ? "" : key;
    }

    // ── Eventos ────────────────────────────────────────────────────────

    /** type: nfc (tarjeta entregada teléfono a teléfono) | share (enlace) | tag (etiqueta grabada). */
    public boolean event(String type, long now) {
        JSONArray ev = eventsArr();
        if ("nfc".equals(type)) {
            for (int i = ev.length() - 1; i >= 0; i--) {
                JSONObject e = ev.optJSONObject(i);
                if (e != null && "nfc".equals(e.optString("t"))) {
                    if (now - e.optLong("at") < NFC_GAP) return false;
                    break;
                }
            }
        }
        try {
            ev.put(new JSONObject().put("t", type).put("at", now));
            // Se guardan los últimos 2000: suficiente para años de uso normal.
            while (ev.length() > 2000) ev.remove(0);
        } catch (Exception ignored) { }
        return true;
    }

    // ── Contactos ──────────────────────────────────────────────────────

    public JSONObject add(String name, String company, String phone, String email, String note, String met, String place, long now) {
        JSONObject c = new JSONObject();
        try {
            c.put("id", "c" + now + Integer.toHexString((name + phone + email).hashCode() & 0xfff));
            c.put("name", clip(name, 120)).put("company", clip(company, 120)).put("phone", clip(phone, 40)).put("email", clip(email, 120));
            c.put("note", clip(note, 600)).put("met", met == null || met.isEmpty() ? "otro" : met).put("place", clip(place, 120));
            c.put("at", now).put("stage", "new").put("next", 0L).put("synced", false);
            c.put("history", new JSONArray().put(new JSONObject().put("at", now).put("stage", "new").put("note", "Anotado en la app")));
            contactsArr().put(c);
        } catch (Exception ignored) { }
        return c;
    }

    static String clip(String s, int n) {
        s = s == null ? "" : s.trim();
        return s.length() > n ? s.substring(0, n) : s;
    }

    public List<JSONObject> contacts() {
        List<JSONObject> out = new ArrayList<>();
        JSONArray a = contactsArr();
        for (int i = a.length() - 1; i >= 0; i--) { JSONObject c = a.optJSONObject(i); if (c != null) out.add(c); }
        return out;
    }

    public JSONObject find(String id) {
        JSONArray a = contactsArr();
        for (int i = 0; i < a.length(); i++) { JSONObject c = a.optJSONObject(i); if (c != null && id.equals(c.optString("id"))) return c; }
        return null;
    }

    public boolean remove(String id) {
        JSONArray a = contactsArr();
        for (int i = 0; i < a.length(); i++) { JSONObject c = a.optJSONObject(i); if (c != null && id.equals(c.optString("id"))) { a.remove(i); return true; } }
        return false;
    }

    public void stage(JSONObject c, String stage, String note, long now) {
        try {
            c.put("stage", stage);
            if (("contacted".equals(stage) || "meeting".equals(stage)) && c.optLong("contactedAt") == 0) c.put("contactedAt", now);
            if ("converted".equals(stage) || "lost".equals(stage)) c.put("next", 0L);
            c.getJSONArray("history").put(new JSONObject().put("at", now).put("stage", stage).put("note", note == null ? "" : note));
        } catch (Exception ignored) { }
    }

    public void followUpIn(JSONObject c, int days, long now) {
        try { c.put("next", now + days * DAY); } catch (Exception ignored) { }
    }

    static boolean open(JSONObject c) {
        String s = c.optString("stage", "new");
        return "new".equals(s) || "contacted".equals(s) || "meeting".equals(s);
    }

    /** «vencido», «sin respuesta» (nuevo sin contactar en 48 h) o «». */
    public static String due(JSONObject c, long now) {
        if (!open(c)) return "";
        long next = c.optLong("next");
        if (next > 0) return next <= now ? "vencido" : "";
        return "new".equals(c.optString("stage", "new")) && now - c.optLong("at") > 2 * DAY ? "sin respuesta" : "";
    }

    // ── Informe ────────────────────────────────────────────────────────

    public static final class Report {
        public int contacts, contacted, meetings, clients, lost, nfc, shares, tags, due;
        public Double responseH;
        public final Map<String, Integer> byMet = new LinkedHashMap<>();
        public final Map<String, Integer> byStage = new LinkedHashMap<>();
    }

    /** days = 0 → todo. */
    public Report report(long now, int days) {
        Report r = new Report();
        long from = days > 0 ? now - days * DAY : Long.MIN_VALUE;
        for (String[] m : MET) r.byMet.put(m[0], 0);
        for (String[] s : STAGES) r.byStage.put(s[0], 0);
        List<Double> waits = new ArrayList<>();
        for (JSONObject c : contacts()) {
            if (!due(c, now).isEmpty()) r.due++;
            if (c.optLong("at") < from) continue;
            r.contacts++;
            String met = c.optString("met", "otro"), st = c.optString("stage", "new");
            r.byMet.put(met, r.byMet.getOrDefault(met, 0) + 1);
            r.byStage.put(st, r.byStage.getOrDefault(st, 0) + 1);
            long ca = c.optLong("contactedAt");
            if (ca > 0) { r.contacted++; waits.add((ca - c.optLong("at")) / 3_600_000.0); }
            if ("meeting".equals(st) || hadStage(c, "meeting")) r.meetings++;
            if ("converted".equals(st)) r.clients++;
            if ("lost".equals(st)) r.lost++;
        }
        JSONArray ev = eventsArr();
        for (int i = 0; i < ev.length(); i++) {
            JSONObject e = ev.optJSONObject(i);
            if (e == null || e.optLong("at") < from) continue;
            switch (e.optString("t")) {
                case "nfc": r.nfc++; break;
                case "share": r.shares++; break;
                case "tag": r.tags++; break;
            }
        }
        if (!waits.isEmpty()) {
            waits.sort(Double::compare);
            r.responseH = Math.round(waits.get((waits.size() - 1) / 2) * 10) / 10.0;
        }
        return r;
    }

    static boolean hadStage(JSONObject c, String stage) {
        JSONArray h = c.optJSONArray("history");
        for (int i = 0; h != null && i < h.length(); i++) { JSONObject e = h.optJSONObject(i); if (e != null && stage.equals(e.optString("stage"))) return true; }
        return false;
    }

    /** Texto para compartir por WhatsApp o correo. */
    public String reportText(String who, long now, int days) {
        Report r = report(now, days);
        StringBuilder b = new StringBuilder();
        b.append("Informe de contactos · ").append(who).append('\n');
        b.append(days > 0 ? "Últimos " + days + " días" : "Todo el historial").append(" · ").append(iso(now).substring(0, 10)).append("\n\n");
        b.append("• Tarjetas entregadas por NFC: ").append(r.nfc).append('\n');
        b.append("• Enlaces compartidos: ").append(r.shares).append('\n');
        b.append("• Matches (contactos anotados): ").append(r.contacts).append('\n');
        b.append("• Contactados: ").append(r.contacted).append(" · Reuniones: ").append(r.meetings).append(" · Clientes: ").append(r.clients).append('\n');
        if (r.responseH != null) b.append("• Tiempo de respuesta (mediana): ").append(r.responseH).append(" h\n");
        b.append("• Seguimientos pendientes: ").append(r.due).append("\n\nPor dónde nos conocimos:\n");
        for (String[] m : MET) { int n = r.byMet.get(m[0]); if (n > 0) b.append("  ").append(m[1]).append(": ").append(n).append('\n'); }
        b.append("\nEtapas:\n");
        for (String[] s : STAGES) b.append("  ").append(s[1]).append(": ").append(r.byStage.get(s[0])).append('\n');
        return b.toString();
    }

    static String csv(String v) {
        String t = v == null ? "" : v;
        return t.matches("(?s).*[\",\n;].*") ? "\"" + t.replace("\"", "\"\"") + "\"" : t;
    }

    public String csv() {
        StringBuilder b = new StringBuilder("\ufeffFecha,Nombre,Empresa,Teléfono,Correo,Cómo se conocieron,Dónde,Etapa,Próximo seguimiento,Nota\r\n");
        for (JSONObject c : contacts()) {
            long next = c.optLong("next");
            b.append(csv(iso(c.optLong("at")))).append(',').append(csv(c.optString("name"))).append(',').append(csv(c.optString("company"))).append(',')
                .append(csv(c.optString("phone"))).append(',').append(csv(c.optString("email"))).append(',').append(csv(label(MET, c.optString("met")))).append(',')
                .append(csv(c.optString("place"))).append(',').append(csv(label(STAGES, c.optString("stage", "new")))).append(',')
                .append(csv(next > 0 ? iso(next) : "")).append(',').append(csv(c.optString("note"))).append("\r\n");
        }
        return b.toString();
    }

    // ── Sincronización con KIMOS ───────────────────────────────────────

    /** Contactos aún no enviados, del más antiguo al más nuevo. */
    public List<JSONObject> unsynced(int max) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray a = contactsArr();
        for (int i = 0; i < a.length() && out.size() < max; i++) {
            JSONObject c = a.optJSONObject(i);
            if (c != null && !c.optBoolean("synced")) out.add(c);
        }
        return out;
    }

    /** Lo que recibe Prospectos (canal «lead»): mismos campos que el formulario de la tarjeta. */
    public static JSONObject leadPayload(JSONObject c, String key, String ownerName) throws Exception {
        String met = c.optString("met", "otro");
        return new JSONObject()
            .put("name", c.optString("name")).put("company", c.optString("company"))
            .put("email", c.optString("email")).put("phone", c.optString("phone"))
            .put("message", c.optString("note")).put("lang", "es")
            .put("source", "app").put("via", "app").put("met", met).put("place", c.optString("place"))
            .put("metAt", iso(c.optLong("at")))
            .put("for", key == null ? "" : key).put("forName", key == null || key.isEmpty() ? "" : ownerName)
            .put("_hp", "");
    }

    public void markSynced(JSONObject c) { try { c.put("synced", true); } catch (Exception ignored) { } }

    /** Totales desde el último envío al Informe (canal «visita», con app=1). null = nada nuevo. */
    public JSONObject eventsPayload(String key, long now) throws Exception {
        long since = root.optLong("eventsSyncedAt");
        int nfc = 0, shares = 0, tags = 0;
        JSONArray ev = eventsArr();
        for (int i = 0; i < ev.length(); i++) {
            JSONObject e = ev.optJSONObject(i);
            if (e == null || e.optLong("at") <= since || e.optLong("at") > now) continue;
            switch (e.optString("t")) { case "nfc": nfc++; break; case "share": shares++; break; case "tag": tags++; break; }
        }
        if (nfc + shares + tags == 0) return null;
        return new JSONObject().put("app", "1").put("visit", "0").put("m", key == null ? "" : key)
            .put("nfc", String.valueOf(nfc)).put("shares", String.valueOf(shares)).put("tags", String.valueOf(tags))
            .put("from", iso(Math.max(since, 0))).put("to", iso(now)).put("_hp", "");
    }

    public void eventsSynced(long upTo) { try { root.put("eventsSyncedAt", upTo); } catch (Exception ignored) { } }

    public int pendingSync() { return unsynced(Integer.MAX_VALUE).size(); }
}
