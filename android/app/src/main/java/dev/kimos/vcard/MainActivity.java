package dev.kimos.vcard;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.WallpaperManager;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.nfc.FormatException;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.cardemulation.CardEmulation;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.text.InputType;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Consumer;
import org.json.JSONObject;

/**
 * KIMOS vCard para Android: reemplaza NFC Tools y los emuladores de etiquetas.
 *
 *  · Compartir: tu teléfono se presenta como una etiqueta NFC con tu tarjeta
 *    (HCE). Mientras esta pantalla está abierta, la lectura NFC propia se
 *    apaga para que los dos teléfonos no choquen. El QR queda de respaldo.
 *  · Etiquetas: grabar, verificar, leer, borrar y bloquear tarjetas, llaveros
 *    y stickers NFC (NTAG213/215/216).
 *  · Pantalla: widget de inicio con tu QR y fondo de pantalla de bloqueo.
 *  · Contactos: cada persona que conoces (por NFC, QR, evento…), su
 *    seguimiento y el informe; se sincroniza con Prospectos e Informe de KIMOS.
 *  · Perfil: tu enlace y tus datos.
 */
public class MainActivity extends Activity implements NfcAdapter.ReaderCallback {
    static final int PRIMARY = Color.rgb(0x00, 0x52, 0xFF);
    static final int INK = Color.rgb(0x0D, 0x36, 0x6B);
    static final int SOFT = Color.rgb(0xDD, 0xF0, 0xFF);
    static final int MUTED = Color.rgb(0x64, 0x74, 0x8B);
    static final int OK = Color.rgb(0x10, 0xB9, 0x81);
    static final int ERR = Color.rgb(0xE1, 0x1D, 0x48);

    NfcAdapter nfc;
    Profile profile;
    String tab = "share";
    String pendingOp = null;      // write | verify | read | erase | lock
    String writeWhich = "card";   // card | vcard | whatsapp
    boolean lockArmed = false;

    // Registro de contactos y matches (Journal), con su estado de pantalla.
    Journal journal;
    int reportDays = 30;
    boolean formOpen = false;
    String metChoice = "app-nfc";
    String expanded = null;
    Map<String, String> prefill = null;
    boolean syncing = false;
    long lastSyncTry = 0;
    String syncMsg = "";
    static final int REQ_CSV = 41;

