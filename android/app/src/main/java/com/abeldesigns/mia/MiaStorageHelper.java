package com.abeldesigns.mia;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.UUID;

/**
 * Shared native Android bridge that reads/writes directly to Capacitor's
 * SharedPreferences ("CapacitorStorage") so home-screen widgets stay 100%
 * synchronized with the React app without launching the WebView.
 */
public final class MiaStorageHelper {
    public static final String PREFS_GROUP = "CapacitorStorage";
    public static final String STATE_KEY = "sobreclaro_state_v2";
    public static final String RATES_KEY = "mia_live_rates_v1";

    private MiaStorageHelper() {}

    public static class RatesData {
        public double bcv;
        public double bcvEuro;
        public double binance;
        public String fetchedAt;
    }

    public static class BudgetSummary {
        public double freeRemaining;
        public double exchangeRate;
        public String exchangeRateSource;
        public boolean showInBs;
    }

    public static SharedPreferences getPrefs(Context context) {
        return context.getSharedPreferences(PREFS_GROUP, Context.MODE_PRIVATE);
    }

    public static RatesData readCachedRates(Context context) {
        RatesData data = new RatesData();
        String raw = getPrefs(context).getString(RATES_KEY, null);
        if (raw == null || raw.isEmpty()) {
            return data;
        }
        try {
            JSONObject obj = new JSONObject(raw);
            data.bcv = optPositiveDouble(obj, "bcv");
            data.bcvEuro = optPositiveDouble(obj, "bcvEuro");
            data.binance = optPositiveDouble(obj, "binance");
            data.fetchedAt = obj.optString("fetchedAt", "");
        } catch (Exception ignored) {
            // Return empty rates safely
        }
        return data;
    }

    public static RatesData fetchAndCacheLiveRates(Context context) {
        RatesData cached = readCachedRates(context);
        double bcv = 0;
        double paraleloFallback = 0;
        double bcvEuro = 0;
        double binance = 0;

        // 1. DolarApi USD (oficial BCV + paralelo fallback)
        try {
            String body = httpGet("https://ve.dolarapi.com/v1/dolares");
            JSONArray arr = new JSONArray(body);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                String fuente = item.optString("fuente", "");
                double val = optPositiveDouble(item, "promedio");
                if (val <= 0) val = optPositiveDouble(item, "venta");
                if ("oficial".equalsIgnoreCase(fuente) && val > 0) {
                    bcv = roundMoney(val);
                } else if ("paralelo".equalsIgnoreCase(fuente) && val > 0) {
                    paraleloFallback = roundMoney(val);
                }
            }
        } catch (Exception ignored) {
            // Keep cached/fallback
        }

        // 2. DolarApi Euro BCV
        try {
            String body = httpGet("https://ve.dolarapi.com/v1/euros/oficial");
            JSONObject item = new JSONObject(body);
            double val = optPositiveDouble(item, "promedio");
            if (val <= 0) val = optPositiveDouble(item, "venta");
            if (val > 0) {
                bcvEuro = roundMoney(val);
            }
        } catch (Exception ignored) {
            // Keep cached
        }

        // 3. CriptoYa Binance P2P USDT/VES
        try {
            String body = httpGet("https://criptoya.com/api/binancep2p/usdt/ves/1");
            JSONObject item = new JSONObject(body);
            double ask = optPositiveDouble(item, "totalAsk");
            if (ask <= 0) ask = optPositiveDouble(item, "ask");
            double bid = optPositiveDouble(item, "totalBid");
            if (bid <= 0) bid = optPositiveDouble(item, "bid");
            if (ask > 0 && bid > 0) {
                binance = roundMoney((ask + bid) / 2.0);
            } else if (ask > 0) {
                binance = roundMoney(ask);
            } else if (bid > 0) {
                binance = roundMoney(bid);
            }
        } catch (Exception ignored) {
            // Fallback below
        }

        if (binance <= 0 && paraleloFallback > 0) {
            binance = paraleloFallback;
        }

        boolean anyFresh = bcv > 0 || bcvEuro > 0 || binance > 0;
        if (!anyFresh) {
            return cached;
        }

        RatesData merged = new RatesData();
        merged.bcv = bcv > 0 ? bcv : cached.bcv;
        merged.bcvEuro = bcvEuro > 0 ? bcvEuro : cached.bcvEuro;
        merged.binance = binance > 0 ? binance : cached.binance;
        merged.fetchedAt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
                .format(new Date());

