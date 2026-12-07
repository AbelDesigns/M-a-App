import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import { ExchangeRateSource, LiveRatesSnapshot } from '../types/budget';
import { formatRateEs, roundMoney } from '../utils/budget';
import { formatRateTimeEs } from '../utils/exchangeRates';
import {
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SCALE,
  TAP_SUBTLE,
} from './MotionPrimitives';

interface ExchangeRateModalProps {
  open: boolean;
  currentRate: number;
  currentSource: ExchangeRateSource;
  liveRates: LiveRatesSnapshot | null;
  loadingRates: boolean;
  fromCache: boolean;
  onRefreshRates: () => void;
  onSelectRate: (rate: number, source: ExchangeRateSource) => void;
  onClearRate: () => void;
  onClose: () => void;
}

interface PresetOption {
  source: Exclude<ExchangeRateSource, 'custom'>;
  title: string;
  subtitle: string;
  badge: string;
  value: number | null;
}

export const ExchangeRateModal: React.FC<ExchangeRateModalProps> = ({
  open,
  currentRate,
  currentSource,
  liveRates,
  loadingRates,
  fromCache,
  onRefreshRates,
  onSelectRate,
  onClearRate,
  onClose,
}) => {
  const [customDraft, setCustomDraft] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const dragControls = useDragControls();

  useEffect(() => {
    if (open) {
      setCustomDraft(
        currentSource === 'custom' && currentRate > 0 ? String(currentRate) : ''
      );
      setCustomError(null);
    }
  }, [open, currentRate, currentSource]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 480) {
      onClose();
    }
  };

  const options: PresetOption[] = [
    {
      source: 'bcv',
      title: 'BCV',
      subtitle: 'Dólar oficial Banco Central',
      badge: 'USD',
      value: liveRates?.bcv ?? null,
    },
    {
      source: 'bcv_euro',
      title: 'BCV Euro',
      subtitle: 'Euro oficial Banco Central',
      badge: 'EUR',
      value: liveRates?.bcvEuro ?? null,
    },
    {
      source: 'binance',
      title: 'Binance',
      subtitle: 'Referencia USDT P2P',
      badge: 'USDT',
      value: liveRates?.binance ?? null,
    },
  ];

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customDraft.trim().replace(',', '.');
    if (!cleaned) {
      setCustomError('Escribe una tasa en bolívares (ej: 950).');
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1_000_000_000) {
      setCustomError('Escribe un número válido mayor a cero.');
      return;
    }
    setCustomError(null);
    onSelectRate(roundMoney(parsed), 'custom');
    onClose();
  };

  const updatedTime = liveRates?.fetchedAt
    ? formatRateTimeEs(liveRates.fetchedAt)
    : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="exchange-rate-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_FLUID }}
          onClick={onClose}
          className="fixed sm:absolute inset-0 z-[60] flex items-end justify-center bg-[#230E24]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rate-modal-title"
        >
          <motion.div
            key="exchange-rate-modal-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.2, ease: EASE_FLUID } }}
            transition={SPRING_SMOOTH}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#211A24] rounded-t-[32px] px-5 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] space-y-4 border-t border-[#EFE4EE] dark:border-[#362B3C] shadow-2xl"
          >
            {/* Drag handle */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="py-1 -mt-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div
                aria-hidden="true"
                className="w-10 h-1.5 rounded-full bg-[#E3D6E2] dark:bg-[#43354A] mx-auto"
              />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2
                  id="rate-modal-title"
                  className="font-display text-xl font-bold text-[#350D36] dark:text-[#F6EFF6]"
                >
                  Tasa del día
                </h2>
                <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                  {loadingRates
                    ? 'Actualizando tasas en vivo...'
                    : liveRates
                      ? fromCache
                        ? `Última tasa guardada${updatedTime ? ` · ${updatedTime}` : ''}`
                        : `Actualizado${updatedTime ? ` · ${updatedTime}` : ''}`
                      : 'Sin conexión · Puedes escribir tu propia tasa'}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  type="button"
                  onClick={onRefreshRates}
                  disabled={loadingRates}
                  whileHover={{ scale: 1.05 }}
                  whileTap={TAP_ICON}
                  transition={SPRING_SNAPPY}
                  aria-label="Actualizar tasas"
                  className="w-10 h-10 rounded-full bg-[#FAF0FA] hover:bg-[#F4E0F4] dark:bg-[#2D2432] dark:hover:bg-[#392D40] text-[#6B336A] dark:text-[#F2A8EE] inline-flex items-center justify-center cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loadingRates ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </motion.button>
                <motion.button
                  type="button"
                  onClick={onClose}
                  whileHover={{ scale: 1.05 }}
                  whileTap={TAP_ICON}
                  transition={SPRING_SNAPPY}
                  aria-label="Cerrar selector de tasa"
                  className="w-10 h-10 rounded-full bg-[#F7F1F6] hover:bg-[#EFE4EE] dark:bg-[#2D2432] dark:hover:bg-[#382D3F] text-[#6B546C] dark:text-[#C5B4C6] inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </motion.button>
              </div>
            </div>

            {/* Live Rate Cards: BCV, BCV Euro, Binance */}
            <div className="space-y-2.5">
              {options.map((opt) => {
                const isSelected =
                  currentRate > 0 && currentSource === opt.source;
                const disabled = !opt.value;

                return (
                  <motion.button
                    key={opt.source}
                    type="button"
                    disabled={disabled}
                    whileHover={disabled ? undefined : { scale: 1.01 }}
                    whileTap={disabled ? undefined : TAP_SUBTLE}
                    transition={SPRING_SNAPPY}
                    onClick={() => {
                      if (!opt.value) return;
                      onSelectRate(opt.value, opt.source);
                      onClose();
                    }}
                    className={`w-full text-left rounded-[22px] p-4 border flex items-center justify-between gap-3 transition-colors ${
                      disabled
                        ? 'opacity-60 cursor-not-allowed bg-[#FAF7F9] dark:bg-[#1A141D] border-[#EFE6EE] dark:border-[#2E2434]'
                        : isSelected
                          ? 'bg-[#FCF2FB] dark:bg-[#301F35] border-[#EE9AF0] dark:border-[#D47CD6] cursor-pointer'
                          : 'bg-[#FAF6F9] hover:bg-[#FCF2FB] dark:bg-[#19131C] dark:hover:bg-[#261C2B] border-[#EFE6EE] dark:border-[#322737] cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-bold text-[#350D36] dark:text-[#F8F0F8]">
                          {opt.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-[#2B2030] text-[#7A447B] dark:text-[#E7BCE8] border border-[#EFE4EE] dark:border-[#3D2E44]">
                          {opt.badge}
                        </span>
                      </div>
                      <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC]">
                        {opt.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {opt.value ? (
                        <span className="font-display text-lg font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8]">
                          Bs. {formatRateEs(opt.value)}
                        </span>
                      ) : loadingRates ? (
                        <span className="h-5 w-20 rounded-full bg-[#EFE4EE] dark:bg-[#2E2434] animate-pulse inline-block" />
                      ) : (
                        <span className="text-xs font-medium text-[#9B839C]">
                          No disponible
                        </span>
                      )}

                      {isSelected && (
                        <span className="w-6 h-6 rounded-full bg-[#F5A8F1] text-[#350D36] inline-flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Custom Rate Option */}
            <form
              onSubmit={handleApplyCustom}
              className={`rounded-[22px] p-4 border space-y-3 transition-colors ${
                currentRate > 0 && currentSource === 'custom'
                  ? 'bg-[#FCF2FB] dark:bg-[#301F35] border-[#EE9AF0] dark:border-[#D47CD6]'
                  : 'bg-[#FAF6F9] dark:bg-[#19131C] border-[#EFE6EE] dark:border-[#322737]'
              }`}
              noValidate
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="custom-rate-modal-input"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#350D36] dark:text-[#F8F0F8]"
                >
                  <SlidersHorizontal
                    className="w-4 h-4 text-[#8E388B] dark:text-[#F5A8F1]"
                    aria-hidden="true"
                  />
                  <span>Tasa personalizada</span>
                </label>
                {currentRate > 0 && currentSource === 'custom' && (
                  <span className="text-[11px] font-bold text-[#8E388B] dark:text-[#F5A8F1] tabular-nums">
                    Activa: Bs. {formatRateEs(currentRate)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-2xl bg-white dark:bg-[#211A24] border border-[#EDE2EC] dark:border-[#3A2E40] focus-within:border-[#EE9AF0] transition-colors">
                  <span className="text-xs font-bold text-[#8E6F8F] dark:text-[#B9A4BA]">
                    Bs.
                  </span>
                  <input
                    id="custom-rate-modal-input"
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="done"
                    value={customDraft}
                    onChange={(e) => {
                      setCustomDraft(e.target.value);
                      setCustomError(null);
                    }}
                    placeholder="Ej: 950.00"
                    className="w-full bg-transparent text-base font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] placeholder:text-[#B9A4BA] dark:placeholder:text-[#5C4B60] focus:outline-none"
                  />
                </div>
                <motion.button
                  type="submit"
                  whileTap={TAP_SCALE}
                  transition={SPRING_SNAPPY}
                  className="min-h-[44px] px-4 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Usar
                </motion.button>
              </div>

              <FeedbackBanner
                message={customError}
                role="alert"
                className="text-xs font-medium text-[#8C4D16] dark:text-[#F0C086]"
              />
            </form>

            {currentRate > 0 && (
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => {
                  onClearRate();
                  onClose();
                }}
                className="w-full min-h-[38px] text-xs font-semibold text-[#7A617B] hover:text-[#8C4D16] dark:text-[#BBA7BC] dark:hover:text-[#F0C086] cursor-pointer transition-colors"
              >
                Ver solo en dólares (quitar tasa)
              </motion.button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
