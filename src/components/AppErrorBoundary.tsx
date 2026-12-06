import React from 'react';
import { Download, RefreshCw, RotateCcw } from 'lucide-react';
import { STORAGE_KEY } from '../utils/storage';
import { MiaLogo } from './MiaLogo';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Mía capturó un error de renderizado:', error);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleExportBackup = (): void => {
    try {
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
    } catch {
      // Ignore cleanly
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center px-5 py-10 bg-[#FAF7F9] text-[#2F1030] dark:bg-[#140F16] dark:text-[#F6EFF6]">
        <div
          role="alert"
          className="w-full max-w-md bg-white dark:bg-[#211A24] border border-[#EFE6EE] dark:border-[#352A3A] rounded-[28px] p-6 space-y-5"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2">
              <MiaLogo className="w-6 h-6 shrink-0" />
              <p className="font-display text-base font-bold text-[#350D36] dark:text-[#F6EFF6]">
                Mía
              </p>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#2F1030] dark:text-[#F6EFF6]">
              Algo no cargó como debía
            </h1>
            <p className="text-sm text-[#6B546C] dark:text-[#BBA9BC] leading-relaxed">
              Tus datos guardados en el teléfono están seguros. Puedes intentar de nuevo o guardar una copia.
            </p>
          </div>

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
              onClick={this.handleExportBackup}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-full border border-[#E5D8E4] dark:border-[#3D3143] text-sm font-medium text-[#472948] dark:text-[#DFD0E0] hover:bg-[#FAF2FA] dark:hover:bg-[#2B2230] cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Descargar respaldo (.json)</span>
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
