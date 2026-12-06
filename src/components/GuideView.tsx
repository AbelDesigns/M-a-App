import React, { useState } from 'react';
import { Check, Compass, RefreshCw, RotateCcw } from 'lucide-react';
import { MiaMascot } from './MiaMascot';

interface GuideViewProps {
  userName: string;
  onUpdateUserName: (name: string) => void;
  onStartGuidedTour: () => void;
  onRestartTutorial: () => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
}

const GUIDE_STEPS = [
  {
    title: 'Coloca cuánto dinero tienes',
    desc: 'En "Dinero", escribe tus ingresos del mes y, si quieres, la tasa del día en bolívares.',
  },
  {
    title: 'Aparta tu ahorro primero',
    desc: 'Elige un porcentaje (como 15% o 20%) y suma lo que ya tenías ahorrado antes. Todo queda protegido aparte.',
  },
  {
    title: 'Anota tus gastos en segundos',
    desc: 'Toca el botón rosa "+" abajo, escribe el monto y qué compraste, o marca "Hoy no gasté nada" al cerrar el día.',
  },
  {
    title: 'Revisa tu resumen cuando quieras',
    desc: 'En "Resumen" ves cuánto gastaste en los últimos 7 días o por mes, y un gráfico claro de en qué se fue el dinero.',
  },
];

export const GuideView: React.FC<GuideViewProps> = ({
  userName,
  onUpdateUserName,
  onStartGuidedTour,
  onRestartTutorial,
  onLoadDemo,
  onResetAll,
}) => {
  const [nameDraft, setNameDraft] = useState(userName);
  const [nameSaved, setNameSaved] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUserName(nameDraft.trim());
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Personal greeting name setting */}
      <section
        aria-labelledby="guide-name-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3"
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
            className="flex-1 min-h-[42px] px-4 rounded-full bg-[#FAF6F9] dark:bg-[#19131C] border border-[#EDE2EC] dark:border-[#34293A] text-sm font-medium text-[#2F1030] dark:text-[#F6EFF6] placeholder:text-[#A491A5]"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-full bg-[#350D36] text-white dark:bg-[#F5A8F1] dark:text-[#350D36] text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Guardar
          </button>
        </form>

        {nameSaved && (
          <p
            role="status"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE]"
          >
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Listo, Mía te saludará así en Inicio.</span>
          </p>
        )}
      </section>

      {/* Calm 4-step guide */}
      <section
        aria-labelledby="guide-steps-heading"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-5"
      >
        <div>
          <h1
            id="guide-steps-heading"
            className="font-display text-xl font-bold text-[#350D36] dark:text-[#F8F0F8]"
          >
            Cómo usar Mía en 4 pasos
          </h1>
          <p className="mt-1 text-sm text-[#6B546C] dark:text-[#BBA9BC]">
            Todo es directo, sin fórmulas ni palabras complicadas.
          </p>
        </div>

        <ol className="relative space-y-5 pl-2">
          {GUIDE_STEPS.map((step, index) => (
            <li key={step.title} className="relative flex items-start gap-3.5">
              {index < GUIDE_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-[13px] top-7 bottom-[-22px] w-[2px] bg-[#F5D6F4] dark:bg-[#3F2A44]"
                />
              )}
              <span className="relative z-10 w-7 h-7 rounded-full bg-[#F5A8F1] text-[#350D36] inline-flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[#350D36] dark:text-[#F6EFF6]">
                  {step.title}
                </h2>
                <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Actions */}
      <section
        aria-label="Opciones de la app"
        className="bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#322737] rounded-[28px] p-5 space-y-3"
      >
        <button
          type="button"
          onClick={onStartGuidedTour}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-bold cursor-pointer"
        >
          <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Ver tour guiado de la app</span>
        </button>

        <button
          type="button"
          onClick={onRestartTutorial}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-full bg-[#FAF0FA] hover:bg-[#F4E0F4] dark:bg-[#2E2233] text-sm font-semibold text-[#59345A] dark:text-[#DFCAE0] cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Repetir configuración inicial</span>
        </button>

        <button
          type="button"
          onClick={onLoadDemo}
          className="w-full min-h-[44px] px-5 py-2 rounded-full border border-[#EFE4EE] dark:border-[#3A2E40] text-sm font-semibold text-[#59345A] dark:text-[#DFCAE0] cursor-pointer"
        >
          Cargar ejemplo ($240)
        </button>

        <div className="pt-3 border-t border-[#F3EAF2] dark:border-[#2E2434]">
          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-[#8C4D16] dark:text-[#F0C086] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Empezar desde cero (borrar gastos)</span>
            </button>
          ) : (
            <div className="space-y-3 text-center">
              <p className="text-xs text-[#6B546C] dark:text-[#BBA9BC]">
                ¿Seguro que quieres borrar tus gastos y volver al paso 1?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingReset(false);
                    onResetAll();
                  }}
                  className="flex-1 min-h-[42px] rounded-full bg-[#8C4D16] text-white text-xs font-bold cursor-pointer"
                >
                  Sí, borrar todo
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="flex-1 min-h-[42px] rounded-full border border-[#E3D6E2] dark:border-[#3A2E40] text-xs font-semibold text-[#59345A] dark:text-[#DFCAE0] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
