package dev.kimos.vcard;

import java.util.HashMap;
import java.util.Map;

/** Lee lo esencial de una vCard (.vcf) compartida a la app: nombre, empresa, teléfono, correo y nota. */
public final class VcardText {
    public static Map<String, String> parse(String vcf) {
        Map<String, String> out = new HashMap<>();
        if (vcf == null) return out;
        // Líneas plegadas (RFC 6350): una línea que empieza con espacio continúa la anterior.
        String text = vcf.replace("\r\n", "\n").replaceAll("\n[ \t]", "");
        String n = "";
        for (String line : text.split("\n")) {
            int colon = line.indexOf(':');
            if (colon <= 0) continue;
            String head = line.substring(0, colon).toUpperCase(java.util.Locale.ROOT);
            String prop = head.split(";")[0];
            int dot = prop.indexOf('.');
            if (dot >= 0) prop = prop.substring(dot + 1);   // item1.TEL → TEL
            String val = unescape(line.substring(colon + 1).trim());
            if (val.isEmpty()) continue;
            switch (prop) {
                case "FN": out.putIfAbsent("name", val); break;
                case "N": n = val; break;
                case "ORG": out.putIfAbsent("company", val.split(";")[0].trim()); break;
                case "TEL": out.putIfAbsent("phone", val.replaceAll("^tel:", "")); break;
                case "EMAIL": out.putIfAbsent("email", val); break;
                case "TITLE": out.putIfAbsent("title", val); break;
                case "NOTE": out.putIfAbsent("note", val); break;
                default: break;
            }
        }
        if (!out.containsKey("name") && !n.isEmpty()) {
            String[] p = n.split(";", -1);
            String full = ((p.length > 1 ? p[1] : "") + " " + p[0]).trim();
            if (!full.isEmpty()) out.put("name", full);
        }
        if (out.containsKey("title") && !out.containsKey("note")) out.put("note", out.get("title"));
        return out;
    }

    static String unescape(String v) {
        return v.replace("\\n", " ").replace("\\N", " ").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\");
    }
}
