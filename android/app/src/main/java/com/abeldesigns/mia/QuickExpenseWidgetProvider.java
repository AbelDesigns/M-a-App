package com.abeldesigns.mia;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Android Home-Screen Widget showing current free balance and 1-tap shortcuts
 * to log an expense without launching the full Mía app.
 */
public class QuickExpenseWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        MiaStorageHelper.BudgetSummary summary = MiaStorageHelper.readBudgetSummary(context);
        for (int widgetId : appWidgetIds) {
            renderWidget(context, appWidgetManager, widgetId, summary);
        }
    }

    private static void renderWidget(
            Context context,
            AppWidgetManager manager,
            int widgetId,
            MiaStorageHelper.BudgetSummary summary
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quick_expense);

        double freeSafe = Math.max(0, summary.freeRemaining);
        if (summary.showInBs && summary.exchangeRate > 0) {
            double freeBs = MiaStorageHelper.roundMoney(freeSafe * summary.exchangeRate);
            views.setTextViewText(R.id.widget_quick_balance, MiaStorageHelper.formatBs(freeBs));
            views.setTextViewText(
                    R.id.widget_quick_balance_sub,
                    "≈ " + MiaStorageHelper.formatUsd(freeSafe)
            );
            views.setViewVisibility(R.id.widget_quick_balance_sub, View.VISIBLE);
        } else {
            views.setTextViewText(R.id.widget_quick_balance, MiaStorageHelper.formatUsd(freeSafe));
            if (summary.exchangeRate > 0) {
                double freeBs = MiaStorageHelper.roundMoney(freeSafe * summary.exchangeRate);
                views.setTextViewText(
                        R.id.widget_quick_balance_sub,
                        "≈ " + MiaStorageHelper.formatBs(freeBs)
                );
                views.setViewVisibility(R.id.widget_quick_balance_sub, View.VISIBLE);
            } else {
                views.setViewVisibility(R.id.widget_quick_balance_sub, View.GONE);
            }
        }

        // Tap balance area -> open full Mía app
        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAppPending = PendingIntent.getActivity(
                context,
                2001,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_quick_balance_box, openAppPending);

        // Tap "+ Anotar" or shortcuts -> open lightweight floating dialog (no WebView launch!)
        views.setOnClickPendingIntent(
                R.id.widget_quick_add_btn,
                createQuickDialogIntent(context, 2010, "")
        );
        views.setOnClickPendingIntent(
                R.id.widget_shortcut_cafe,
                createQuickDialogIntent(context, 2011, "Café")
        );
        views.setOnClickPendingIntent(
                R.id.widget_shortcut_comida,
                createQuickDialogIntent(context, 2012, "Comida")
        );
        views.setOnClickPendingIntent(
                R.id.widget_shortcut_pasaje,
                createQuickDialogIntent(context, 2013, "Pasaje")
        );
        views.setOnClickPendingIntent(
                R.id.widget_shortcut_mercado,
                createQuickDialogIntent(context, 2014, "Mercado")
        );

        manager.updateAppWidget(widgetId, views);
    }

    private static PendingIntent createQuickDialogIntent(
            Context context,
            int requestCode,
            String presetDescription
    ) {
        Intent intent = new Intent(context, QuickExpenseDialogActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(QuickExpenseDialogActivity.EXTRA_PRESET_DESC, presetDescription);
        return PendingIntent.getActivity(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
