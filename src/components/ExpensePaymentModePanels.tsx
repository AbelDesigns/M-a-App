import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { ExchangeRateSource, LiveRatesSnapshot } from '../types/budget';
import { formatBsRaw, formatMoney, formatRateEs } from '../utils/budget';
import { CollapsiblePanel, SPRING_SNAPPY, TAP_SCALE } from './MotionPrimitives';

export type ExpensePaymentMode = 'usd' | 'bs' | 'usd_other_rate' | 'p2p';

interface MerchantRatePill {
  source: Exclude<ExchangeRateSource, 'custom'>;
  label: string;
  value: number | null;
}

interface ExpensePaymentModePanelsProps {
  paymentMode: ExpensePaymentMode;
  validTyped: number;
  baseRate: number;
  baseSourceLabel: string;
  effectiveBsRate: number;
  historicalBsRate: number | null;
  bsToUsdPreview: number | null;
  usdToBsPreview: string | null;
  chargeSource: ExchangeRateSource;
  chargeSourceLabel: string;
  effectiveChargeRate: number;
  customChargeRateDraft: string;
  merchantRatePills: readonly MerchantRatePill[];
  crossRatePreview: { amountUsdBase: number; amountBs: number } | null;
  liveRates: LiveRatesSnapshot | null;
  p2pRateInput: string;
  p2pBsPreview: number;
  onSelectChargeSource: (source: ExchangeRateSource) => void;
  onChangeCustomChargeRate: (value: string) => void;
  onChangeP2pRate: (value: string) => void;
  onClearHistoricalBsRate: () => void;
  onOpenRateModal?: () => void;
}

