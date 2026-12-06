import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart2,
  BookOpen,
  Check,
  Home,
  Plus,
  Wallet,
} from 'lucide-react';
import { AppView } from '../types/budget';
import { formatMoney } from '../utils/budget';
import { MiaLogo } from './MiaLogo';
import { MiaMascot } from './MiaMascot';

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
  tip: string;
  targetSlot: 'inicio' | 'dinero' | 'fab' | 'resumen' | 'guia';
}

export const GuidedTourOverlay: React.FC<GuidedTourOverlayProps> = ({
  open,
  userName,
  freeRemaining,
  onSelectView,
  onFinish,
}) => {
  const [stepIndex, setStepIndex] = useState(0);

  const cleanName = userName.trim();
  const nameSuffix = cleanName ? `, ${cleanName}` : '';

  const steps: TourStep[] = [
    {
      id: 'inicio',
      view: 'inicio',
      badge: 'Pantalla Inicio',
      title: `¡Todo listo${nameSuffix}! Esta es tu portada`,
      body: `Aquí Mía te saluda y te muestra lo más importante: te quedan ${formatMoney(Math.max(0, freeRemaining))} libres para gastar hoy, sin mezclarlo con tu ahorro.`,
      tip: 'Si colocas la tasa del día en "Tasa Bs.", verás también cuánto es en bolívares sin hacer cuentas.',
      targetSlot: 'inicio',
    },
    {
      id: 'fab',
      view: 'inicio',
      badge: 'Botón rosa "+"',
      title: 'Anota un gasto en pocos segundos',
      body: 'Cada vez que compres algo, toca el botón rosa + del centro abajo. Escribe cuánto gastaste y en qué lo usaste, en segundos.',
      tip: '¿Hoy no compraste nada? Toca "Hoy no gasté nada" en Inicio para cerrar el día tranquilo.',
      targetSlot: 'fab',
    },
    {
      id: 'dinero',
      view: 'dinero',
      badge: 'Pantalla Dinero',
      title: 'Tu dinero, ahorro y tasa en un solo lugar',
      body: 'Aquí cambias cuánto dinero tienes este mes, sumas tu ahorro previo o actualizas la tasa del día en bolívares cuando quieras.',
      tip: 'Lo que separas para ahorrar nunca se mezcla con tu saldo libre para gastar.',
      targetSlot: 'dinero',
    },
    {
      id: 'resumen',
      view: 'resumen',
      badge: 'Pantalla Resumen',
      title: 'Revisa tus gastos diarios y mensuales',
      body: 'Al terminar el día o el mes, entra a Resumen. Puedes cambiar entre "7 días" y "Mensual", ver tu ahorro total y tocar el gráfico circular para ver cada porcentaje.',
      tip: 'Desde aquí también puedes descargar una copia segura (.json) cuando quieras.',
      targetSlot: 'resumen',
    },
    {
      id: 'guia',
      view: 'guia',
      badge: 'Pantalla Guía',
      title: 'Sin prisas, siempre tienes ayuda aquí',
      body: 'Si en algún momento olvidas dónde está algo, entra a Guía para repetir este tour guiado o el tutorial inicial. Arriba también puedes cambiar a modo noche.',
      tip: 'Mía está pensada para acompañarte con calma, un día a la vez.',
      targetSlot: 'guia',
    },
  ];

  useEffect(() => {
    if (open) {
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

  if (!open) return null;

  const currentStep = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  const handleClose = () => {
    onSelectView('inicio');
    onFinish();
  };

  const renderSlotIcon = (slot: TourStep['targetSlot']) => {
    switch (slot) {
      case 'inicio':
        return <Home className="w-4 h-4" aria-hidden="true" />;
      case 'dinero':
        return <Wallet className="w-4 h-4" aria-hidden="true" />;
      case 'fab':
        return <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />;
      case 'resumen':
        return <BarChart2 className="w-4 h-4" aria-hidden="true" />;
      case 'guia':
        return <BookOpen className="w-4 h-4" aria-hidden="true" />;
    }
  };

  return (
    <div
      data-testid="guided-tour-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-tour-title"
      className="fixed sm:absolute inset-0 z-50 flex flex-col justify-end bg-[#230E24]/45 backdrop-blur-[1.5px] px-3 pb-4"
    >
      <div className="w-full max-w-[406px] mx-auto bg-white dark:bg-[#211A24] rounded-[28px] p-5 border border-[#EFE4EE] dark:border-[#3A2E42] shadow-2xl space-y-4">
        {/* Top row: Brand + Progress + Skip */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MiaLogo className="w-6 h-6 shrink-0" />
            <span className="text-xs font-bold text-[#7A617B] dark:text-[#C5B4C6]">
              Tour guiado · Paso {stepIndex + 1} de {steps.length}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="text-xs font-semibold text-[#7A617B] hover:text-[#350D36] dark:text-[#BBA7BC] dark:hover:text-[#F6EFF6] px-2 py-1 cursor-pointer"
          >
            Saltar tour
          </button>
        </div>

        {/* Calm progress bar */}
        <div className="h-1.5 w-full rounded-full bg-[#F3E9F2] dark:bg-[#2F2434] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#EE9AF0] transition-all duration-200"
            style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}
          />
        </div>

        {/* Section indicator + Mascot + Title + Plain explanation */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E388B] dark:text-[#F5A8F1]">
                <span className="w-6 h-6 rounded-full bg-[#FCE8FB] dark:bg-[#342038] inline-flex items-center justify-center">
                  {renderSlotIcon(currentStep.targetSlot)}
                </span>
                <span>{currentStep.badge}</span>
              </div>

              <h2
                id="guided-tour-title"
                className="font-display text-xl font-bold tracking-tight text-[#350D36] dark:text-[#F8F0F8] text-balance"
              >
                {currentStep.title}
              </h2>
            </div>

            <MiaMascot
              variant={stepIndex === 0 || isLast ? 'celebrating' : 'waving'}
              className="w-20 h-20 shrink-0"
            />
          </div>

          <p className="text-sm text-[#59345A] dark:text-[#D5C2D6] leading-relaxed">
            {currentStep.body}
          </p>

          <p className="text-xs text-[#6B546C] dark:text-[#BBA7BC] bg-[#FCF2FB] dark:bg-[#2B1F2E] rounded-2xl px-3.5 py-2.5 leading-relaxed">
            {currentStep.tip}
          </p>
        </div>

        {/* Navigation controls */}
        <div className="flex items-center gap-2.5 pt-1">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="min-h-[46px] px-4 rounded-full border border-[#E3D6E2] dark:border-[#3A2E40] text-sm font-semibold text-[#59345A] dark:text-[#D9C5DA] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Atrás</span>
            </button>
          )}

          {!isLast ? (
            <button
              type="button"
              onClick={() =>
                setStepIndex((i) => Math.min(steps.length - 1, i + 1))
              }
              className="flex-1 min-h-[46px] px-5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Siguiente</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 min-h-[46px] px-5 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>¡Entendido, empezar!</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