        try {
            JSONObject out = new JSONObject();
            if (merged.bcv > 0) out.put("bcv", merged.bcv);
            if (merged.bcvEuro > 0) out.put("bcvEuro", merged.bcvEuro);
            if (merged.binance > 0) out.put("binance", merged.binance);
            out.put("fetchedAt", merged.fetchedAt);
            getPrefs(context).edit().putString(RATES_KEY, out.toString()).apply();
        } catch (Exception ignored) {
            // Ignore write errors
        }

        return merged;
    }

    public static BudgetSummary readBudgetSummary(Context context) {
        BudgetSummary summary = new BudgetSummary();
        summary.exchangeRateSource = "custom";
        String raw = getPrefs(context).getString(STATE_KEY, null);
        if (raw == null || raw.isEmpty()) {
            return summary;
        }
        try {
            JSONObject state = new JSONObject(raw);
            double totalMoney = Math.max(0, state.optDouble("totalMoney", 0));
            double savingsTarget = Math.max(0, state.optDouble("savingsTarget", 0));

            double recurringTotal = 0;
            JSONObject features = state.optJSONObject("features");
            boolean recurringEnabled = features != null && features.optBoolean("recurringExpenses", false);
            if (recurringEnabled) {
                JSONArray recurring = state.optJSONArray("recurringExpenses");
                if (recurring != null) {
                    for (int i = 0; i < recurring.length(); i++) {
                        JSONObject item = recurring.optJSONObject(i);
                        if (item != null) {
                            double amt = item.optDouble("amount", 0);
                            if (!Double.isNaN(amt) && !Double.isInfinite(amt) && amt > 0) {
                                recurringTotal += amt;
                            }
                        }
                    }
                }
            }

            double spendable = totalMoney - recurringTotal - savingsTarget;

            String currentMonth = new SimpleDateFormat("yyyy-MM", Locale.US).format(new Date());
            String activeMonth = state.optString("activeMonth", "");
            if (activeMonth == null || activeMonth.length() != 7) {
                activeMonth = currentMonth;
            }

            double totalSpent = 0;
            JSONArray expenses = state.optJSONArray("expenses");
            if (expenses != null) {
                for (int i = 0; i < expenses.length(); i++) {
                    JSONObject exp = expenses.optJSONObject(i);
                    if (exp != null) {
                        String expDate = exp.optString("date", "");
                        if (!expDate.startsWith(activeMonth)) continue;
                        double amt = exp.optDouble("amount", 0);
                        if (!Double.isNaN(amt) && !Double.isInfinite(amt) && amt > 0) {
                            totalSpent += amt;
                        }
                    }
                }
            }

            summary.freeRemaining = roundMoney(spendable - totalSpent);
            double rate = state.optDouble("exchangeRate", 0);
            summary.exchangeRate = (!Double.isNaN(rate) && !Double.isInfinite(rate) && rate > 0)
                    ? roundMoney(rate)
                    : 0;
            summary.exchangeRateSource = state.optString("exchangeRateSource", "custom");
            summary.showInBs = summary.exchangeRate > 0
                    && "bs".equals(state.optString("displayCurrency", "usd"));
        } catch (Exception ignored) {
            // Keep safe defaults
        }
        return summary;
    }

    public static boolean addExpenseDirectly(
            Context context,
            String description,
            double amountUsd,
            double amountBs,
            double rateUsed,
            String rateSource
    ) {
        double safeUsd = roundMoney(amountUsd);
        if (safeUsd <= 0 || description == null || description.trim().isEmpty()) {
            return false;
        }

        try {
            SharedPreferences prefs = getPrefs(context);
            String raw = prefs.getString(STATE_KEY, null);
            JSONObject state;
            if (raw != null && !raw.isEmpty()) {
                state = new JSONObject(raw);
            } else {
                state = new JSONObject();
                state.put("onboardingComplete", true);
                state.put("tourCompleted", true);
                state.put("userName", "");
                state.put("activeMonth", new SimpleDateFormat("yyyy-MM", Locale.US).format(new Date()));
                state.put("totalMoney", 240);
                state.put("savingsTarget", 48);
                state.put("previousSavings", 0);
                state.put("exchangeRate", rateUsed > 0 ? roundMoney(rateUsed) : 0);
                state.put("exchangeRateSource", rateSource != null ? rateSource : "custom");
                state.put("displayCurrency", "usd");
                state.put("expenses", new JSONArray());
                state.put("zeroSpendDates", new JSONArray());
                state.put("darkMode", false);
            }

            Date now = new Date();
            String todayDate = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now);
            String timeStr = new SimpleDateFormat("HH:mm", Locale.US).format(now);

            JSONObject expense = new JSONObject();
            expense.put("id", "exp-" + System.currentTimeMillis() + "-"
                    + UUID.randomUUID().toString().substring(0, 4));
            expense.put("date", todayDate);
            expense.put("time", timeStr);
            expense.put("description", description.trim());
            expense.put("amount", safeUsd);
            if (amountBs > 0 && rateUsed > 0) {
                expense.put("amountBs", roundMoney(amountBs));
                expense.put("rateUsed", roundMoney(rateUsed));
                if (rateSource != null && !rateSource.isEmpty()) {
                    expense.put("rateSource", rateSource);
                }
                // Only initialize exchangeRate if user did not have a fixed rate configured yet
                if (state.optDouble("exchangeRate", 0) <= 0) {
                    state.put("exchangeRate", roundMoney(rateUsed));
                    if (rateSource != null && !rateSource.isEmpty()) {
                        state.put("exchangeRateSource", rateSource);
                    }
                }
            }

            JSONArray expenses = state.optJSONArray("expenses");
            if (expenses == null) {
                expenses = new JSONArray();
                state.put("expenses", expenses);
            }
            expenses.put(expense);

            // Remove today from zeroSpendDates if present
            JSONArray zeroDates = state.optJSONArray("zeroSpendDates");
            if (zeroDates != null) {
                JSONArray filtered = new JSONArray();
                for (int i = 0; i < zeroDates.length(); i++) {
                    String d = zeroDates.optString(i, "");
                    if (!todayDate.equals(d) && !d.isEmpty()) {
                        filtered.put(d);
                    }
                }
                state.put("zeroSpendDates", filtered);
            }

            prefs.edit().putString(STATE_KEY, state.toString()).apply();
            notifyAllWidgets(context);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public static void notifyAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);

        int[] ratesIds = manager.getAppWidgetIds(
                new ComponentName(context, RatesWidgetProvider.class));
        if (ratesIds != null && ratesIds.length > 0) {
            Intent intent = new Intent(context, RatesWidgetProvider.class);
            intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ratesIds);
            context.sendBroadcast(intent);
        }

        int[] quickIds = manager.getAppWidgetIds(
                new ComponentName(context, QuickExpenseWidgetProvider.class));
        if (quickIds != null && quickIds.length > 0) {
            Intent intent = new Intent(context, QuickExpenseWidgetProvider.class);
            intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, quickIds);
            context.sendBroadcast(intent);
        }
    }

    public static double roundMoney(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return 0;
        return Math.round(value * 100.0) / 100.0;
    }

    public static String formatUsd(double amount) {
        double safe = roundMoney(amount);
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.US);
        DecimalFormat df = new DecimalFormat("#,##0.00", symbols);
        if (safe < 0) {
            return "-$" + df.format(Math.abs(safe));
        }
        return "$" + df.format(safe);
    }

    public static String formatRateEs(double rate) {
        if (rate <= 0) return "--";
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(new Locale("es", "VE"));
        symbols.setGroupingSeparator('.');
        symbols.setDecimalSeparator(',');
        DecimalFormat df = new DecimalFormat("#,##0.00", symbols);
        return df.format(roundMoney(rate));
    }

    public static String formatBs(double bsAmount) {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(new Locale("es", "VE"));
        symbols.setGroupingSeparator('.');
        symbols.setDecimalSeparator(',');
        DecimalFormat df = new DecimalFormat("#,##0.00", symbols);
        if (bsAmount < 0) {
            return "-Bs. " + df.format(Math.abs(roundMoney(bsAmount)));
        }
        return "Bs. " + df.format(roundMoney(bsAmount));
    }

    private static double optPositiveDouble(JSONObject obj, String key) {
        if (!obj.has(key) || obj.isNull(key)) return 0;
        double v = obj.optDouble(key, 0);
        return (!Double.isNaN(v) && !Double.isInfinite(v) && v > 0) ? v : 0;
    }

    private static String httpGet(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(7000);
        conn.setReadTimeout(7000);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("User-Agent", "MiaFinanceApp/1.0");
        try {
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                throw new RuntimeException("HTTP " + code);
            }
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
            reader.close();
            return sb.toString();
        } finally {
            conn.disconnect();
        }
    }
}
