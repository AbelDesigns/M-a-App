import React from 'react';
import {
  BarChart2,
  BookOpen,
  Home,
  Moon,
  Plus,
  Sun,
  Wallet,
} from 'lucide-react';
import { AppView } from '../types/budget';
import { MiaLogo } from './MiaLogo';

interface AppShellProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenAddExpense: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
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
  darkMode,
  onToggleDarkMode,
  children,
  overlay,
}) => {
  return (
    <div className="min-h-screen w-full bg-[#F3ECEF] dark:bg-[#0D0A0F] sm:py-4 sm:px-4 flex items-stretch sm:items-center justify-center">
      {/* Authentic Android App Viewport Container */}
      <div className="relative w-full sm:w-[430px] min-h-screen sm:min-h-0 sm:h-[min(860px,calc(100vh-32px))] flex flex-col bg-[#FAF7F9] dark:bg-[#161119] text-[#2F1030] dark:text-[#F6EFF6] sm:rounded-[36px] sm:border sm:border-[#E8DCE7] dark:sm:border-[#2E2434] sm:shadow-[0_24px_60px_-24px_rgba(53,13,54,0.16)] overflow-hidden">
        {/* Clean Minimal Android Top Bar (56px) */}
        <header className="shrink-0 h-14 px-5 flex items-center justify-between bg-[#FAF7F9]/95 dark:bg-[#161119]/95 backdrop-blur-sm z-20">
          <button
            type="button"
            onClick={() => onSelectView('inicio')}
            className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] whitespace-nowrap cursor-pointer"
          >
            <MiaLogo className="w-7 h-7 shrink-0" />
            <span>{SCREEN_TITLES[activeView]}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-pressed={darkMode}
            aria-label={darkMode ? 'Cambiar a modo día' : 'Cambiar a modo noche'}
            className="w-10 h-10 rounded-full bg-white dark:bg-[#231B27] border border-[#EFE6EE] dark:border-[#34293A] text-[#59345A] dark:text-[#EAD8EB] inline-flex items-center justify-center hover:bg-[#FCF2FB] dark:hover:bg-[#2D2332] cursor-pointer"
          >
            {darkMode ? (
              <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </button>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto px-5 pt-1 pb-24">
          {children}
        </main>

        {/* Android Bottom Navigation Bar with Centered Soft-Pink FAB */}
        <nav
          aria-label="Navegación principal"
          className="fixed sm:absolute bottom-0 left-0 right-0 z-30 h-[68px] bg-white/95 dark:bg-[#1E1722]/95 backdrop-blur-md border-t border-[#EFE6EE] dark:border-[#2E2434] px-2"
        >
          <div className="grid grid-cols-5 items-center h-full max-w-[430px] mx-auto">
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
              <button
                type="button"
                onClick={onOpenAddExpense}
                aria-label="Anotar un gasto"
                className="-mt-6 w-14 h-14 rounded-full bg-[#F4A2EF] hover:bg-[#EC8CE6] active:scale-[0.97] text-[#350D36] shadow-[0_10px_24px_-6px_rgba(214,109,207,0.65)] inline-flex items-center justify-center transition-transform cursor-pointer border-4 border-[#FAF7F9] dark:border-[#161119]"
              >
                <Plus className="w-6 h-6 stroke-[2.5]" aria-hidden="true" />
              </button>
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
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`flex flex-col items-center justify-center gap-1 min-h-[48px] cursor-pointer ${
      active
        ? 'text-[#350D36] dark:text-[#F5A8F1] font-semibold'
        : 'text-[#8C778D] dark:text-[#8E7B90] font-medium'
    }`}
  >
    <span
      className={`px-3 py-1 rounded-full ${
        active ? 'bg-[#FCE8FB] dark:bg-[#342038]' : ''
      }`}
    >
      <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
    </span>
    <span className="text-[11px] leading-none whitespace-nowrap">{label}</span>
  </button>
);
