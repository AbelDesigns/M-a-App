import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Check,
  ChevronDown,
  Compass,
  HandCoins,
  RefreshCw,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import { OptionalFeatures } from '../types/budget';
import { formatReminderTime12h, type ReminderSyncResult } from '../utils/reminders';
import { MiaMascot } from './MiaMascot';
import {
  CollapsiblePanel,
  EASE_FLUID,
  FeedbackBanner,
  SPRING_SNAPPY,
  TAP_SCALE,
  TAP_SUBTLE,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';

interface GuideViewProps {
  userName: string;
  features: OptionalFeatures;
  reminderEnabled: boolean;
  reminderTime: string;
  onToggleFeature: (key: keyof OptionalFeatures) => void;
  onUpdateUserName: (name: string) => void;
  onUpdateReminder: (enabled: boolean, time: string) => Promise<ReminderSyncResult>;
  onStartGuidedTour: () => void;
  onRestartTutorial: () => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
}

const GUIDE_STEPS = [
  {
    title: 'Define tu dinero y tu ahorro',
    desc: 'Aparta tu ahorro primero. Lo demás queda libre para gastar sin culpa.',
  },
  {
    title: 'Anota gastos con el botón "+"',
    desc: 'En dólares o bolívares en 3 segundos. Si no gastaste, marca "Hoy no gasté nada".',
  },
  {
    title: 'Revisa tu Resumen cuando quieras',
    desc: 'Ve en qué se fue tu dinero y cómo crece tu meta de ahorro.',
  },
];

export const GuideView: React.FC<GuideViewProps> = React.memo(({
  userName,
  features,
  reminderEnabled,
  reminderTime,
  onToggleFeature,
  onUpdateUserName,
  onUpdateReminder,
  onStartGuidedTour,
  onRestartTutorial,
  onLoadDemo,
  onResetAll,
}) => {
  const [nameDraft, setNameDraft] = useState(userName);
  const [nameSaved, setNameSaved] = useState(false);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderStatus, setReminderStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUserName(nameDraft.trim());
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2000);
  };

  const applyReminderChange = async (nextEnabled: boolean, nextTime: string) => {
    setReminderBusy(true);
    try {
      const res = await onUpdateReminder(nextEnabled, nextTime);
      setReminderStatus(res);
    } finally {
      setReminderBusy(false);
    }
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Personal greeting name setting */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="guide-name-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3 transition-colors duration-300"
      >
        <div className="flex items-center gap-3">
          <MiaMascot variant="waving" className="w-16 h-16 shrink-0" />
          <div className="space-y-0.5">
            <h2
              id="guide-name-heading"
              className="font-display text-base font-bold text-[#350D36] dark:text-[#F8F0F8]"
            >
              ¿Cómo quieres que te salude Mía?
            </h2>
            <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
              Puedes cambiar tu nombre cuando quieras.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="flex items-center gap-2">
          <label htmlFor="guide-name-input" className="sr-only">
            Tu nombre
          </label>
          <input
            id="guide-name-input"
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Tu nombre (opcional)"
            className="flex-1 min-h-[42px] px-4 rounded-full bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-sm font-medium text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5] transition-colors"
          />
          <motion.button
            type="submit"
            whileTap={TAP_SCALE}
            transition={SPRING_SNAPPY}
            className="min-h-[42px] px-4 rounded-full bg-[#350D36] hover:bg-[#49144A] text-white dark:bg-[#F5A8F1] dark:hover:bg-[#EE94EA] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
          >
            Guardar
          </motion.button>
        </form>

        <FeedbackBanner
          message={nameSaved ? 'Listo, Mía te saludará así en Inicio.' : null}
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE]"
        >
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Listo, Mía te saludará así en Inicio.</span>
        </FeedbackBanner>
      </motion.section>

      {/* Modular Extra Features Menu (keep app minimal or unlock advanced tools) */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="guide-modules-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3.5 transition-colors duration-300"
      >
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-[#FCF0FB] dark:bg-[#2E2233] text-[#8E388B] dark:text-[#F5A8F1] inline-flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2
                id="guide-modules-heading"
                className="font-display text-base font-bold text-[#350D36] dark:text-[#F8F0F8]"
              >
                Personalizar Mía
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#FAF0FA] dark:bg-[#2E2233] text-[10px] font-semibold text-[#7A617B] dark:text-[#C5B4C6]">
                Opcional
              </span>
            </div>
            <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
              Activa solo las funciones que necesites para mantener tu pantalla simple.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {(
            [
              {
                key: 'recurringExpenses',
                title: 'Gastos constantes',
                desc: 'Separa alquiler, internet o fijos antes de tu saldo libre y márcalos como pagados.',
                icon: Repeat,
              },
              {
                key: 'savingsGoal',
                title: 'Meta de ahorro',
                desc: 'Personaliza un objetivo (ej. Comprar un iPhone · $500) con barra de avance y excedente.',
                icon: Target,
              },
              {
                key: 'p2pTracker',
                title: 'Cambios P2P con motivo',
                desc: 'Añade la pestaña "P2P" al anotar gastos para recordar en qué usaste cada cambio.',
                icon: ArrowLeftRight,
              },
              {
                key: 'debtsTracker',
                title: 'Deudas pendientes',
                desc: 'Controla lo que debes o te deben, registra abonos parciales y márcalas como saldadas.',
                icon: HandCoins,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const enabled = features[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF6F9] dark:bg-[#1A141E] border border-[#EFE6EE] dark:border-[#302536] px-3.5 py-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                      enabled
                        ? 'bg-[#FCE8FB] dark:bg-[#3A2240] text-[#8E388B] dark:text-[#F5A8F1]'
                        : 'bg-white dark:bg-[#261D2B] text-[#8C778D] dark:text-[#A38FA4]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#350D36] dark:text-[#F6EFF6]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#7A617B] dark:text-[#BBA7BC] leading-snug">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Activar ${item.title}`}
                  onClick={() => onToggleFeature(item.key)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                    enabled
                      ? 'bg-[#350D36] dark:bg-[#F5A8F1]'
                      : 'bg-[#E5D7E4] dark:bg-[#3A2D40]'
                  }`}
                >
                  <motion.span
                    layout
                    transition={SPRING_SNAPPY}
                    className={`inline-block h-6 w-6 rounded-full shadow-sm ${
                      enabled
                        ? 'translate-x-5 bg-white dark:bg-[#350D36]'
                        : 'translate-x-0 bg-white dark:bg-[#B9A4BA]'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* Gentle Daily Reminder (Offline Android local notification) */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="guide-reminder-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3.5 transition-colors duration-300"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-[#FCF0FB] dark:bg-[#2E2233] text-[#8E388B] dark:text-[#F5A8F1] inline-flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2
                  id="guide-reminder-heading"
                  className="font-display text-base font-bold text-[#350D36] dark:text-[#F8F0F8]"
                >
                  Recordatorio diario
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#FAF0FA] dark:bg-[#2E2233] text-[10px] font-semibold text-[#7A617B] dark:text-[#C5B4C6]">
                  Opcional
                </span>
              </div>
              <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
                {reminderEnabled
                  ? `Activo · Aviso suave cada día a las ${formatReminderTime12h(reminderTime)}.`
                  : 'Desactivado · Sin notificaciones, solo si tú decides activarlo.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={reminderEnabled}
            aria-label="Activar recordatorio diario"
            disabled={reminderBusy}
            onClick={() => void applyReminderChange(!reminderEnabled, reminderTime)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-60 ${
              reminderEnabled
                ? 'bg-[#350D36] dark:bg-[#F5A8F1]'
                : 'bg-[#E5D7E4] dark:bg-[#3A2D40]'
            }`}
          >
            <motion.span
              layout
              transition={SPRING_SNAPPY}
              className={`inline-block h-6 w-6 rounded-full shadow-sm ${
                reminderEnabled
                  ? 'translate-x-5 bg-white dark:bg-[#350D36]'
                  : 'translate-x-0 bg-white dark:bg-[#B9A4BA]'
              }`}
            />
          </button>
        </div>

        <CollapsiblePanel open={reminderEnabled}>
          <div className="pt-2.5 border-t border-[#F3EAF2] dark:border-[#2E2434] flex items-center justify-between gap-3">
            <label
              htmlFor="daily-reminder-time"
              className="text-xs font-semibold text-[#59345A] dark:text-[#DECADE]"
            >
              Hora del recordatorio
            </label>
            <input
              id="daily-reminder-time"
              type="time"
              value={reminderTime}
              disabled={reminderBusy}
              onChange={(e) => {
                if (e.target.value) {
                  void applyReminderChange(true, e.target.value);
                }
              }}
              className="min-h-[38px] px-3 rounded-full bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#3A2E40] focus:border-[#E79CE4] dark:focus:border-[#B66AB4] text-sm font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] focus:outline-none transition-colors"
            />
          </div>
        </CollapsiblePanel>

        <FeedbackBanner
          message={reminderStatus ? reminderStatus.message : null}
          role={reminderStatus && !reminderStatus.ok ? 'alert' : 'status'}
          className={
            reminderStatus && !reminderStatus.ok
              ? 'text-xs font-medium text-[#8C4D16] dark:text-[#F0C086] bg-[#FCF4EA] dark:bg-[#2F2316] rounded-2xl px-3.5 py-2.5'
              : 'inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE]'
          }
        >
          {reminderStatus?.ok && (
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{reminderStatus?.message}</span>
        </FeedbackBanner>
      </motion.section>

      {/* Calm 4-step guide */}
      <motion.section
        variants={staggerItemVariants}
        aria-labelledby="guide-steps-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-5 transition-colors duration-300"
      >
        <div>
          <h1
            id="guide-steps-heading"
            className="font-display text-xl font-bold text-[#350D36] dark:text-[#F8F0F8]"
          >
            Cómo usar Mía en 3 pasos
          </h1>
          <p className="mt-1 text-sm text-[#6B546C] dark:text-[#BBA9BC]">
            Directo, sin fórmulas ni complicaciones.
          </p>
        </div>

        <ol className="relative space-y-5 pl-2">
          {GUIDE_STEPS.map((step, index) => (
            <motion.li
              key={step.title}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                duration: 0.28,
                delay: 0.08 + index * 0.055,
                ease: EASE_FLUID,
              }}
              className="relative flex items-start gap-3.5"
            >
              {index < GUIDE_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-[13px] top-7 bottom-[-22px] w-[2px] bg-[#F5D6F4] dark:bg-[#3F2A44]"
                />
              )}
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  ...SPRING_SNAPPY,
                  delay: 0.1 + index * 0.055,
                }}
                className="relative z-10 w-7 h-7 rounded-full bg-[#F5A8F1] text-[#350D36] inline-flex items-center justify-center shrink-0 mt-0.5"
              >
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              </motion.span>
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[#350D36] dark:text-[#F6EFF6]">
                  {step.title}
                </h2>
                <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            </motion.li>
          ))}
        </ol>
      </motion.section>

      {/* Actions */}
      <motion.section
        variants={staggerItemVariants}
        aria-label="Opciones de la app"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3 transition-colors duration-300"
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={TAP_SUBTLE}
          transition={SPRING_SNAPPY}
          onClick={onStartGuidedTour}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold cursor-pointer transition-colors"
        >
          <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Ver recorrido rápido (opcional)</span>
        </motion.button>

        <div className="pt-1 border-t border-[#F3EAF2] dark:border-[#2E2434]">
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={() => {
              setMoreOptionsOpen((o) => !o);
              setConfirmingReset(false);
            }}
            aria-expanded={moreOptionsOpen}
            className="w-full py-2 flex items-center justify-between gap-2 text-xs font-semibold text-[#6B546C] dark:text-[#C5B4C6] cursor-pointer"
          >
            <span>Más opciones (reconfigurar, ejemplo o borrar)</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                moreOptionsOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </motion.button>

          <CollapsiblePanel open={moreOptionsOpen}>
            <div className="pt-2 space-y-2.5">
              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={TAP_SUBTLE}
                transition={SPRING_SNAPPY}
                onClick={onRestartTutorial}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#FAF0FA] hover:bg-[#F4E0F4] dark:bg-[#2E2233] dark:hover:bg-[#3A2B41] text-sm font-semibold text-[#59345A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Repetir configuración inicial</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={TAP_SUBTLE}
                transition={SPRING_SNAPPY}
                onClick={onLoadDemo}
                className="w-full min-h-[44px] px-5 py-2 rounded-full border border-[#EFE4EE] dark:border-[#3A2E40] hover:bg-[#FAF6F9] dark:hover:bg-[#2A212F] text-sm font-semibold text-[#59345A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
              >
                Cargar ejemplo ($240)
              </motion.button>

              <div className="pt-2 border-t border-[#F3EAF2] dark:border-[#2E2434]">
                {!confirmingReset && (
                  <motion.button
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => setConfirmingReset(true)}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] text-xs font-semibold text-[#8C4D16] dark:text-[#F0C086] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Empezar desde cero (borrar gastos)</span>
                  </motion.button>
                )}
                <CollapsiblePanel open={confirmingReset}>
                  <div className="space-y-3 text-center pt-1">
                    <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
                      ¿Seguro que quieres borrar tus gastos y volver al paso 1?
                    </p>
                    <div className="flex items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          setConfirmingReset(false);
                          onResetAll();
                        }}
                        className="flex-1 min-h-[42px] rounded-full bg-[#8C4D16] hover:bg-[#7A4212] text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        Sí, borrar todo
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={TAP_SCALE}
                        transition={SPRING_SNAPPY}
                        onClick={() => setConfirmingReset(false)}
                        className="flex-1 min-h-[42px] rounded-full border border-[#E3D6E2] dark:border-[#3A2E40] hover:bg-[#FAF6F9] dark:hover:bg-[#2A212F] text-xs font-semibold text-[#59345A] dark:text-[#DFCAE0] cursor-pointer transition-colors"
                      >
                        Cancelar
                      </motion.button>
                    </div>
                  </div>
                </CollapsiblePanel>
              </div>
            </div>
          </CollapsiblePanel>
        </div>
      </motion.section>
    </motion.div>
  );
});
