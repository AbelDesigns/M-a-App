import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  Eye,
  EyeOff,
  Heart,
  Home,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppView } from '../types/budget';
import { playLofiLogoChime, playLofiSecretChord } from '../utils/lofiSound';
import { MiaLogo } from './MiaLogo';
import { MiaMascot } from './MiaMascot';
import {
  EASE_FLUID,
  SPRING_GENTLE,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  TAP_ICON,
  TAP_SUBTLE,
} from './MotionPrimitives';

interface AppShellProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenAddExpense: () => void;
  sheetOpen?: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  privacyMode?: boolean;
  onTogglePrivacyMode?: () => void;
  children: React.ReactNode;
  overlay?: React.ReactNode;
}

const SCREEN_TITLES: Record<AppView, string> = {
  inicio: 'Mía',
  dinero: 'Tu dinero',
  resumen: 'Tu resumen',
  guia: 'Guía rápida',
};

export const AppShell: React.FC<AppShellProps> = ({
  activeView,
  onSelectView,
  onOpenAddExpense,
  sheetOpen = false,
  darkMode,
  onToggleDarkMode,
  privacyMode = false,
  onTogglePrivacyMode,
  children,
  overlay,
}) => {
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [logoPulseKey, setLogoPulseKey] = useState(0);
  const tapCountRef = useRef(0);
  const tapResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tapResetTimerRef.current !== null) {
        window.clearTimeout(tapResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!creditsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCreditsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [creditsOpen]);

  const handleLogoTap = () => {
    const nextCount = tapCountRef.current + 1;
    tapCountRef.current = nextCount;
    setLogoPulseKey((k) => k + 1);

    if (tapResetTimerRef.current !== null) {
      window.clearTimeout(tapResetTimerRef.current);
    }

    if (nextCount >= 3) {
      tapCountRef.current = 0;
      playLofiSecretChord();
      setCreditsOpen(true);
      return;
    }

    playLofiLogoChime(nextCount - 1);
    tapResetTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
      tapResetTimerRef.current = null;
    }, 1100);

    if (activeView !== 'inicio') {
      onSelectView('inicio');
    }
  };
  return (
    <div className="min-h-screen w-full bg-[#F3ECEF] dark:bg-[#0D0A0F] sm:py-4 sm:px-4 flex items-stretch sm:items-center justify-center transition-colors duration-300">
      {/* Authentic Android App Viewport Container */}
      <div className="relative w-full sm:w-[430px] min-h-screen sm:min-h-0 sm:h-[min(860px,calc(100vh-32px))] flex flex-col bg-[#FAF7F9] dark:bg-[#161119] text-[#2F1030] dark:text-[#F6EFF6] sm:rounded-[36px] sm:border sm:border-[#E8DCE7] dark:sm:border-[#2E2434] sm:shadow-[0_24px_60px_-24px_rgba(53,13,54,0.16)] overflow-hidden transition-colors duration-300">
        {/* Clean Minimal Android Top Bar (56px + safe area top) */}
        <header className="shrink-0 min-h-14 pt-[env(safe-area-inset-top)] px-5 flex items-center justify-between bg-[#FAF7F9]/95 dark:bg-[#161119]/95 backdrop-blur-sm z-20 transition-colors duration-300">
          <motion.button
            type="button"
            onClick={handleLogoTap}
            whileTap={{ scale: 0.94 }}
            className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] whitespace-nowrap cursor-pointer group"
          >
            <motion.span
              key={logoPulseKey}
              className="inline-flex shrink-0"
              initial={logoPulseKey > 0 ? { rotate: -18, scale: 0.88 } : false}
              animate={{ rotate: 0, scale: 1 }}
              whileHover={{ rotate: 18, scale: 1.08 }}
              transition={SPRING_GENTLE}
            >
              <MiaLogo className="w-7 h-7 shrink-0" />
            </motion.span>
            <span className="relative inline-flex overflow-hidden h-7 items-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeView}
                  initial={{ opacity: 0, y: 7 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -7 }}
                  transition={{ duration: 0.16, ease: EASE_FLUID }}
                >
                  {SCREEN_TITLES[activeView]}
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.button>

          <div className="flex items-center gap-2">
            {onTogglePrivacyMode && (
              <motion.button
                type="button"
                onClick={onTogglePrivacyMode}
                whileHover={{ scale: 1.05 }}
                whileTap={TAP_ICON}
                transition={SPRING_SNAPPY}
                aria-pressed={privacyMode}
                aria-label={privacyMode ? 'Mostrar montos' : 'Ocultar montos'}
                className={`w-10 h-10 rounded-full border inline-flex items-center justify-center cursor-pointer transition-colors duration-200 ${
                  privacyMode
                    ? 'bg-[#FCE8FB] dark:bg-[#342038] border-[#EE9AF0] dark:border-[#6E4474] text-[#350D36] dark:text-[#F5A8F1]'
                    : 'bg-white dark:bg-[#231B27] border-[#EFE6EE] dark:border-[#34293A] text-[#59345A] dark:text-[#EAD8EB] hover:bg-[#FCF2FB] dark:hover:bg-[#2D2332]'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                ) : (
                  <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                )}
              </motion.button>
            )}

            <motion.button
              type="button"
              onClick={onToggleDarkMode}
              whileHover={{ scale: 1.05 }}
              whileTap={TAP_ICON}
              transition={SPRING_SNAPPY}
              aria-pressed={darkMode}
              aria-label={darkMode ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
              className="w-10 h-10 rounded-full bg-white dark:bg-[#231B27] border border-[#EFE6EE] dark:border-[#34293A] text-[#59345A] dark:text-[#EAD8EB] inline-flex items-center justify-center hover:bg-[#FCF2FB] dark:hover:bg-[#2D2332] cursor-pointer transition-colors duration-200 overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                {darkMode ? (
                  <motion.span
                    key="sun"
                    initial={{ rotate: -65, scale: 0.65, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 65, scale: 0.65, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_FLUID }}
                    className="inline-flex"
                  >
                    <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ rotate: 65, scale: 0.65, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: -65, scale: 0.65, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE_FLUID }}
                    className="inline-flex"
                  >
                    <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-5 pt-1 pb-24">
          {children}
        </main>

        {/* Android Bottom Navigation Bar with Centered Soft-Pink FAB */}
        <nav
          aria-label="Navegación principal"
          className="fixed sm:absolute bottom-0 left-0 right-0 z-30 min-h-[68px] pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-[#1E1722]/95 backdrop-blur-md border-t border-[#EFE6EE] dark:border-[#2E2434] px-2 transition-colors duration-300"
        >
          <div className="grid grid-cols-5 items-center h-[68px] max-w-[430px] mx-auto">
            <NavTabButton
              active={activeView === 'inicio'}
              label="Inicio"
              icon={Home}
              onClick={() => onSelectView('inicio')}
            />
            <NavTabButton
              active={activeView === 'dinero'}
              label="Dinero"
              icon={Wallet}
              onClick={() => onSelectView('dinero')}
            />

            {/* Centered Android Primary Action FAB */}
            <div className="flex items-center justify-center">
              <motion.button
                type="button"
                onClick={onOpenAddExpense}
                whileHover={{ scale: 1.07, y: -2 }}
                whileTap={{ scale: 0.91 }}
                transition={SPRING_SNAPPY}
                aria-label="Anotar un gasto"
                className="-mt-6 w-14 h-14 rounded-full bg-[#F4A2EF] hover:bg-[#EC8CE6] text-[#350D36] shadow-[0_10px_24px_-6px_rgba(214,109,207,0.65)] inline-flex items-center justify-center cursor-pointer border-4 border-[#FAF7F9] dark:border-[#161119] transition-colors duration-200"
              >
                <motion.span
                  animate={{ rotate: sheetOpen ? 45 : 0 }}
                  transition={SPRING_SNAPPY}
                  className="inline-flex"
                >
                  <Plus className="w-6 h-6 stroke-[2.5]" aria-hidden="true" />
                </motion.span>
              </motion.button>
            </div>

            <NavTabButton
              active={activeView === 'resumen'}
              label="Resumen"
              icon={BarChart2}
              onClick={() => onSelectView('resumen')}
            />
            <NavTabButton
              active={activeView === 'guia'}
              label="Guía"
              icon={BookOpen}
              onClick={() => onSelectView('guia')}
            />
          </div>
        </nav>

        {/* In-frame Android Bottom Sheet Overlays */}
        {overlay}

        {/* Secret 3-tap Credits Easter Egg Modal */}
        <AnimatePresence>
          {creditsOpen && (
            <motion.div
              key="secret-credits-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="secret-credits-title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_FLUID }}
              onClick={() => setCreditsOpen(false)}
              className="fixed sm:absolute inset-0 z-50 flex items-center justify-center px-5 bg-[#230E24]/50 backdrop-blur-[2px]"
            >
              <motion.div
                key="secret-credits-card"
                initial={{ opacity: 0, scale: 0.88, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.92,
                  y: 12,
                  transition: { duration: 0.16, ease: EASE_FLUID },
                }}
                transition={SPRING_SMOOTH}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[330px] rounded-[30px] p-6 bg-gradient-to-b from-[#FFF9FE] to-white dark:from-[#261B29] dark:to-[#1E1622] border border-[#F3D7F1] dark:border-[#462E4E] shadow-2xl text-center space-y-4"
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCE8FB] dark:bg-[#342038] text-[11px] font-bold text-[#8E388B] dark:text-[#F5A8F1]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mensaje secreto</span>
                </div>

                <MiaMascot variant="celebrating" className="w-24 h-24 mx-auto" />

                <div className="space-y-1.5">
                  <h2
                    id="secret-credits-title"
                    className="font-display text-xl font-bold leading-snug text-[#350D36] dark:text-[#FDF7FD] text-balance"
                  >
                    App diseñada con cariño por Abel Acosta
                  </h2>
                  <p className="text-xs text-[#704E71] dark:text-[#CBB0CE] inline-flex items-center justify-center gap-1">
                    <Heart
                      className="w-3.5 h-3.5 fill-[#EE9AF0] text-[#EE9AF0]"
                      aria-hidden="true"
                    />
                    <span>Hecha para cuidar tu dinero con calma</span>
                  </p>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={TAP_SUBTLE}
                  transition={SPRING_SNAPPY}
                  onClick={() => setCreditsOpen(false)}
                  className="w-full min-h-[44px] px-5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold cursor-pointer transition-colors"
                >
                  Cerrar
                </motion.button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

interface NavTabButtonProps {
  active: boolean;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
}

const NavTabButton: React.FC<NavTabButtonProps> = ({
  active,
  label,
  icon: Icon,
  onClick,
}) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileTap={{ scale: 0.92 }}
    transition={SPRING_SNAPPY}
    aria-current={active ? 'page' : undefined}
    className={`flex flex-col items-center justify-center gap-1 min-h-[48px] cursor-pointer transition-colors duration-200 ${
      active
        ? 'text-[#350D36] dark:text-[#F5A8F1] font-semibold'
        : 'text-[#8C778D] dark:text-[#8E7B90] font-medium hover:text-[#59345A] dark:hover:text-[#C5B4C6]'
    }`}
  >
    <span className="relative px-3 py-1 rounded-full inline-flex items-center justify-center">
      {active && (
        <motion.span
          layoutId="bottom-nav-active-pill"
          transition={SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#FCE8FB] dark:bg-[#342038]"
        />
      )}
      <motion.span
        animate={{ scale: active ? 1.06 : 1, y: active ? -0.5 : 0 }}
        transition={SPRING_SNAPPY}
        className="relative z-10 inline-flex"
      >
        <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
      </motion.span>
    </span>
    <span className="text-[11px] leading-none whitespace-nowrap">{label}</span>
  </motion.button>
);