    LinearLayout body;
    TextView status;
    LinearLayout log;
    LinearLayout tabsBar;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        nfc = NfcAdapter.getDefaultAdapter(this);
        profile = Profile.load(this);
        journal = new Journal(getSharedPreferences("registro", MODE_PRIVATE).getString("json", ""));
        handleIntent(getIntent());
        getWindow().setStatusBarColor(Color.WHITE);
        getWindow().setNavigationBarColor(Color.WHITE);
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(flags);
        getWindow().getDecorView().setBackgroundColor(Color.WHITE);
        // Android 11+: íconos oscuros (hora, batería, botones) sobre el fondo blanco.
        if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
            int dark = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            getWindow().getInsetsController().setSystemBarsAppearance(dark, dark);
        }
        render();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        handleIntent(i);
        render();
        applyNfcMode();
    }

    /** kimosvcard://config?url=…&name=…  — la tarjeta web configura la app en un toque. */
    void handleIntent(Intent i) {
        if (i == null) return;
        String t = i.getStringExtra("tab");
        if (t != null) tab = t;
        if (Intent.ACTION_SEND.equals(i.getAction()) && i.getType() != null && i.getType().contains("vcard")) { importVcard(i); return; }
        Uri u = i.getData();
        if (u != null && "kimosvcard".equals(u.getScheme())) {
            String card = u.getQueryParameter("card");
            if (card != null && KimosLink.isKimosCard(card)) { link(card, true); return; }
            String url = u.getQueryParameter("url");
            if (url != null && url.startsWith("https://")) {
                profile.url = url;
                for (String k : new String[] { "name", "title", "company", "phone", "email", "website" }) {
                    String v = u.getQueryParameter(k);
                    if (v == null) continue;
                    switch (k) {
                        case "name": profile.name = v; break;
                        case "title": profile.title = v; break;
                        case "company": profile.company = v; break;
                        case "phone": profile.phone = v; break;
                        case "email": profile.email = v; break;
                        case "website": profile.website = v; break;
                    }
                }
                profile.save(this);
                QrWidgetProvider.refresh(this);
                tab = "share";
                Toast.makeText(this, "Tarjeta configurada: " + profile.name, Toast.LENGTH_LONG).show();
            }
        }
    }

    /**
     * Vincula la app con la tarjeta de una persona en KIMOS: descarga su ficha
     * publicada y deja la app identificada como esa persona.
     */
    void link(String cardUrl, boolean loud) {
        if (loud) Toast.makeText(this, "Vinculando con tu tarjeta de KIMOS…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            try {
                KimosLink.Result r = KimosLink.fetch(cardUrl);
                runOnUiThread(() -> {
                    profile.apply(r, cardUrl);
                    profile.save(this);
                    QrWidgetProvider.refresh(this);
                    if (loud) { tab = "share"; Toast.makeText(this, "Identificado como " + r.name + " · " + r.company, Toast.LENGTH_LONG).show(); }
                    render(); applyNfcMode();
                });
            } catch (Exception e) {
                if (loud) runOnUiThread(() -> Toast.makeText(this, "No se pudo vincular: " + e.getMessage(), Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyNfcMode();
        // Mantiene tus datos al día con KIMOS (como mucho una vez por hora).
        if (profile.linked() && System.currentTimeMillis() - profile.syncedAt > 3600_000L) link(profile.url, false);
        sync(false);
    }

    @Override
    protected void onPause() { super.onPause(); stopNfc(); }

    // ── NFC ───────────────────────────────────────────────────────────────

    void applyNfcMode() {
        stopNfc();
        if (nfc == null || !nfc.isEnabled()) return;
        if ("share".equals(tab)) startSharing();
        else if ("tags".equals(tab)) {
            nfc.enableReaderMode(this, this,
                NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V,
                null);
        }
    }

    void startSharing() {
        NdefHceService.message = profile.message(profile.mode).toByteArray();
        NdefHceService.sharing = true;
        NdefHceService.onRead = () -> runOnUiThread(() -> {
            boolean fresh = journal.event("nfc", System.currentTimeMillis());
            if (fresh) saveJournal();
            if (status != null) {
                status.setText("✔ Tarjeta enviada · toca aquí para anotar a esta persona");
                status.setTextColor(OK);
                status.setOnClickListener(v -> openForm("app-nfc"));
            }
            if (fresh) buzz();
        });
        try {
            CardEmulation ce = CardEmulation.getInstance(nfc);
            ce.setPreferredService(this, new ComponentName(this, NdefHceService.class));
        } catch (Exception ignored) { /* algunos equipos no lo permiten: igual responde */ }
        // La clave: este teléfono deja de BUSCAR etiquetas y solo se deja leer.
        // Si los dos teléfonos buscan a la vez, ninguno lee al otro (lo que
        // pasa con los emuladores de etiquetas genéricos).
        if (Build.VERSION.SDK_INT >= 35) {
            try { nfc.setDiscoveryTechnology(this, NfcAdapter.FLAG_READER_DISABLE, NfcAdapter.FLAG_LISTEN_KEEP); return; }
            catch (Exception ignored) { /* se usa el método clásico */ }
        }
        // Android 7–14: modo lector sin tecnologías = no busca nada, solo escucha.
        nfc.enableReaderMode(this, tag -> { }, NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK | NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS, null);
    }

    void stopNfc() {
        NdefHceService.sharing = false;
        NdefHceService.onRead = null;
        if (nfc == null) return;
        try { CardEmulation.getInstance(nfc).unsetPreferredService(this); } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= 35) { try { nfc.resetDiscoveryTechnology(this); } catch (Exception ignored) { } }
        try { nfc.disableReaderMode(this); } catch (Exception ignored) { }
    }

    @Override
    public void onTagDiscovered(Tag tag) {
        String op = pendingOp == null ? "read" : pendingOp;
        String result;
        int color = OK;
        try {
            result = doTagOp(op, tag);
            if (result.startsWith("✖")) color = ERR;
        } catch (Exception e) {
            result = "✖ No se pudo: " + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
            color = ERR;
        }
        pendingOp = null;
        final String r = result; final int c = color;
        runOnUiThread(() -> {
            if (r.startsWith("✔ Grabada")) { journal.event("tag", System.currentTimeMillis()); saveJournal(); }
            addLog(r, c); if (status != null) { status.setText(r); status.setTextColor(c); } buzz();
        });
    }

    String doTagOp(String op, Tag tag) throws IOException, FormatException {
        NdefMessage target = profile.message(writeWhich, true);
        Ndef ndef = Ndef.get(tag);
        if ("write".equals(op) || "erase".equals(op)) {
            NdefMessage msg = "erase".equals(op) ? new NdefMessage(new NdefRecord(NdefRecord.TNF_EMPTY, null, null, null)) : target;
            int size = msg.toByteArray().length;
            if (ndef != null) {
                ndef.connect();
                try {
                    if (!ndef.isWritable()) return "✖ La etiqueta está bloqueada: no se puede grabar.";
                    if (ndef.getMaxSize() < size) return "✖ No cabe: necesita " + size + " bytes y la etiqueta tiene " + ndef.getMaxSize() + ". Usa una NTAG215/216 o graba tu página de perfil.";
                    ndef.writeNdefMessage(msg);
                } finally { ndef.close(); }
            } else {
                NdefFormatable f = NdefFormatable.get(tag);
                if (f == null) return "✖ Esta etiqueta no admite NDEF (no es compatible).";
                f.connect();
                try { f.format(msg); } finally { f.close(); }
            }
            return "erase".equals(op) ? "✔ Etiqueta borrada." : "✔ Grabada: " + profile.label(writeWhich) + " (" + size + " bytes).";
        }
        if ("lock".equals(op)) {
            if (ndef == null) return "✖ La etiqueta no tiene formato NDEF: grábala antes de bloquear.";
            ndef.connect();
            try {
                if (!ndef.canMakeReadOnly()) return "✖ Esta etiqueta no se puede bloquear.";
                return ndef.makeReadOnly() ? "✔ Etiqueta bloqueada: ya nadie puede regrabarla." : "✖ La etiqueta rechazó el bloqueo.";
            } finally { ndef.close(); }
        }
        // read | verify
        if (ndef == null) return "✖ Etiqueta vacía o sin formato NDEF.";
        ndef.connect();
        NdefMessage got;
        String info;
        try {
            got = ndef.getNdefMessage();
            info = ndef.getType().replace("org.nfcforum.ndef.type", "Type ") + " · " + ndef.getMaxSize() + " bytes" + (ndef.isWritable() ? "" : " · bloqueada");
        } finally { ndef.close(); }
        if (got == null) return "✖ La etiqueta está vacía. (" + info + ")";
        String text = describe(got);
        if ("verify".equals(op)) {
            if (Arrays.equals(got.toByteArray(), target.toByteArray())) return "✔ Verificada: abre " + profile.label(writeWhich) + ". (" + info + ")";
            for (String w : new String[] { "card", "vcard", "whatsapp" }) {
                if (Arrays.equals(got.toByteArray(), profile.message(w, true).toByteArray())) return "✔ Verificada: abre " + profile.label(w) + ". (" + info + ")";
            }
            return "✖ La etiqueta tiene otro contenido: " + text;
        }
        return "Leída: " + text + " (" + info + ")";
    }

    static String describe(NdefMessage m) {
        StringBuilder b = new StringBuilder();
        for (NdefRecord r : m.getRecords()) {
            if (b.length() > 0) b.append(" · ");
            Uri u = r.toUri();
            if (u != null) b.append(u.toString());
            else if (r.getTnf() == NdefRecord.TNF_MIME_MEDIA) {
                String body = new String(r.getPayload(), StandardCharsets.UTF_8);
                b.append(new String(r.getType(), StandardCharsets.US_ASCII)).append(": ").append(body.length() > 60 ? body.substring(0, 60) + "…" : body);
            } else if (r.getTnf() == NdefRecord.TNF_EMPTY) b.append("(vacía)");
            else b.append("registro de ").append(r.getPayload().length).append(" bytes");
        }
        return b.toString();
    }

    void buzz() {
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(60, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(60);
        } catch (Exception ignored) { }
    }

    // ── Interfaz (sin XML ni AndroidX) ────────────────────────────────────

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    GradientDrawable round(int fill, int stroke, float radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill); g.setCornerRadius(dp(radius));
        if (stroke != 0) g.setStroke(dp(1), stroke);
        return g;
    }

    Button button(String s, boolean primary, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(s); b.setAllCaps(false); b.setTextSize(15);
        b.setTextColor(primary ? Color.WHITE : INK);
        b.setBackground(round(primary ? PRIMARY : Color.WHITE, primary ? 0 : Color.rgb(0xE2, 0xE8, 0xF0), 14));
        b.setPadding(dp(14), dp(12), dp(14), dp(12));
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        b.setLayoutParams(lp);
        return b;
    }

    void add(View v) { body.addView(v); }
    void gap(int h) { View s = new View(this); s.setLayoutParams(new LinearLayout.LayoutParams(1, dp(h))); add(s); }

    void render() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(0xF8, 0xFA, 0xFC));

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setPadding(dp(20), dp(18), dp(20), dp(10));
        head.setBackgroundColor(Color.WHITE);
        head.addView(text("KIMOS vCard", 22, INK, true));
        head.addView(text(profile.name + " · " + profile.company, 13, MUTED, false));
        if (profile.linked()) head.addView(text("✔ Identificado en KIMOS" + (profile.key.isEmpty() ? " · tarjeta principal" : " · tarjeta del equipo"), 11.5f, OK, true));
        root.addView(head);

        ScrollView sv = new ScrollView(this);
        body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(20), dp(16), dp(20), dp(24));
        sv.addView(body);
        root.addView(sv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        tabsBar = new LinearLayout(this);
        tabsBar.setOrientation(LinearLayout.HORIZONTAL);
        tabsBar.setBackgroundColor(Color.WHITE);
        tabsBar.setPadding(dp(6), dp(6), dp(6), dp(10));
        int dueN = journal.report(System.currentTimeMillis(), 0).due;
        String[][] tabs = { { "share", "Compartir" }, { "contacts", dueN > 0 ? "Contactos·" + dueN : "Contactos" }, { "tags", "Etiquetas" }, { "screen", "Pantalla" }, { "profile", "Perfil" } };
        for (String[] t : tabs) {
            TextView b = text(t[1], 12, t[0].equals(tab) ? Color.WHITE : INK, true);
            b.setSingleLine(true);
            b.setGravity(Gravity.CENTER);
            b.setPadding(0, dp(10), 0, dp(10));
            b.setBackground(t[0].equals(tab) ? round(PRIMARY, 0, 12) : null);
            b.setOnClickListener(v -> { tab = t[0]; pendingOp = null; render(); applyNfcMode(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(3), 0, dp(3), 0);
            tabsBar.addView(b, lp);
        }
        root.addView(tabsBar);
        setContentView(root);
        fitSystemBars(root, head, tabsBar);

        status = null; log = null;
        if (nfc == null) {
            add(banner("Este teléfono no tiene NFC. Puedes compartir tu tarjeta con el QR, el widget y el fondo de pantalla.", ERR));
        } else if (!nfc.isEnabled() && !"profile".equals(tab) && !"screen".equals(tab) && !"contacts".equals(tab)) {
            add(banner("El NFC está apagado. Actívalo para compartir y grabar etiquetas.", ERR));
            add(button("Abrir ajustes de NFC", true, v -> startActivity(new Intent(Settings.ACTION_NFC_SETTINGS))));
            gap(12);
        }
        switch (tab) {
            case "tags": renderTags(); break;
            case "screen": renderScreen(); break;
            case "profile": renderProfile(); break;
            case "contacts": renderContacts(); break;
            default: renderShare();
        }
    }

    /**
     * Android 15 dibuja las apps de borde a borde: debajo de la barra de estado
     * (hora, batería) y de los botones de navegación. Se reserva ese espacio:
     * arriba en la cabecera, abajo en la barra de pestañas (o el teclado,
     * si está abierto), y a los lados el recorte de la cámara en horizontal.
     */
    void fitSystemBars(View root, View head, View bottom) {
        final int headTop = head.getPaddingTop(), headSide = head.getPaddingLeft();
        final int barBottom = bottom.getPaddingBottom(), barSide = bottom.getPaddingLeft();
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bot, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                top = bars.top; left = bars.left; right = bars.right;
                bot = Math.max(bars.bottom, ime.bottom);
            } else {
                top = insets.getSystemWindowInsetTop(); bot = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft(); right = insets.getSystemWindowInsetRight();
            }
            head.setPadding(headSide + left, headTop + top, headSide + right, head.getPaddingBottom());
            bottom.setPadding(barSide + left, bottom.getPaddingTop(), barSide + right, barBottom + bot);
            return insets;
        });
        root.requestApplyInsets();
    }

    TextView banner(String s, int color) {
        TextView t = text(s, 13.5f, color, true);
        t.setPadding(dp(14), dp(12), dp(14), dp(12));
        t.setBackground(round(Color.WHITE, color, 12));
        return t;
    }

    void renderShare() {
        add(text("Acerca tu teléfono al de la otra persona", 19, INK, true));
        add(text("Espalda con espalda, con su pantalla desbloqueada. Su teléfono abrirá tu tarjeta. Si no reacciona en 2 segundos, que escanee el QR.", 13.5f, MUTED, false));
        gap(12);

        LinearLayout modes = new LinearLayout(this);
        modes.setOrientation(LinearLayout.HORIZONTAL);
        String[][] ms = { { "card", "Mi perfil" }, { "vcard", "Contacto" }, { "whatsapp", "WhatsApp" } };
        for (String[] m : ms) {
            TextView b = text(m[1], 13, m[0].equals(profile.mode) ? Color.WHITE : INK, true);
            b.setGravity(Gravity.CENTER);
            b.setPadding(0, dp(9), 0, dp(9));
            b.setBackground(m[0].equals(profile.mode) ? round(INK, 0, 10) : round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 10));
            b.setOnClickListener(v -> { profile.mode = m[0]; profile.save(this); render(); applyNfcMode(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(3), 0, dp(3), 0);
            modes.addView(b, lp);
        }
        add(modes);
        gap(14);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(16), dp(18), dp(16), dp(18));
        card.setBackground(round(Color.WHITE, SOFT, 22));
        ImageView qr = new ImageView(this);
        String qrText = "vcard".equals(profile.mode) ? profile.vcard() : "whatsapp".equals(profile.mode) ? profile.whatsappUrl() : profile.qrUrl();
        qr.setImageBitmap(Qr.make(qrText, 720));
        card.addView(qr, new LinearLayout.LayoutParams(dp(250), dp(250)));
        TextView n = text(profile.name, 17, INK, true); n.setGravity(Gravity.CENTER); card.addView(n);
        TextView ti = text(profile.title + " · " + profile.company, 13, PRIMARY, true); ti.setGravity(Gravity.CENTER); card.addView(ti);
        add(card);
        gap(12);
        status = text(nfc != null && nfc.isEnabled() ? "● Listo para compartir por NFC" : "QR listo para escanear", 14, nfc != null && nfc.isEnabled() ? PRIMARY : MUTED, true);
        status.setGravity(Gravity.CENTER);
        add(status);
        gap(10);
        add(text("Compatible con teléfonos Android y iPhone (XS o posterior) que lean etiquetas NFC. Algunos modelos no leen a otro teléfono: el QR siempre funciona.", 12, MUTED, false));
        add(button("Anotar a esta persona (match)", true, v -> openForm("app-nfc")));
        add(button("Compartir enlace (WhatsApp, correo…)", false, v -> {
            journal.event("share", System.currentTimeMillis()); saveJournal();
            Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Mi tarjeta digital: " + profile.linkUrl());
            startActivity(Intent.createChooser(s, "Compartir tarjeta"));
        }));
    }

    void renderTags() {
        add(text("Tarjetas, llaveros y stickers NFC", 19, INK, true));
        add(text("Graba una vez y cualquier teléfono (Android o iPhone) abre tu tarjeta al acercarse, sin instalar nada. Recomendado: NTAG215 o NTAG216.", 13.5f, MUTED, false));
        gap(10);
        LinearLayout modes = new LinearLayout(this);
        modes.setOrientation(LinearLayout.HORIZONTAL);
        String[][] ms = { { "card", "Mi perfil" }, { "vcard", "Contacto" }, { "whatsapp", "WhatsApp" } };
        for (String[] m : ms) {
            TextView b = text(m[1], 13, m[0].equals(writeWhich) ? Color.WHITE : INK, true);
            b.setGravity(Gravity.CENTER);
            b.setPadding(0, dp(9), 0, dp(9));
            b.setBackground(m[0].equals(writeWhich) ? round(INK, 0, 10) : round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 10));
            b.setOnClickListener(v -> { writeWhich = m[0]; render(); applyNfcMode(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(3), 0, dp(3), 0);
            modes.addView(b, lp);
        }
        add(modes);
        int size = profile.message(writeWhich, true).toByteArray().length;
        String fits = size <= 137 ? "NTAG213 o mayor" : size <= 492 ? "NTAG215 o NTAG216" : size <= 868 ? "NTAG216" : "ninguna NTAG: usa «Mi perfil»";
        add(text(size + " bytes · cabe en " + fits, 12.5f, PRIMARY, true));
        gap(6);
        add(button("Grabar", true, v -> arm("write", "Acerca la etiqueta para grabar…")));
        add(button("Verificar", false, v -> arm("verify", "Acerca la etiqueta para verificarla…")));
        add(button("Leer cualquier etiqueta", false, v -> arm("read", "Acerca la etiqueta para leerla…")));
        add(button("Borrar", false, v -> arm("erase", "Acerca la etiqueta para borrarla…")));
        Button lock = button(lockArmed ? "Tocar otra vez: es permanente" : "Bloquear (permanente)", false, null);
        if (lockArmed) { lock.setBackground(round(ERR, 0, 14)); lock.setTextColor(Color.WHITE); }
        lock.setOnClickListener(v -> {
            if (!lockArmed) { lockArmed = true; render(); applyNfcMode(); addLog("Bloquear impide volver a grabar la etiqueta, para siempre. Verifícala antes.", ERR); return; }
            lockArmed = false; arm("lock", "Acerca la etiqueta para bloquearla…");
        });
        add(lock);
        gap(10);
        status = text("Elige una acción y acerca la etiqueta a la parte trasera del teléfono.", 14, MUTED, true);
        add(status);
        log = new LinearLayout(this);
        log.setOrientation(LinearLayout.VERTICAL);
        add(log);
        gap(10);
        add(text("Sticker en la carcasa: pégalo por fuera de la funda, en la parte de abajo (lejos de la antena NFC, que suele estar al centro). Así quien acerque su teléfono abre tu tarjeta y el tuyo no lo lee a cada rato.", 12, MUTED, false));
    }

    void arm(String op, String msg) {
        pendingOp = op;
        if (status != null) { status.setText(msg); status.setTextColor(PRIMARY); }
    }

    void addLog(String s, int color) {
        if (log == null) return;
        TextView t = text(new SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(new Date()) + "  " + s, 12.5f, color, false);
        t.setPadding(dp(10), dp(8), dp(10), dp(8));
        t.setBackground(round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 10));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(6);
        log.addView(t, 0, lp);
    }

    void renderScreen() {
        add(text("Tu QR siempre a mano", 19, INK, true));
        add(text("Para quien tenga el NFC apagado o un teléfono sin NFC: tu QR en la pantalla de bloqueo o en un widget de inicio.", 13.5f, MUTED, false));
        gap(12);
        Bitmap wp = lockScreen();
        ImageView prev = new ImageView(this);
        prev.setImageBitmap(wp);
        prev.setAdjustViewBounds(true);
        prev.setBackground(round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 18));
        prev.setPadding(dp(4), dp(4), dp(4), dp(4));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(180), ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.CENTER_HORIZONTAL;
        add(prev);
        prev.setLayoutParams(lp);
        add(button("Usar como fondo de pantalla de bloqueo", true, v -> {
            try {
                WallpaperManager wm = WallpaperManager.getInstance(this);
                if (Build.VERSION.SDK_INT >= 24) wm.setBitmap(wp, null, true, WallpaperManager.FLAG_LOCK);
                else wm.setBitmap(wp);
                Toast.makeText(this, "Listo: tu QR está en la pantalla de bloqueo", Toast.LENGTH_LONG).show();
            } catch (Exception e) { Toast.makeText(this, "No se pudo cambiar el fondo: " + e.getMessage(), Toast.LENGTH_LONG).show(); }
        }));
        add(button("Agregar widget con tu QR a la pantalla de inicio", false, v -> {
            AppWidgetManager m = AppWidgetManager.getInstance(this);
            if (Build.VERSION.SDK_INT >= 26 && m.isRequestPinAppWidgetSupported()) {
                m.requestPinAppWidget(new ComponentName(this, QrWidgetProvider.class), null, null);
            } else {
                Toast.makeText(this, "Mantén presionado el inicio → Widgets → KIMOS vCard", Toast.LENGTH_LONG).show();
            }
        }));
        gap(10);
        add(text("Atajo: en Ajustes rápidos (desliza la barra superior → editar) agrega «Compartir tarjeta» para abrir la pantalla de NFC y QR en un toque.", 12, MUTED, false));
    }

    /** Fondo de bloqueo: el QR en la franja central, lejos del reloj y de los accesos de abajo. */
    Bitmap lockScreen() {
        DisplayMetrics dm = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        int w = Math.max(720, Math.min(dm.widthPixels, 1440)), h = Math.round(w * (dm.heightPixels / (float) Math.max(1, dm.widthPixels)));
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint bg = new Paint();
        bg.setShader(new LinearGradient(0, 0, 0, h, new int[] { Color.rgb(0x07, 0x16, 0x49), PRIMARY, Color.rgb(0x00, 0xA8, 0xE8) }, null, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, bg);
        float qs = w * 0.56f, qx = (w - qs) / 2f, qy = h * 0.40f;
        Paint white = new Paint(Paint.ANTI_ALIAS_FLAG); white.setColor(Color.WHITE);
        float pad = w * 0.045f;
        c.drawRoundRect(new RectF(qx - pad, qy - pad, qx + qs + pad, qy + qs + pad + w * 0.16f), w * 0.06f, w * 0.06f, white);
        c.drawBitmap(Qr.make(profile.lockUrl(), Math.round(qs)), qx, qy, null);
        Paint t = new Paint(Paint.ANTI_ALIAS_FLAG); t.setTextAlign(Paint.Align.CENTER);
        t.setColor(INK); t.setTypeface(Typeface.DEFAULT_BOLD); t.setTextSize(w * 0.048f);
        c.drawText(profile.name, w / 2f, qy + qs + w * 0.075f, t);
        t.setColor(PRIMARY); t.setTextSize(w * 0.032f);
        c.drawText(profile.title.toUpperCase(Locale.ROOT) + " · " + profile.company, w / 2f, qy + qs + w * 0.125f, t);
        t.setColor(Color.WHITE); t.setTypeface(Typeface.DEFAULT); t.setTextSize(w * 0.038f);
        c.drawText("Escanea para conectar", w / 2f, qy - pad - w * 0.05f, t);
        return b;
    }

    void renderProfile() {
        add(text("Vincular con KIMOS", 19, INK, true));
        add(text(profile.linked()
            ? "Esta app está identificada como " + profile.name + ". Tus datos se actualizan solos desde KIMOS; tus toques NFC y tus prospectos te llegan a ti."
            : "En la app KIMOS vCard (pestaña NFC) elige tu nombre y escanea el código con este teléfono, o pega aquí el enlace de tu tarjeta de KIMOS.", 13.5f, MUTED, false));
        gap(6);
        EditText linkField = field("Enlace de mi tarjeta en KIMOS", profile.linked() ? profile.url : "", InputType.TYPE_TEXT_VARIATION_URI);
        add(button(profile.linked() ? "Actualizar desde KIMOS" : "Vincular", true, v -> {
            String c = linkField.getText().toString().trim();
            if (!KimosLink.isKimosCard(c)) { Toast.makeText(this, "Pega el enlace de tu tarjeta de KIMOS (…/card.html?i=…)", Toast.LENGTH_LONG).show(); return; }
            link(c, true);
        }));
        gap(18);
        add(text("Tu tarjeta", 19, INK, true));
        add(text("El enlace es tu página de perfil (la tarjeta publicada en KIMOS o en tu dominio). Los datos se usan para el contacto sin internet.", 13.5f, MUTED, false));
        gap(8);
        EditText url = field("Enlace de mi tarjeta (https://…)", profile.url, InputType.TYPE_TEXT_VARIATION_URI);
        EditText name = field("Nombre", profile.name, InputType.TYPE_TEXT_VARIATION_PERSON_NAME);
        EditText title = field("Cargo", profile.title, InputType.TYPE_CLASS_TEXT);
        EditText company = field("Empresa", profile.company, InputType.TYPE_CLASS_TEXT);
        EditText phone = field("WhatsApp / teléfono", profile.phone, InputType.TYPE_CLASS_PHONE);
        EditText email = field("Correo", profile.email, InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText web = field("Sitio web", profile.website, InputType.TYPE_TEXT_VARIATION_URI);
        add(button("Guardar", true, v -> {
            String u = url.getText().toString().trim();
            if (!u.startsWith("https://")) { Toast.makeText(this, "El enlace debe empezar por https://", Toast.LENGTH_LONG).show(); return; }
            profile.url = u; profile.name = name.getText().toString().trim(); profile.title = title.getText().toString().trim();
            profile.company = company.getText().toString().trim(); profile.phone = phone.getText().toString().trim();
            profile.email = email.getText().toString().trim(); profile.website = web.getText().toString().trim();
            profile.save(this);
            QrWidgetProvider.refresh(this);
            Toast.makeText(this, "Tarjeta guardada", Toast.LENGTH_SHORT).show();
            tab = "share"; render(); applyNfcMode();
        }));
        add(button("Abrir mi tarjeta", false, v -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(profile.url)))));
        gap(10);
        add(text("KIMOS vCard " + BuildConfigVersion.NAME, 11, MUTED, false));
    }

    // ── Contactos, seguimiento e informe ─────────────────────────────────

    void saveJournal() { getSharedPreferences("registro", MODE_PRIVATE).edit().putString("json", journal.toJson()).apply(); }

    void openForm(String met) {
        tab = "contacts"; formOpen = true; metChoice = met; expanded = null;
        render(); applyNfcMode();
    }

    /** Contacto compartido a la app (.vcf desde la agenda, WhatsApp o un lector de QR). */
    void importVcard(Intent i) {
        String text = i.getStringExtra(Intent.EXTRA_TEXT);
        try {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (text == null && u != null) {
                InputStream in = getContentResolver().openInputStream(u);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                for (int n; in != null && (n = in.read(buf)) > 0 && out.size() < 200_000; ) out.write(buf, 0, n);
                if (in != null) in.close();
                text = new String(out.toByteArray(), StandardCharsets.UTF_8);
            }
        } catch (Exception ignored) { }
        prefill = VcardText.parse(text == null ? "" : text);
        tab = "contacts"; formOpen = true; metChoice = "qr"; expanded = null;
    }

    LinearLayout seg(String[][] items, String cur, Consumer<String> on) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        for (String[] m : items) {
            TextView b = text(m[1], 12.5f, m[0].equals(cur) ? Color.WHITE : INK, true);
            b.setGravity(Gravity.CENTER);
            b.setSingleLine(true);
            b.setPadding(dp(4), dp(8), dp(4), dp(8));
            b.setBackground(m[0].equals(cur) ? round(INK, 0, 10) : round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 10));
            b.setTag(m[0]);
            b.setOnClickListener(v -> { mark(row, m[0]); on.accept(m[0]); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(dp(3), 0, dp(3), 0);
            row.addView(b, lp);
        }
        return row;
    }

    /** Marca la opción elegida sin redibujar (así no se borra lo escrito en el formulario). */
    void mark(LinearLayout row, String key) {
        for (int i = 0; i < row.getChildCount(); i++) {
            TextView b = (TextView) row.getChildAt(i);
            boolean on = key.equals(b.getTag());
            b.setTextColor(on ? Color.WHITE : INK);
            b.setBackground(on ? round(INK, 0, 10) : round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 10));
        }
    }

    View kpi(String label, String value, String sub) {
        LinearLayout k = new LinearLayout(this);
        k.setOrientation(LinearLayout.VERTICAL);
        k.setPadding(dp(12), dp(10), dp(12), dp(10));
        k.setBackground(round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 14));
        k.addView(text(label, 11.5f, MUTED, true));
        k.addView(text(value, 24, INK, true));
        if (sub != null) k.addView(text(sub, 11, MUTED, false));
        return k;
    }

    void kpiRow(View a, View b) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams la = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        la.setMargins(0, dp(6), dp(4), 0);
        LinearLayout.LayoutParams lb = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lb.setMargins(dp(4), dp(6), 0, 0);
        row.addView(a, la); row.addView(b, lb);
        add(row);
    }

    static String pct(int a, int b) { return b == 0 ? "—" : Math.round(a * 100f / b) + "%"; }

    String day(long ms) { return new SimpleDateFormat("d MMM", new Locale("es")).format(new Date(ms)); }

    void renderContacts() {
        long now = System.currentTimeMillis();
        Journal.Report r = journal.report(now, reportDays);
        add(text("Contactos y matches", 19, INK, true));
        add(text("Cada persona que conoces, por dónde llegó y en qué va el seguimiento. "
            + (profile.linked() ? "Se envía a Prospectos e Informe de KIMOS." : "Vincula la app con KIMOS (pestaña Perfil) para verlo también en KIMOS."), 13.5f, MUTED, false));
        gap(10);
        add(button(formOpen ? "Cerrar el formulario" : "＋ Anotar contacto", !formOpen, v -> { formOpen = !formOpen; prefill = null; render(); }));
        if (formOpen) renderForm();
        gap(14);
        add(text("Informe", 16, INK, true));
        add(seg(new String[][] { { "7", "7 días" }, { "30", "30 días" }, { "0", "Todo" } }, String.valueOf(reportDays), k -> { reportDays = Integer.parseInt(k); render(); }));
        kpiRow(kpi("Entregas por NFC", String.valueOf(r.nfc), "teléfono a teléfono"), kpi("Matches", String.valueOf(r.contacts), "contactos anotados"));
        kpiRow(kpi("Contactados", String.valueOf(r.contacted), pct(r.contacted, r.contacts) + " de los matches"), kpi("Clientes", String.valueOf(r.clients), r.meetings + " reuniones"));
        gap(8);
        StringBuilder met = new StringBuilder();
        for (String[] m : Journal.MET) { int n = r.byMet.get(m[0]); if (n > 0) met.append(met.length() == 0 ? "" : " · ").append(m[1]).append(' ').append(n); }
        add(text("Por dónde: " + (met.length() == 0 ? "aún sin contactos" : met), 13, INK, false));
        add(text("Enlaces compartidos: " + r.shares + " · Etiquetas grabadas: " + r.tags
            + (r.responseH != null ? " · Respondes en " + r.responseH + " h (mediana)" : ""), 13, INK, false));
        if (r.due > 0) add(text("⚠ " + r.due + (r.due == 1 ? " seguimiento pendiente" : " seguimientos pendientes") + ": están marcados abajo.", 13, ERR, true));
        if (r.nfc > 0 && r.contacts < r.nfc) add(text("Entregaste tu tarjeta " + r.nfc + " veces y anotaste " + r.contacts + ": anota a cada persona al despedirte para no perder el match.", 12.5f, MUTED, false));
        add(button("Compartir informe", false, v -> {
            String who = profile.name + " · " + profile.company;
            Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, "Informe de contactos · " + profile.name)
                .putExtra(Intent.EXTRA_TEXT, journal.reportText(who, System.currentTimeMillis(), reportDays));
            startActivity(Intent.createChooser(s, "Compartir informe"));
        }));
        add(button("Exportar contactos (CSV)", false, v -> {
            Intent s = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv")
                .putExtra(Intent.EXTRA_TITLE, "Contactos_" + Journal.iso(System.currentTimeMillis()).substring(0, 10) + ".csv");
            try { startActivityForResult(s, REQ_CSV); } catch (Exception e) { Toast.makeText(this, "No se pudo abrir el selector de archivos", Toast.LENGTH_LONG).show(); }
        }));
        if (profile.linked()) {
            int pend = journal.pendingSync();
            TextView st = text(syncing ? "Sincronizando con KIMOS…" : pend > 0 ? pend + " por enviar a KIMOS · toca para enviar ahora" : (syncMsg.isEmpty() ? "✔ Todo enviado a KIMOS" : syncMsg), 12, pend > 0 ? PRIMARY : OK, true);
            st.setPadding(0, dp(8), 0, 0);
            st.setOnClickListener(v -> sync(true));
            add(st);
        }
        gap(16);
        List<JSONObject> list = journal.contacts();
        add(text("Tus contactos (" + list.size() + ")", 16, INK, true));
        if (list.isEmpty()) add(text("Aún no hay contactos. Después de entregar tu tarjeta, toca «Anotar contacto»: queda registrado cómo se conocieron y puedes darle seguimiento.", 13, MUTED, false));
        for (JSONObject c : list) add(contactRow(c, now));
    }

    void renderForm() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        LinearLayout saved = body;
        body = box;
        gap(8);
        add(text("¿Cómo se conocieron?", 12, MUTED, true));
        String[][] row1 = { Journal.MET[0], Journal.MET[1], Journal.MET[2] }, row2 = { Journal.MET[3], Journal.MET[4], Journal.MET[5] };
        LinearLayout[] rows = new LinearLayout[2];
        rows[0] = seg(row1, metChoice, k -> { metChoice = k; mark(rows[1], k); });
        rows[1] = seg(row2, metChoice, k -> { metChoice = k; mark(rows[0], k); });
        add(rows[0]);
        gap(6);
        add(rows[1]);
        gap(10);
        Map<String, String> pf = prefill == null ? new HashMap<>() : prefill;
        EditText name = field("Nombre *", pf.getOrDefault("name", ""), InputType.TYPE_TEXT_VARIATION_PERSON_NAME | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        EditText company = field("Empresa", pf.getOrDefault("company", ""), InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        EditText phone = field("WhatsApp o teléfono", pf.getOrDefault("phone", ""), InputType.TYPE_CLASS_PHONE);
        EditText email = field("Correo", pf.getOrDefault("email", ""), InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText place = field("Dónde (evento, reunión, ciudad)", getSharedPreferences("registro", MODE_PRIVATE).getString("lastPlace", ""), InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        EditText note = field("Nota: qué necesita, qué sigue", pf.getOrDefault("note", ""), InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        add(button("Guardar contacto", true, v -> {
            String n = name.getText().toString().trim();
            if (n.isEmpty()) { Toast.makeText(this, "Escribe al menos el nombre", Toast.LENGTH_SHORT).show(); return; }
            String pl = place.getText().toString().trim();
            journal.add(n, company.getText().toString(), phone.getText().toString(), email.getText().toString(), note.getText().toString(), metChoice, pl, System.currentTimeMillis());
            saveJournal();
            getSharedPreferences("registro", MODE_PRIVATE).edit().putString("lastPlace", pl).apply();
            formOpen = false; prefill = null;
            Toast.makeText(this, "Match registrado: " + n, Toast.LENGTH_SHORT).show();
            render();
            sync(true);
        }));
        body = saved;
        box.setPadding(dp(14), dp(6), dp(14), dp(14));
        box.setBackground(round(Color.WHITE, SOFT, 16));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        add(box);
        box.setLayoutParams(lp);
    }

    int stageColor(String st) {
        switch (st) {
            case "contacted": return Color.rgb(0x0E, 0xA5, 0xE9);
            case "meeting": return Color.rgb(0x8B, 0x5C, 0xF6);
            case "converted": return OK;
            case "lost": return MUTED;
            default: return PRIMARY;
        }
    }

    View contactRow(JSONObject c, long now) {
        String id = c.optString("id"), st = c.optString("stage", "new"), due = Journal.due(c, now);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setBackground(round(Color.WHITE, due.isEmpty() ? Color.rgb(0xE2, 0xE8, 0xF0) : ERR, 14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        card.setLayoutParams(lp);
        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        TextView nm = text(c.optString("name"), 15.5f, INK, true);
        top.addView(nm, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(text(Journal.label(Journal.STAGES, st), 12, stageColor(st), true));
        card.addView(top);
        String co = c.optString("company");
        if (!co.isEmpty()) card.addView(text(co, 13, MUTED, true));
        String meta = Journal.label(Journal.MET, c.optString("met")) + (c.optString("place").isEmpty() ? "" : " · " + c.optString("place")) + " · " + day(c.optLong("at"))
            + (c.optBoolean("synced") ? " · en KIMOS" : "");
        card.addView(text(meta, 12, MUTED, false));
        if (!due.isEmpty()) card.addView(text("vencido".equals(due) ? "⚠ Seguimiento vencido (" + day(c.optLong("next")) + ")" : "⚠ Sin respuesta en 48 h", 12, ERR, true));
        else if (c.optLong("next") > 0 && Journal.open(c)) card.addView(text("Seguir el " + day(c.optLong("next")), 12, PRIMARY, true));
        card.setOnClickListener(v -> { expanded = id.equals(expanded) ? null : id; render(); });
        if (!id.equals(expanded)) return card;

        if (!c.optString("note").isEmpty()) card.addView(text(c.optString("note"), 13, INK, false));
        String digits = c.optString("phone").replaceAll("[^0-9]", "");
        String first = profile.name == null ? "" : profile.name.trim().split("\\s+")[0];
        String hello = "Hola " + c.optString("name").trim().split("\\s+")[0] + ", soy " + first + " de " + profile.company + ". Fue un gusto conocerte. Aquí está mi tarjeta: " + profile.linkUrl();
        LinearLayout acts = new LinearLayout(this);
        acts.setOrientation(LinearLayout.HORIZONTAL);
        if (!digits.isEmpty()) {
            acts.addView(chip("WhatsApp", () -> { contacted(c); open("https://wa.me/" + digits + "?text=" + Uri.encode(hello)); }));
            acts.addView(chip("Llamar", () -> { contacted(c); open("tel:" + c.optString("phone").replaceAll("[^0-9+]", "")); }));
        }
        if (!c.optString("email").isEmpty()) acts.addView(chip("Correo", () -> { contacted(c); open("mailto:" + c.optString("email") + "?subject=" + Uri.encode("Un gusto conocerte · " + profile.company) + "&body=" + Uri.encode(hello)); }));
        if (acts.getChildCount() > 0) card.addView(acts);
        card.addView(text("Etapa", 11.5f, MUTED, true));
        LinearLayout stages = seg(Journal.STAGES, st, k -> { journal.stage(c, k, "", System.currentTimeMillis()); saveJournal(); render(); });
        card.addView(stages);
        if (Journal.open(c)) {
            card.addView(text("Próximo seguimiento", 11.5f, MUTED, true));
            card.addView(seg(new String[][] { { "1", "Mañana" }, { "3", "3 días" }, { "7", "1 semana" } }, "", k -> {
                journal.followUpIn(c, Integer.parseInt(k), System.currentTimeMillis()); saveJournal(); render();
            }));
        }
        TextView del = text("Eliminar", 12.5f, ERR, true);
        del.setPadding(0, dp(10), 0, 0);
        del.setOnClickListener(v -> new AlertDialog.Builder(this).setMessage("¿Eliminar a " + c.optString("name") + " de esta app?" + (c.optBoolean("synced") ? " En KIMOS se mantiene." : ""))
            .setPositiveButton("Eliminar", (d, w) -> { journal.remove(id); saveJournal(); expanded = null; render(); })
            .setNegativeButton("Cancelar", null).show());
        card.addView(del);
        return card;
    }

    TextView chip(String label, Runnable r) {
        TextView t = text(label, 13, Color.WHITE, true);
        t.setPadding(dp(14), dp(8), dp(14), dp(8));
        t.setBackground(round("WhatsApp".equals(label) ? Color.rgb(0x25, 0xD3, 0x66) : PRIMARY, 0, 999));
        t.setOnClickListener(v -> r.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(8), dp(8), dp(8));
        t.setLayoutParams(lp);
        return t;
    }

    void contacted(JSONObject c) {
        if ("new".equals(c.optString("stage", "new"))) { journal.stage(c, "contacted", "Primer mensaje desde la app", System.currentTimeMillis()); saveJournal(); }
    }

    void open(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (Exception e) { Toast.makeText(this, "No hay una app para abrir esto", Toast.LENGTH_SHORT).show(); }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_CSV || res != RESULT_OK || data == null || data.getData() == null) return;
        try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
            out.write(journal.csv().getBytes(StandardCharsets.UTF_8));
            Toast.makeText(this, "Contactos exportados", Toast.LENGTH_SHORT).show();
        } catch (Exception e) { Toast.makeText(this, "No se pudo guardar: " + e.getMessage(), Toast.LENGTH_LONG).show(); }
    }

    /**
     * Envía a KIMOS los contactos nuevos (Prospectos, canal «lead») y los totales
     * de entregas por NFC, enlaces y etiquetas (Informe, canal «visita»). El
     * gateway admite 8 envíos cada 5 minutos: se manda en tandas y lo que falte
     * sale en la siguiente apertura de la app.
     */
    void sync(boolean now) {
        if (!profile.linked() || syncing) return;
        long t = System.currentTimeMillis();
        if (!now && t - lastSyncTry < 5 * 60_000L) return;
        List<JSONObject> batch = journal.unsynced(Journal.SYNC_BATCH);
        JSONObject events;
        try { events = journal.eventsPayload(profile.key, t); } catch (Exception e) { events = null; }
        if (batch.isEmpty() && events == null) return;
        syncing = true; lastSyncTry = t;
        final JSONObject ev = events;
        final String card = profile.url, key = profile.key, owner = profile.name;
        new Thread(() -> {
            int sent = 0; String err = "";
            try {
                String leadUrl = KimosLink.submitUrl(card, "lead");
                for (JSONObject c : batch) {
                    int code = KimosLink.post(leadUrl, Journal.leadPayload(c, key, owner));
                    if (code >= 200 && code < 300) { sent++; runOnUiThread(() -> journal.markSynced(c)); }
                    else { err = code == 429 ? "KIMOS pide esperar unos minutos: el resto sale luego." : code == 403 ? "La tarjeta no está publicada en KIMOS." : "KIMOS respondió " + code + "."; break; }
                }
                if (err.isEmpty() && ev != null) {
                    int code = KimosLink.post(KimosLink.submitUrl(card, "visita"), ev);
                    if (code >= 200 && code < 300) runOnUiThread(() -> journal.eventsSynced(t));
                    else if (code == 403) err = "La medición está apagada en KIMOS: los totales quedan en el teléfono.";
                }
            } catch (Exception e) { err = "Sin conexión: se enviará después."; }
            final int s = sent; final String m = err;
            runOnUiThread(() -> {
                syncing = false;
                syncMsg = m.isEmpty() ? (s > 0 ? "✔ " + s + (s == 1 ? " contacto enviado" : " contactos enviados") + " a KIMOS" : "") : m;
                saveJournal();
                if ("contacts".equals(tab)) render();
            });
        }).start();
    }

    EditText field(String label, String value, int type) {
        add(text(label, 12, MUTED, true));
        EditText e = new EditText(this);
        e.setText(value); e.setSingleLine(true); e.setTextSize(15);
        e.setInputType(InputType.TYPE_CLASS_TEXT | type);
        e.setBackground(round(Color.WHITE, Color.rgb(0xE2, 0xE8, 0xF0), 10));
        e.setPadding(dp(12), dp(10), dp(12), dp(10));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(10);
        add(e);
        e.setLayoutParams(lp);
        return e;
    }
}
