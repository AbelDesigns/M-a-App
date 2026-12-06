import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Check,
  ChevronDown,
  Home,
  Plus,
} from 'lucide-react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { AppView } from '../types/budget';
import { formatMoney } from '../utils/budget';
import { MiaMascot } from './MiaMascot';
import {
  EASE_FLUID,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TAP_SCALE,
  TAP_SUBTLE,
} from './MotionPrimitives';

interface GuidedTourOverlayProps {
  open: boolean;
  userName: string;
  freeRemaining: number;
  onSelectView: (view: AppView) => void;
  onFinish: () => void;
}

interface TourStep {
  id: string;
  view: AppView;
  badge: string;
  title: string;
  body: string;
  targetSlot: 'inicio' | 'fab' | 'resumen';
}

const SLOT_POINTER_LEFT: Record<TourStep['targetSlot'], string> = {
  inicio: '10%',
  fab: '50%',
  resumen: '70%',
};

const tourContentVariants: Variants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir * 16,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.2, ease: EASE_FLUID },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -12,
    transition: { duration: 0.13, ease: EASE_FLUID },
  }),
};

export const GuidedTourOverlay: React.FC<GuidedTourOverlayProps> = ({
  open,
  userName,
  freeRemaining,
  onSelectView,
  onFinish,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const cleanName = userName.trim();
  const namePrefix = cleanName ? `${cleanName}, e` : 'E';

  const steps: TourStep[] = [
    {
      id: 'inicio',
      view: 'inicio',
      badge: '1 · Tu saldo libre',
      title: `Tienes ${formatMoney(Math.max(0, freeRemaining))} libres`,
      body: `${namePrefix}sto es lo que puedes gastar tranquilo. Tu ahorro ya está guardado aparte.`,
      targetSlot: 'inicio',
    },
    {
      id: 'fab',
      view: 'inicio',
      badge: '2 · Anotar un gasto',
      title: 'Toca el botón rosa "+"',
      body: 'Cuando compres algo, anótalo aquí en 3 segundos. Si no gastaste, marca "Hoy no gasté nada".',
      targetSlot: 'fab',
    },
    {
      id: 'resumen',
      view: 'resumen',
      badge: '3 · Tu progreso',
      title: 'Mira en qué se fue tu dinero',
      body: 'Aquí ves tus gastos de la semana o del mes y cuánto llevas ahorrado.',
      targetSlot: 'resumen',
    },
  ];

  useEffect(() => {
    if (open) {
      setDirection(1);
      setStepIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const current = steps[stepIndex];
    if (current) {
      onSelectView(current.view);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIndex]);

  const currentStep = steps[stepIndex] ?? steps[0];
  const isLast = stepIndex === steps.length - 1;

  const handleClose = () => {
    onSelectView('inicio');
    onFinish();
  };

  const handleNext = () => {
    setDirection(1);
    setStepIndex((i) => Math.min(steps.length - 1, i + 1));
  };

  const renderSlotIcon = (slot: TourStep['targetSlot']) => {
    switch (slot) {
      case 'inicio':
        return <Home className="w-3.5 h-3.5" aria-hidden="true" />;
      case 'fab':
        return <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />;
      case 'resumen':
        return <BarChart2 className="w-3.5 h-3.5" aria-hidden="true" />;
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="guided-tour-backdrop"
          data-testid="guided-tour-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guided-tour-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_FLUID }}
          className="fixed sm:absolute inset-0 z-50 flex flex-col justify-end bg-[#230E24]/45 backdrop-blur-[1.5px] px-4 pb-[calc(86px+env(safe-area-inset-bottom))]"
        >
          <motion.div
            key="guided-tour-card"
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 22,
              scale: 0.97,
              transition: { duration: 0.16, ease: EASE_FLUID },
            }}
            transition={SPRING_SMOOTH}
            className="relative w-full max-w-[390px] mx-auto bg-white dark:bg-[#211A24] rounded-[26px] p-4 border border-[#EFE4EE] dark:border-[#3A2E42] shadow-2xl space-y-3.5"
          >
            {/* Step dots + Omitir */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {steps.map((s, idx) => (
                  <motion.span
                    key={s.id}
                    animate={{
                      width: idx === stepIndex ? 18 : 6,
                      backgroundColor:
                        idx <= stepIndex ? '#EE9AF0' : 'rgba(142,111,143,0.28)',
                    }}
                    transition={SPRING_SNAPPY}
                    className="h-1.5 rounded-full"
                  />
                ))}
              </div>

              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={handleClose}
                className="text-xs font-semibold text-[#7A617B] hover:text-[#350D36] dark:text-[#BBA7BC] dark:hover:text-[#F6EFF6] px-2 py-1 cursor-pointer transition-colors"
              >
                Omitir
              </motion.button>
            </div>

            {/* Compact single-idea modal content */}
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={currentStep.id}
                custom={direction}
                variants={tourContentVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="flex items-center gap-3"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8E388B] dark:text-[#F5A8F1]">
                    <span className="w-5 h-5 rounded-full bg-[#FCE8FB] dark:bg-[#342038] inline-flex items-center justify-center">
                      {renderSlotIcon(currentStep.targetSlot)}
                    </span>
                    <span>{currentStep.badge}</span>
                  </div>

                  <h2
                    id="guided-tour-title"
                    className="font-display text-lg font-bold leading-snug tracking-tight text-[#350D36] dark:text-[#F8F0F8]"
                  >
                    {currentStep.title}
                  </h2>

                  <p className="text-xs text-[#59345A] dark:text-[#D5C2D6] leading-relaxed">
                    {currentStep.body}
                  </p>
                </div>

                <MiaMascot
                  variant={isLast ? 'celebrating' : 'waving'}
                  className="w-16 h-16 shrink-0"
                />
              </motion.div>
            </AnimatePresence>

            {/* Primary CTA */}
            <div className="pt-0.5">
              {!isLast ? (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.01 }}
                  whileTap={TAP_SUBTLE}
                  transition={SPRING_SNAPPY}
                  onClick={handleNext}
                  className="w-full min-h-[44px] px-5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>Siguiente</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.01 }}
                  whileTap={TAP_SUBTLE}
                  transition={SPRING_SNAPPY}
                  onClick={handleClose}
                  className="w-full min-h-[44px] px-5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>¡Entendido, empezar!</span>
                </motion.button>
              )}
            </div>

            {/* Subtle pointer arrow aligned over the target bottom-nav slot */}
            <motion.div
              aria-hidden="true"
              animate={{ left: SLOT_POINTER_LEFT[currentStep.targetSlot] }}
              transition={SPRING_SNAPPY}
              className="absolute -bottom-6 -translate-x-1/2 text-[#F5A8F1] pointer-events-none"
            >
              <motion.span
                animate={{ y: [0, 3, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                className="inline-flex drop-shadow"
              >
                <ChevronDown className="w-6 h-6 stroke-[3]" />
              </motion.span>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
