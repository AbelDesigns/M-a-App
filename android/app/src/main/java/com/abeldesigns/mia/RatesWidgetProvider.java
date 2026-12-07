package com.abeldesigns.mia;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Compact 4x1 Android Home-Screen Widget showing live BCV, BCV Euro, and Binance P2P rates.
 */
public class RatesWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_REFRESH_RATES = "com.abeldesigns.mia.ACTION_REFRESH_RATES";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        MiaStorageHelper.RatesData cached = MiaStorageHelper.readCachedRates(context);
        for (int widgetId : appWidgetIds) {
            renderWidget(context, appWidgetManager, widgetId, cached, false);
        }

        final PendingResult pending = goAsync();
        EXECUTOR.execute(() -> {
            try {
                MiaStorageHelper.RatesData fresh = MiaStorageHelper.fetchAndCacheLiveRates(context);
                for (int widgetId : appWidgetIds) {
                    renderWidget(context, appWidgetManager, widgetId, fresh, false);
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
                renderWidget(context, manager, id, cached, true);
            }

            final PendingResult pending = goAsync();
            EXECUTOR.execute(() -> {
                try {
                    MiaStorageHelper.RatesData fresh = MiaStorageHelper.fetchAndCacheLiveRates(context);
                    for (int id : ids) {
                        renderWidget(context, manager, id, fresh, false);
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
            boolean isLoading
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_rates);

        views.setTextViewText(
                R.id.widget_rate_bcv,
                rates.bcv > 0 ? MiaStorageHelper.formatRateEs(rates.bcv) : "--"
        );
        views.setTextViewText(
                R.id.widget_rate_euro,
                rates.bcvEuro > 0 ? MiaStorageHelper.formatRateEs(rates.bcvEuro) : "--"
        );
        views.setTextViewText(
                R.id.widget_rate_binance,
                rates.binance > 0 ? MiaStorageHelper.formatRateEs(rates.binance) : "--"
        );
        views.setTextViewText(
                R.id.widget_rates_refresh_btn,
                isLoading ? "…" : "↻"
        );

        Intent refreshIntent = new Intent(context, RatesWidgetProvider.class);
        refreshIntent.setAction(ACTION_REFRESH_RATES);
        PendingIntent refreshPending = PendingIntent.getBroadcast(
                context,
                1001,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_rates_refresh_btn, refreshPending);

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