export const ExpensePaymentModePanels: React.FC<ExpensePaymentModePanelsProps> = ({
  paymentMode,
  validTyped,
  baseRate,
  baseSourceLabel,
  effectiveBsRate,
  historicalBsRate,
  bsToUsdPreview,
  usdToBsPreview,
  chargeSource,
  chargeSourceLabel,
  effectiveChargeRate,
  customChargeRateDraft,
  merchantRatePills,
  crossRatePreview,
  liveRates,
  p2pRateInput,
  p2pBsPreview,
  onSelectChargeSource,
  onChangeCustomChargeRate,
  onChangeP2pRate,
  onClearHistoricalBsRate,
  onOpenRateModal,
}) => (
  <>
    {paymentMode === 'usd' && usdToBsPreview && (
      <p
        data-testid="sheet-bs-preview"
        className="text-xs font-semibold tabular-nums text-[#7A447B] dark:text-[#E5B8E6] px-1"
      >
        ≈ {usdToBsPreview} a tu tasa {baseSourceLabel} ({formatRateEs(baseRate)})
      </p>
    )}

    <CollapsiblePanel open={paymentMode === 'bs'}>
      <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#59345A] dark:text-[#DECADE]">
            {historicalBsRate
              ? 'Tasa original de este gasto'
              : `Se calcula con tu tasa fija (${baseSourceLabel})`}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {effectiveBsRate > 0 && (
              <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
                Bs. {formatRateEs(effectiveBsRate)}
              </span>
            )}
            {onOpenRateModal && (
              <button
                type="button"
                onClick={() => {
                  onClearHistoricalBsRate();
                  onOpenRateModal();
                }}
                className="text-[11px] font-semibold text-[#8E388B] dark:text-[#F2A8EE] hover:underline cursor-pointer"
              >
                {effectiveBsRate > 0 ? 'Cambiar' : 'Elegir'}
              </button>
            )}
          </div>
        </div>

        {bsToUsdPreview !== null && bsToUsdPreview > 0 ? (
          <div
            data-testid="sheet-usd-preview"
            className="pt-1.5 border-t border-[#EED8ED] dark:border-[#3E2C44] space-y-1 tabular-nums"
          >
            <div className="flex items-center justify-between gap-2 text-[#6B546C] dark:text-[#C5B4C6]">
              <span>Pagaste en bolívares</span>
              <strong className="text-[#350D36] dark:text-white">
                {formatBsRaw(validTyped)}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-[#350D36] dark:text-[#FDF7FD] font-bold">
              <span>Sale de tu saldo ($)</span>
              <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                -{formatMoney(bsToUsdPreview)}
              </span>
            </div>
          </div>
        ) : effectiveBsRate <= 0 ? (
          <p className="font-medium text-[#8C4D16] dark:text-[#F0C086]">
            Elige primero tu tasa fija para saber cuántos $ descontar.
          </p>
        ) : (
          <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
            Escribe el monto del Pago Móvil o punto y Mía descuenta el equivalente exacto de tu saldo.
          </p>
        )}
      </div>
    </CollapsiblePanel>

    <CollapsiblePanel open={paymentMode === 'usd_other_rate'}>
      <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3.5 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#59345A] dark:text-[#DECADE]">
            ¿A qué tasa te cobraron este gasto?
          </span>
          {effectiveChargeRate > 0 && (
            <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F5A8F1]">
              Bs. {formatRateEs(effectiveChargeRate)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {merchantRatePills.map((pill) => {
            const isSelected = chargeSource === pill.source && Boolean(pill.value);
            return (
              <motion.button
                key={pill.source}
                type="button"
                disabled={!pill.value}
                whileTap={pill.value ? TAP_SCALE : undefined}
                transition={SPRING_SNAPPY}
                onClick={() => onSelectChargeSource(pill.source)}
                className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                  !pill.value
                    ? 'opacity-45 cursor-not-allowed bg-white/60 dark:bg-[#1E1622] text-[#8C778D]'
                    : isSelected
                      ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] cursor-pointer'
                      : 'bg-white hover:bg-[#FAF0FA] dark:bg-[#1E1622] dark:hover:bg-[#34263A] text-[#59345A] dark:text-[#DFCAE0] cursor-pointer'
                }`}
              >
                {pill.label}
              </motion.button>
            );
          })}

          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            transition={SPRING_SNAPPY}
            onClick={() => onSelectChargeSource('custom')}
            className={`inline-flex items-center gap-1 min-h-[32px] px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              chargeSource === 'custom'
                ? 'bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36]'
                : 'bg-white hover:bg-[#FAF0FA] dark:bg-[#1E1622] text-[#6B336A] dark:text-[#F2A8EE]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
            <span>Otra</span>
          </motion.button>
        </div>

        <CollapsiblePanel open={chargeSource === 'custom'}>
          <div className="flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#EE9AF0]">
            <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
              Bs.
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={customChargeRateDraft}
              onChange={(e) => onChangeCustomChargeRate(e.target.value)}
              placeholder="Tasa de este cobro (ej: 115)"
              aria-label="Tasa personalizada de este gasto"
              className="w-full bg-transparent text-xs font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
            />
          </div>
        </CollapsiblePanel>

        {crossRatePreview ? (
          <div
            data-testid="sheet-cross-rate-preview"
            className="pt-2 border-t border-[#EED8ED] dark:border-[#3E2C44] space-y-1 tabular-nums"
          >
            <div className="flex items-center justify-between gap-2 text-[#6B546C] dark:text-[#C5B4C6]">
              <span>
                1. Pagaste ({chargeSourceLabel} {formatRateEs(effectiveChargeRate)})
              </span>
              <strong className="text-[#350D36] dark:text-white">
                {formatBsRaw(crossRatePreview.amountBs)}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-[#350D36] dark:text-[#FDF7FD] font-bold">
              <span>
                2. De tu saldo ({baseSourceLabel} {formatRateEs(baseRate)})
              </span>
              <span className="text-[#8E388B] dark:text-[#F5A8F1]">
                -{formatMoney(crossRatePreview.amountUsdBase)}
              </span>
            </div>
          </div>
        ) : baseRate <= 0 ? (
          <div className="flex items-center justify-between gap-2 text-[#8C4D16] dark:text-[#F0C086]">
            <span>Primero elige tu tasa fija para comparar.</span>
            {onOpenRateModal && (
              <button
                type="button"
                onClick={onOpenRateModal}
                className="font-bold underline cursor-pointer shrink-0"
              >
                Elegir
              </button>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
            Solo aplica a este gasto. Tu tasa fija ({baseSourceLabel}) y tus ahorros no cambian.
          </p>
        )}
      </div>
    </CollapsiblePanel>

    <CollapsiblePanel open={paymentMode === 'p2p'}>
      <div className="rounded-2xl bg-[#FCF2FB] dark:bg-[#2B1F2E] p-3.5 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="sheet-p2p-rate-input"
            className="font-semibold text-[#59345A] dark:text-[#DECADE]"
          >
            Tasa del cambio P2P (opcional)
          </label>
          {liveRates?.binance && (
            <button
              type="button"
              onClick={() => onChangeP2pRate(String(liveRates.binance))}
              className="text-[11px] font-bold text-[#8E388B] dark:text-[#F5A8F1] hover:underline cursor-pointer tabular-nums"
            >
              Binance: {formatRateEs(liveRates.binance)}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-white dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#EE9AF0]">
          <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
            Bs.
          </span>
          <input
            id="sheet-p2p-rate-input"
            type="text"
            inputMode="decimal"
            value={p2pRateInput}
            onChange={(e) => onChangeP2pRate(e.target.value)}
            placeholder={
              liveRates?.binance
                ? `Binance (${formatRateEs(liveRates.binance)})`
                : 'Ej: 130.00'
            }
            className="w-full bg-transparent text-xs font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:font-normal placeholder:text-[#A491A5] focus:outline-none"
          />
        </div>

        {p2pBsPreview > 0 ? (
          <p className="text-xs font-semibold tabular-nums text-[#350D36] dark:text-[#FDF7FD]">
            Recibiste en banco:{' '}
            <span className="text-[#8E388B] dark:text-[#F5A8F1]">
              {formatBsRaw(p2pBsPreview)}
            </span>
          </p>
        ) : (
          <p className="text-[11px] text-[#7A617B] dark:text-[#BBA7BC]">
            Quedará etiquetado como <strong>Cambio P2P</strong> con el motivo para que nunca olvides en qué lo usaste.
          </p>
        )}
      </div>
    </CollapsiblePanel>
  </>
);
