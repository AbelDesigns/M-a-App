import React from 'react';
import { Download, RefreshCw, RotateCcw } from 'lucide-react';
import miaOopsImg from '../illustrations/mia-oops.png';
import { toLocalDateKey } from '../utils/budget';
import {
  exportBudgetBackup,
  loadBudgetStateNative,
  STORAGE_KEY,
} from '../utils/storage';
import { MiaLogo } from './MiaLogo';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  backupStatus: string | null;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, backupStatus: null };
  }

  static getDerivedStateFromError(): Partial<AppErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Mía capturó un error de renderizado:', error);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, backupStatus: null });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleExportBackup = async (): Promise<void> => {
    try {
      const saved = await loadBudgetStateNative();
      if (saved) {
        const mode = await exportBudgetBackup(saved, toLocalDateKey(new Date()));
        this.setState({
          backupStatus:
            mode === 'shared'
              ? 'Copia lista para guardar o compartir.'
              : 'Copia descargada en tu dispositivo.',
        });
        return;
      }

      const raw = window.localStorage.getItem(STORAGE_KEY) || '{}';
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'mia-respaldo-seguro.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      this.setState({ backupStatus: 'Copia descargada en tu dispositivo.' });
    } catch {
      this.setState({
        backupStatus: 'No se pudo exportar ahora. Tus datos siguen guardados.',
      });
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center px-5 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] bg-[#FAF7F9] text-[#2F1030] dark:bg-[#140F16] dark:text-[#F6EFF6]">
        <div
          role="alert"
          className="w-full max-w-md bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#352A3A] rounded-[28px] p-6 space-y-5"
        >
          <div className="space-y-3 text-center">
            <div className="inline-flex items-center gap-2">
              <MiaLogo className="w-6 h-6 shrink-0" />
              <p className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]">
                Mía
              </p>
            </div>
            <img
              src={miaOopsImg}
              alt=""
              aria-hidden="true"
              className="w-24 h-24 object-contain mx-auto select-none pointer-events-none"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#2F1030] dark:text-[#F6EFF6]">
              Algo no cargó como debía
            </h1>
            <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed">
              Tranquilo, tus datos guardados en el teléfono están seguros. Puedes volver a intentarlo o guardar una copia.
            </p>
          </div>

          {this.state.backupStatus && (
            <p
              role="status"
              className="text-xs font-semibold text-[#8E388B] dark:text-[#F2A8EE] bg-[#FCF2FB] dark:bg-[#2B1F2E] rounded-2xl px-3.5 py-2.5"
            >
              {this.state.backupStatus}
            </p>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-full bg-[#F5A8F1] hover:bg-[#EE94EA] text-[#350D36] text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Intentar de nuevo</span>
            </button>

            <button
              type="button"
              onClick={() => void this.handleExportBackup()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-full border border-[#E5D8E4] dark:border-[#3D3143] text-sm font-medium text-[#472948] dark:text-[#DFD0E0] hover:bg-[#FAF2FA] dark:hover:bg-[#2B2230] cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Guardar respaldo (.json)</span>
            </button>

            <button
              type="button"
              onClick={this.handleReload}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-sm font-medium text-[#6B546C] dark:text-[#BBA9BC] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Recargar app</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
