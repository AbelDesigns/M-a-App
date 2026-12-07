package com.abeldesigns.mia;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Android Home-Screen Widget showing live BCV, BCV Euro, and Binance P2P rates.
 */
public class RatesWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_REFRESH_RATES = "com.abeldesigns.mia.ACTION_REFRESH_RATES";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        MiaStorageHelper.RatesData cached = MiaStorageHelper.readCachedRates(context);
        for (int widgetId : appWidgetIds) {
            renderWidget(context, appWidgetManager, widgetId, cached, null);
        }

        // Refresh live rates in background whenever system updates widget
        final PendingResult pending = goAsync();
        EXECUTOR.execute(() -> {
            try {
                MiaStorageHelper.RatesData fresh = MiaStorageHelper.fetchAndCacheLiveRates(context);
                String timeLabel = "Actualizado · "
                        + new SimpleDateFormat("h:mm a", new Locale("es", "VE")).format(new Date());
                for (int widgetId : appWidgetIds) {
                    renderWidget(context, appWidgetManager, widgetId, fresh, timeLabel);
                }
            } finally {
                pending.finish();
            }
        });
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_REFRESH_RATES.equals(intent.getAction())) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, RatesWidgetProvider.class));
            if (ids == null || ids.length == 0) return;

            MiaStorageHelper.RatesData cached = MiaStorageHelper.readCachedRates(context);
            for (int id : ids) {
                renderWidget(context, manager, id, cached, "Actualizando tasas...");
            }

            final PendingResult pending = goAsync();
            EXECUTOR.execute(() -> {
                try {
                    MiaStorageHelper.RatesData fresh = MiaStorageHelper.fetchAndCacheLiveRates(context);
                    String timeLabel = "Actualizado · "
                            + new SimpleDateFormat("h:mm a", new Locale("es", "VE")).format(new Date());
                    for (int id : ids) {
                        renderWidget(context, manager, id, fresh, timeLabel);
                    }
                } finally {
                    pending.finish();
                }
            });
        }
    }

    private static void renderWidget(
            Context context,
            AppWidgetManager manager,
            int widgetId,
            MiaStorageHelper.RatesData rates,
            String statusOverride
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_rates);

        views.setTextViewText(
                R.id.widget_rate_bcv,
                rates.bcv > 0 ? "Bs. " + MiaStorageHelper.formatRateEs(rates.bcv) : "--"
        );
        views.setTextViewText(
                R.id.widget_rate_euro,
                rates.bcvEuro > 0 ? "Bs. " + MiaStorageHelper.formatRateEs(rates.bcvEuro) : "--"
        );
        views.setTextViewText(
                R.id.widget_rate_binance,
                rates.binance > 0 ? "Bs. " + MiaStorageHelper.formatRateEs(rates.binance) : "--"
        );

        if (statusOverride != null) {
            views.setTextViewText(R.id.widget_rates_status, statusOverride);
        } else if (rates.bcv > 0 || rates.bcvEuro > 0 || rates.binance > 0) {
            views.setTextViewText(R.id.widget_rates_status, "Toca ↻ para actualizar");
        } else {
            views.setTextViewText(R.id.widget_rates_status, "Sin conexión · Toca ↻");
        }

        // Tap refresh button -> refresh rates in background without opening app
        Intent refreshIntent = new Intent(context, RatesWidgetProvider.class);
        refreshIntent.setAction(ACTION_REFRESH_RATES);
        PendingIntent refreshPending = PendingIntent.getBroadcast(
                context,
                1001,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_rates_refresh_btn, refreshPending);

        // Tap card -> open Mía app
        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAppPending = PendingIntent.getActivity(
                context,
                1002,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_rates_root, openAppPending);

        manager.updateAppWidget(widgetId, views);
    }
}
