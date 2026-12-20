import com.sun.net.httpserver.HttpServer;
import dev.kimos.vcard.KimosLink;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

/** Prueba la identidad por usuario contra un KIMOS simulado (gateway público). */
public class KimosLinkTest {
    static int fails = 0;
    static void ok(boolean c, String m) { System.out.println((c ? "  OK  " : "  FALLA ") + m); if (!c) fails++; }

    public static void main(String[] a) throws Exception {
        String def = "{\"instanceId\":\"inst-1\",\"data\":{\"profile\":{\"name\":\"Bryan Valdes Ch.\",\"title\":\"CEO · Fundador\",\"company\":\"FIGIT.ai\","
            + "\"phone\":\"+56 9 8716 1097\",\"email\":\"bvaldes@figit.ai\",\"website\":\"https://figit.ai\"},"
            + "\"team\":[{\"key\":\"u-ana\",\"profile\":{\"name\":\"Ana Rojas\",\"title\":\"Gerenta Comercial\",\"whatsapp\":\"56911112222\",\"email\":\"ana@figit.ai\"}}]}}";
        HttpServer srv = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        srv.createContext("/kimos/api/public/app/", ex -> {
            String p = ex.getRequestURI().getPath();
            byte[] body; int code;
            if (p.equals("/kimos/api/public/app/inst-1/definition")) { body = def.getBytes(StandardCharsets.UTF_8); code = 200; }
            else { body = "{\"detail\":\"no\"}".getBytes(StandardCharsets.UTF_8); code = 403; }
            ex.sendResponseHeaders(code, body.length); ex.getResponseBody().write(body); ex.close();
        });
        srv.start();
        String base = "http://127.0.0.1:" + srv.getAddress().getPort() + "/kimos/api/apps/kimos-vcard/asset/card.html";

        ok(KimosLink.isKimosCard("https://kimos.figit.ai/api/apps/kimos-vcard/asset/card.html?i=inst-1&m=u-ana"), "reconoce una tarjeta de KIMOS");
        ok(!KimosLink.isKimosCard("https://bvaldes-arch.github.io/-kimos-vCard./"), "no confunde la tarjeta de GitHub Pages");
        ok(!KimosLink.isKimosCard("http://kimos.figit.ai/api/apps/kimos-vcard/asset/card.html?i=x"), "exige https");
        ok(KimosLink.cleanCardUrl("https://k.cl/api/apps/kimos-vcard/asset/card.html?i=inst-1&m=u-ana&app=1&src=nfc").equals("https://k.cl/api/apps/kimos-vcard/asset/card.html?i=inst-1&m=u-ana"),
            "limpia app/src del enlace y conserva i y m");

        KimosLink.Result r = KimosLink.fetch(base + "?i=inst-1");
        ok(r.name.equals("Bryan Valdes Ch.") && r.key.isEmpty() && r.company.equals("FIGIT.ai") && r.instance.equals("inst-1"), "tarjeta principal → " + r.name + " · " + r.company);
        KimosLink.Result m = KimosLink.fetch(base + "?i=inst-1&m=u-ana&app=1");
        ok(m.name.equals("Ana Rojas") && m.key.equals("u-ana") && m.title.equals("Gerenta Comercial") && m.phone.equals("+56911112222")
            && m.email.equals("ana@figit.ai") && m.company.equals("FIGIT.ai") && m.website.equals("https://figit.ai"),
            "persona del equipo → " + m.name + " (" + m.title + ", " + m.phone + ") con la empresa de la principal");
        try { KimosLink.fetch(base + "?i=inst-1&m=no-existe"); ok(false, "persona inexistente"); }
        catch (Exception e) { ok(e.getMessage().contains("ya no está publicada"), "persona que ya no está → " + e.getMessage()); }
        try { KimosLink.fetch(base + "?i=otra"); ok(false, "tarjeta no publicada"); }
        catch (Exception e) { ok(e.getMessage().contains("no está publicada"), "tarjeta no publicada → " + e.getMessage()); }
        srv.stop(0);
        System.out.println(fails == 0 ? "identidad por usuario: correcta" : fails + " fallos");
        System.exit(fails);
    }
}
