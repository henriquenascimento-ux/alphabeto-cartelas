import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  onReset?: () => void;
  onGoToKanban?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class TendenciasErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ALPHABETO TENDÊNCIAS ErrorBoundary capturou um erro:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[#EEF2F6] dark:bg-[#121518] text-slate-800 dark:text-[#F5F7FA]">
          <div className="max-w-md w-full p-6 rounded-3xl soft-ui-surface border border-slate-200/80 dark:border-[#2D3339] shadow-lg text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 stroke-[2.2]" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Não foi possível carregar esta seção.
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#7F8A96] leading-relaxed">
                Ocorreu uma instabilidade pontual na renderização desta área do Alphabeto Tendências.
                O restante do sistema permanece seguro e ativo.
              </p>
            </div>

            {this.state.error?.message && (
              <div className="p-2.5 rounded-xl soft-ui-inset text-[11px] font-mono text-slate-600 dark:text-[#B4BDC8] text-left max-h-24 overflow-y-auto subtle-scroll">
                {this.state.error.message}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full soft-ui-btn-primary text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Tentar novamente</span>
              </button>

              {this.props.onGoToKanban && (
                <button
                  type="button"
                  onClick={this.props.onGoToKanban}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full soft-ui-btn text-slate-700 dark:text-[#F5F7FA] text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  <Home className="w-3.5 h-3.5 text-orange-500" />
                  <span>Voltar ao Kanban</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
