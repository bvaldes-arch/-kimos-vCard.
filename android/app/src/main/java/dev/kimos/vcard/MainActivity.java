package dev.kimos.vcard;

import android.app.Activity;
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
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;

/**
 * KIMOS vCard para Android: reemplaza NFC Tools y los emuladores de etiquetas.
 *
 *  · Compartir: tu teléfono se presenta como una etiqueta NFC con tu tarjeta
 *    (HCE). Mientras esta pantalla está abierta, la lectura NFC propia se
 *    apaga para que los dos teléfonos no choquen. El QR queda de respaldo.
 *  · Etiquetas: grabar, verificar, leer, borrar y bloquear tarjetas, llaveros
 *    y stickers NFC (NTAG213/215/216).
 *  · Pantalla: widget de inicio con tu QR y fondo de pantalla de bloqueo.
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

    LinearLayout body;
    TextView status;
    LinearLayout log;
    LinearLayout tabsBar;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        nfc = NfcAdapter.getDefaultAdapter(this);
        profile = Profile.load(this);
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
            if (status != null) { status.setText("✔ Tarjeta enviada"); status.setTextColor(OK); }
            buzz();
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
        runOnUiThread(() -> { addLog(r, c); if (status != null) { status.setText(r); status.setTextColor(c); } buzz(); });
    }

    String doTagOp(String op, Tag tag) throws IOException, FormatException {
        NdefMessage target = profile.message(writeWhich);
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
                if (Arrays.equals(got.toByteArray(), profile.message(w).toByteArray())) return "✔ Verificada: abre " + profile.label(w) + ". (" + info + ")";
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
        String[][] tabs = { { "share", "Compartir" }, { "tags", "Etiquetas" }, { "screen", "Pantalla" }, { "profile", "Perfil" } };
        for (String[] t : tabs) {
            TextView b = text(t[1], 13, t[0].equals(tab) ? Color.WHITE : INK, true);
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
        } else if (!nfc.isEnabled() && !"profile".equals(tab) && !"screen".equals(tab)) {
            add(banner("El NFC está apagado. Actívalo para compartir y grabar etiquetas.", ERR));
            add(button("Abrir ajustes de NFC", true, v -> startActivity(new Intent(Settings.ACTION_NFC_SETTINGS))));
            gap(12);
        }
        switch (tab) {
            case "tags": renderTags(); break;
            case "screen": renderScreen(); break;
            case "profile": renderProfile(); break;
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
        add(button("Compartir enlace (WhatsApp, correo…)", false, v -> {
            Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Mi tarjeta digital: " + profile.url);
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
        int size = profile.message(writeWhich).toByteArray().length;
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
        c.drawBitmap(Qr.make(profile.qrUrl(), Math.round(qs)), qx, qy, null);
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
