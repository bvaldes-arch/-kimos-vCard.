import com.sun.net.httpserver.HttpServer;
import dev.kimos.vcard.Journal;
import dev.kimos.vcard.KimosLink;
import dev.kimos.vcard.VcardText;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

/** Registro de contactos, informe y envío a KIMOS (gateway simulado con límite de envíos). */
public class JournalTest {
    static int fails = 0;
    static void ok(boolean c, String m) { System.out.println((c ? "  OK  " : "  FALLA ") + m); if (!c) fails++; }

    public static void main(String[] a) throws Exception {
        long t0 = 1_766_000_000_000L, H = 3_600_000L, D = 24 * H;
        Journal j = new Journal("");
        ok(j.event("nfc", t0), "cuenta la primera entrega por NFC");
        ok(!j.event("nfc", t0 + 1500), "una misma lectura (varias peticiones) cuenta una vez");
        ok(j.event("nfc", t0 + 10_000), "otra persona, 10 s después, cuenta aparte");
        j.event("share", t0 + 20_000); j.event("tag", t0 + 30_000);

        JSONObject ana = j.add("Ana Rojas", "Andes SpA", "+56 9 1111 2222", "ana@andes.cl", "Quiere demo", "app-nfc", "Expo Santiago", t0);
        JSONObject luis = j.add("Luis Pérez", "", "", "luis@x.cl", "", "qr", "Expo Santiago", t0 + H);
        JSONObject old = j.add("Marta", "Sur", "+56 9 3333", "", "", "evento", "", t0 - 40 * D);
        j.stage(ana, "contacted", "", t0 + 2 * H);
        j.stage(ana, "meeting", "martes 10:00", t0 + 5 * H);
        j.followUpIn(luis, 1, t0 + H);
        j.stage(old, "converted", "", t0 - 30 * D);

        Journal.Report r30 = j.report(t0 + 3 * D, 30);
        ok(r30.contacts == 2 && r30.nfc == 2 && r30.shares == 1 && r30.tags == 1, "informe 30 días: 2 matches, 2 entregas NFC, 1 enlace, 1 etiqueta");
        ok(r30.contacted == 1 && r30.meetings == 1 && r30.clients == 0, "embudo: 1 contactado, 1 reunión, 0 clientes");
        ok(r30.byMet.get("app-nfc") == 1 && r30.byMet.get("qr") == 1, "por dónde: NFC 1, QR 1");
        ok(r30.responseH != null && r30.responseH == 2.0, "respuesta mediana 2 h → " + r30.responseH);
        ok(r30.due == 1 && Journal.due(luis, t0 + 3 * D).equals("vencido"), "seguimiento de Luis vencido");
        Journal.Report all = j.report(t0 + 3 * D, 0);
        ok(all.contacts == 3 && all.clients == 1, "todo el historial: 3 matches, 1 cliente");
        JSONObject nuevo = j.add("Pía", "", "+56 9 4444", "", "", "referido", "", t0);
        ok(Journal.due(nuevo, t0 + 3 * D).equals("sin respuesta"), "nuevo sin contactar en 48 h → sin respuesta");
        ok(Journal.due(nuevo, t0 + D).isEmpty(), "nuevo de ayer aún no está pendiente");

        String csv = j.csv();
        ok(csv.startsWith("\ufeffFecha,Nombre") && csv.contains("Ana Rojas,Andes SpA") && csv.contains("Reunión") && csv.contains("Expo Santiago"), "CSV con etapas y lugar");
        String txt = j.reportText("Bryan · FIGIT.ai", t0 + 3 * D, 30);
        ok(txt.contains("Matches (contactos anotados): 3") && txt.contains("Tarjetas entregadas por NFC: 2"), "texto del informe para compartir");

        // Persistencia
        Journal back = new Journal(j.toJson());
        ok(back.contacts().size() == 4 && back.find(ana.optString("id")).optString("stage").equals("meeting"), "se guarda y se recupera igual");

        // vCard compartida a la app
        Map<String, String> v = VcardText.parse("BEGIN:VCARD\r\nVERSION:3.0\r\nN:Soto;Carla;;;\r\nORG:Minera Norte;TI\r\nitem1.TEL;TYPE=CELL:+56 9 5555 6666\r\nEMAIL;TYPE=INTERNET:carla@mn.cl\r\nTITLE:Gerenta\\, TI\r\nEND:VCARD");
        ok("Carla Soto".equals(v.get("name")) && "Minera Norte".equals(v.get("company")) && "+56 9 5555 6666".equals(v.get("phone")) && "carla@mn.cl".equals(v.get("email")) && "Gerenta, TI".equals(v.get("note")),
            "lee una vCard compartida → " + v);

        // Envío a KIMOS: gateway con límite (como el real: 8 por ventana).
        List<String> got = new ArrayList<>();
        int[] budget = { 3 };
        HttpServer srv = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        srv.createContext("/k/api/public/app/", ex -> {
            String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            int code;
            if (!ex.getRequestMethod().equals("POST")) code = 405;
            else if (budget[0]-- <= 0) code = 429;
            else { got.add(ex.getRequestURI().getPath() + " " + body); code = 201; }
            byte[] out = "{}".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(code, out.length); ex.getResponseBody().write(out); ex.close();
        });
        srv.start();
        String card = "http://127.0.0.1:" + srv.getAddress().getPort() + "/k/api/apps/kimos-vcard/asset/card.html?i=inst-1&m=u-ana";
        ok(KimosLink.submitUrl(card, "lead").endsWith("/k/api/public/app/inst-1/submit/lead"), "dirección del gateway → " + KimosLink.submitUrl(card, "lead"));

        List<JSONObject> batch = j.unsynced(Journal.SYNC_BATCH);
        ok(batch.size() == 4, "4 contactos por enviar");
        int sent = 0;
        for (JSONObject c : batch) {
            int code = KimosLink.post(KimosLink.submitUrl(card, "lead"), Journal.leadPayload(c, "u-ana", "Ana Rojas"));
            if (code == 201) { j.markSynced(c); sent++; } else { ok(code == 429, "el gateway pide esperar → " + code); break; }
        }
        ok(sent == 3 && j.pendingSync() == 1, "se enviaron 3, queda 1 para la próxima");
        JSONObject first = new JSONObject(got.get(0).substring(got.get(0).indexOf(' ') + 1));
        ok(first.optString("source").equals("app") && first.optString("via").equals("app") && first.optString("met").equals("app-nfc")
            && first.optString("for").equals("u-ana") && first.optString("place").equals("Expo Santiago") && first.optString("_hp").isEmpty(),
            "el prospecto llega con origen app, cómo se conocieron, lugar y persona");
        budget[0] = 5;
        JSONObject ev = j.eventsPayload("u-ana", t0 + 3 * D);
        ok(ev != null && ev.optString("app").equals("1") && ev.optString("nfc").equals("2") && ev.optString("shares").equals("1"), "totales para el Informe: 2 NFC, 1 enlace");
        ok(KimosLink.post(KimosLink.submitUrl(card, "visita"), ev) == 201, "totales enviados al canal visita");
        j.eventsSynced(t0 + 3 * D);
        ok(j.eventsPayload("u-ana", t0 + 3 * D) == null, "sin eventos nuevos no se envía nada");
        j.event("nfc", t0 + 4 * D);
        ok(j.eventsPayload("u-ana", t0 + 4 * D).optString("nfc").equals("1"), "solo se envía lo nuevo");
        srv.stop(0);

        System.out.println(fails == 0 ? "JournalTest: todo correcto" : "JournalTest: " + fails + " fallas");
        System.exit(fails == 0 ? 0 : 1);
    }
}
