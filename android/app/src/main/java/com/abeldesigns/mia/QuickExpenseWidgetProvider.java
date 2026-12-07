package com.abeldesigns.mia;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * Compact 4x1 Android Home-Screen Widget showing current free balance and a
 * sleek "+ Gasto" button that opens the floating expense dialog directly.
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
                    R.id.widget_quick_label,
                    "Libre · ≈ " + MiaStorageHelper.formatUsd(freeSafe)
            );
        } else {
            views.setTextViewText(R.id.widget_quick_balance, MiaStorageHelper.formatUsd(freeSafe));
            if (summary.exchangeRate > 0) {
                double freeBs = MiaStorageHelper.roundMoney(freeSafe * summary.exchangeRate);
                views.setTextViewText(
                        R.id.widget_quick_label,
                        "Libre · ≈ " + MiaStorageHelper.formatBs(freeBs)
                );
            } else {
                views.setTextViewText(R.id.widget_quick_label, "Libre para gastar");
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

        // Tap "+ Gasto" -> open lightweight floating dialog (without launching full app)
        Intent dialogIntent = new Intent(context, QuickExpenseDialogActivity.class);
        dialogIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        dialogIntent.putExtra(QuickExpenseDialogActivity.EXTRA_PRESET_DESC, "");
        PendingIntent dialogPending = PendingIntent.getActivity(
                context,
                2010,
                dialogIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_quick_add_btn, dialogPending);

        manager.updateAppWidget(widgetId, views);
    }
}
