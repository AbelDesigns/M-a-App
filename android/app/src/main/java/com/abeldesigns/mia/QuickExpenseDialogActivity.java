package com.abeldesigns.mia;

import android.graphics.Color;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Lightweight translucent floating dialog launched directly from the
 * Home-Screen Quick Expense Widget so users can log expenses in $ or Bs.
 * without opening the full app.
 */
public class QuickExpenseDialogActivity extends AppCompatActivity {
    public static final String EXTRA_PRESET_DESC = "preset_desc";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private boolean isBsMode = false;
    private String selectedRateSource = "bcv";
    private double fallbackCustomRate = 0;
    private MiaStorageHelper.RatesData ratesData = new MiaStorageHelper.RatesData();

    private TextView currencyUsdBtn;
    private TextView currencyBsBtn;
    private TextView amountPrefix;
    private EditText amountInput;
    private EditText descInput;
    private LinearLayout bsRatePanel;
    private TextView rateBcvBtn;
    private TextView rateEuroBtn;
    private TextView rateBinanceBtn;
    private TextView bsPreviewText;
    private TextView errorText;
    private TextView saveBtn;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_quick_expense_dialog);

        MiaStorageHelper.BudgetSummary summary = MiaStorageHelper.readBudgetSummary(this);
        ratesData = MiaStorageHelper.readCachedRates(this);
        fallbackCustomRate = summary.exchangeRate;
        isBsMode = summary.showInBs && summary.exchangeRate > 0;

        if ("bcv_euro".equals(summary.exchangeRateSource) && ratesData.bcvEuro > 0) {
            selectedRateSource = "bcv_euro";
        } else if ("binance".equals(summary.exchangeRateSource) && ratesData.binance > 0) {
            selectedRateSource = "binance";
        } else if (ratesData.bcv > 0) {
            selectedRateSource = "bcv";
        } else if (ratesData.binance > 0) {
            selectedRateSource = "binance";
        } else {
            selectedRateSource = "custom";
        }

        // Bind views
        View backdrop = findViewById(R.id.quick_dialog_backdrop);
        View card = findViewById(R.id.quick_dialog_card);
        TextView closeBtn = findViewById(R.id.quick_dialog_close);
        TextView balanceHint = findViewById(R.id.quick_dialog_balance_hint);

        currencyUsdBtn = findViewById(R.id.quick_currency_usd);
        currencyBsBtn = findViewById(R.id.quick_currency_bs);
        amountPrefix = findViewById(R.id.quick_amount_prefix);
        amountInput = findViewById(R.id.quick_amount_input);
        descInput = findViewById(R.id.quick_desc_input);
        bsRatePanel = findViewById(R.id.quick_bs_rate_panel);
        rateBcvBtn = findViewById(R.id.quick_rate_bcv);
        rateEuroBtn = findViewById(R.id.quick_rate_euro);
        rateBinanceBtn = findViewById(R.id.quick_rate_binance);
        bsPreviewText = findViewById(R.id.quick_bs_preview);
        errorText = findViewById(R.id.quick_error_text);
        saveBtn = findViewById(R.id.quick_save_btn);

        balanceHint.setText("Libre: " + MiaStorageHelper.formatUsd(Math.max(0, summary.freeRemaining)));

        String presetDesc = getIntent() != null ? getIntent().getStringExtra(EXTRA_PRESET_DESC) : "";
        if (presetDesc != null && !presetDesc.isEmpty()) {
            descInput.setText(presetDesc);
        }

        backdrop.setOnClickListener(v -> finish());
        card.setOnClickListener(v -> { /* consume tap inside card */ });
        closeBtn.setOnClickListener(v -> finish());

        currencyUsdBtn.setOnClickListener(v -> {
            isBsMode = false;
            hideError();
            updateCurrencyUi();
        });

        currencyBsBtn.setOnClickListener(v -> {
            isBsMode = true;
            hideError();
            updateCurrencyUi();
            refreshRatesInBackgroundIfNeeded();
        });

        rateBcvBtn.setOnClickListener(v -> {
            if (ratesData.bcv > 0) {
                selectedRateSource = "bcv";
                hideError();
                updateRatePillsUi();
            }
        });

        rateEuroBtn.setOnClickListener(v -> {
            if (ratesData.bcvEuro > 0) {
                selectedRateSource = "bcv_euro";
                hideError();
                updateRatePillsUi();
            }
        });

        rateBinanceBtn.setOnClickListener(v -> {
            if (ratesData.binance > 0) {
                selectedRateSource = "binance";
                hideError();
                updateRatePillsUi();
            }
        });

        amountInput.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
                hideError();
                updateConversionPreview();
            }

            @Override
            public void afterTextChanged(Editable s) {}
        });

        saveBtn.setOnClickListener(v -> handleSave());

        updateCurrencyUi();
        refreshRatesInBackgroundIfNeeded();

        amountInput.requestFocus();
        if (getWindow() != null) {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        }
    }

    private void refreshRatesInBackgroundIfNeeded() {
        if (ratesData.bcv > 0 && ratesData.bcvEuro > 0 && ratesData.binance > 0) {
            return;
        }
        EXECUTOR.execute(() -> {
            MiaStorageHelper.RatesData fresh = MiaStorageHelper.fetchAndCacheLiveRates(this);
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                ratesData = fresh;
                if ("custom".equals(selectedRateSource) && ratesData.bcv > 0 && fallbackCustomRate <= 0) {
                    selectedRateSource = "bcv";
                }
                updateRatePillsUi();
            });
        });
    }

    private double getActiveRate() {
        if ("bcv".equals(selectedRateSource) && ratesData.bcv > 0) return ratesData.bcv;
        if ("bcv_euro".equals(selectedRateSource) && ratesData.bcvEuro > 0) return ratesData.bcvEuro;
        if ("binance".equals(selectedRateSource) && ratesData.binance > 0) return ratesData.binance;
        if (fallbackCustomRate > 0) return fallbackCustomRate;
        if (ratesData.bcv > 0) return ratesData.bcv;
        if (ratesData.binance > 0) return ratesData.binance;
        return 0;
    }

    private void updateCurrencyUi() {
        if (isBsMode) {
            currencyBsBtn.setBackgroundResource(R.drawable.bg_widget_pink_pill);
            currencyBsBtn.setTextColor(Color.parseColor("#350D36"));
            currencyUsdBtn.setBackgroundResource(R.drawable.bg_quick_chip_idle);
            currencyUsdBtn.setTextColor(Color.parseColor("#DFCAE0"));
            amountPrefix.setText("Bs.");
            bsRatePanel.setVisibility(View.VISIBLE);
            updateRatePillsUi();
        } else {
            currencyUsdBtn.setBackgroundResource(R.drawable.bg_widget_pink_pill);
            currencyUsdBtn.setTextColor(Color.parseColor("#350D36"));
            currencyBsBtn.setBackgroundResource(R.drawable.bg_quick_chip_idle);
            currencyBsBtn.setTextColor(Color.parseColor("#DFCAE0"));
            amountPrefix.setText("$");
            bsRatePanel.setVisibility(View.GONE);
            saveBtn.setText("Guardar gasto");
        }
    }

    private void updateRatePillsUi() {
        styleRatePill(rateBcvBtn, "bcv".equals(selectedRateSource) && ratesData.bcv > 0, ratesData.bcv > 0);
        styleRatePill(rateEuroBtn, "bcv_euro".equals(selectedRateSource) && ratesData.bcvEuro > 0, ratesData.bcvEuro > 0);
        styleRatePill(rateBinanceBtn, "binance".equals(selectedRateSource) && ratesData.binance > 0, ratesData.binance > 0);
        updateConversionPreview();
    }

    private void styleRatePill(TextView btn, boolean selected, boolean enabled) {
        btn.setAlpha(enabled ? 1.0f : 0.45f);
        if (selected) {
            btn.setBackgroundResource(R.drawable.bg_widget_pink_pill);
            btn.setTextColor(Color.parseColor("#350D36"));
        } else {
            btn.setBackgroundResource(R.drawable.bg_quick_chip_idle);
            btn.setTextColor(Color.parseColor("#DFCAE0"));
        }
    }

    private void updateConversionPreview() {
        if (!isBsMode) {
            saveBtn.setText("Guardar gasto");
            return;
        }
        double rate = getActiveRate();
        double typed = parseTypedAmount();
        if (rate <= 0) {
            bsPreviewText.setText("Consultando tasas o configura una tasa en Mía...");
            saveBtn.setText("Guardar gasto");
            return;
        }
        String rateText = "Tasa: Bs. " + MiaStorageHelper.formatRateEs(rate);
        if (typed > 0) {
            double usd = MiaStorageHelper.roundMoney(typed / rate);
            bsPreviewText.setText("Se restarán " + MiaStorageHelper.formatUsd(usd) + " · " + rateText);
            saveBtn.setText("Guardar gasto (-" + MiaStorageHelper.formatUsd(usd) + ")");
        } else {
            bsPreviewText.setText(rateText);
            saveBtn.setText("Guardar gasto");
        }
    }

    private double parseTypedAmount() {
        String raw = amountInput.getText().toString().trim().replace(',', '.');
        if (raw.isEmpty()) return 0;
        try {
            double v = Double.parseDouble(raw);
            return (!Double.isNaN(v) && !Double.isInfinite(v) && v > 0) ? v : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private void handleSave() {
        double typed = parseTypedAmount();
        if (typed <= 0) {
            showError("Escribe un monto mayor a cero.");
            return;
        }

        String desc = descInput.getText().toString().trim();
        if (desc.isEmpty()) {
            showError("Escribe en qué gastaste.");
            return;
        }

        double usdAmount = typed;
        double bsAmount = 0;
        double rateUsed = 0;
        String sourceUsed = null;

        if (isBsMode) {
            rateUsed = getActiveRate();
            if (rateUsed <= 0) {
                showError("Aún no hay una tasa disponible. Conéctate o elige una en Mía.");
                return;
            }
            bsAmount = MiaStorageHelper.roundMoney(typed);
            usdAmount = MiaStorageHelper.roundMoney(bsAmount / rateUsed);
            if (usdAmount < 0.01) {
                showError("Ese monto en bolívares es demasiado pequeño al convertirlo a $.");
                return;
            }
            sourceUsed = selectedRateSource;
        }

        boolean ok = MiaStorageHelper.addExpenseDirectly(
                this,
                desc,
                usdAmount,
                bsAmount,
                rateUsed,
                sourceUsed
        );

        if (ok) {
            Toast.makeText(
                    this,
                    "Gasto guardado (-" + MiaStorageHelper.formatUsd(usdAmount) + ")",
                    Toast.LENGTH_SHORT
            ).show();
            finish();
        } else {
            showError("No se pudo guardar el gasto. Intenta de nuevo.");
        }
    }

    private void showError(String msg) {
        errorText.setText(msg);
        errorText.setVisibility(View.VISIBLE);
    }

    private void hideError() {
        errorText.setVisibility(View.GONE);
    }
}
