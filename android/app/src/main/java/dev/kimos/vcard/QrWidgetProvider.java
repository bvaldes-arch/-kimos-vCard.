package dev.kimos.vcard;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Widget de inicio (y de pantalla de bloqueo donde Android lo permite) con tu QR. */
public class QrWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static RemoteViews views(Context c) {
        Profile p = Profile.load(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_qr);
        v.setImageViewBitmap(R.id.widget_qr, Qr.make(p.qrUrl(), 480));
        v.setTextViewText(R.id.widget_name, p.name);
        Intent open = new Intent(c, MainActivity.class).putExtra("tab", "share").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(c, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return v;
    }

    /** Repinta los widgets cuando cambia el perfil. */
    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, QrWidgetProvider.class));
        for (int id : ids) m.updateAppWidget(id, views(c));
    }
}
