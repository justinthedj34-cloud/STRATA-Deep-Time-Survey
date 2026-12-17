import React from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        display = parsed.error.includes('Missing or insufficient permissions')
          ? 'Cloud sync permission check failed. Please verify your signed-in account and try again.'
          : parsed.error;
      }
    } catch {
      // Non-JSON error
    }
    return { hasError: true, message: display };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  private handleRecover = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 z-50 bg-[#0b0908] text-stone-100 flex items-center justify-center p-4 font-['Inter']">
        <div className="max-w-md w-full bg-[#151210] border border-amber-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
          <div className="flex items-center gap-3 text-amber-300">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400">
                STRATA Recovery Guard
              </div>
              <h2 className="font-['Chakra_Petch'] font-bold text-lg text-[#fdf0d5]">
                Expedition Interface Interrupted
              </h2>
            </div>
          </div>

          <p className="text-xs text-stone-300 leading-relaxed bg-[#1c1714] border border-white/10 rounded-xl p-3 font-mono break-words">
            {this.state.message}
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={this.handleRecover}
              className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold font-['Chakra_Petch'] cursor-pointer"
            >
              Continue Session
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl bg-[#d48b28] hover:bg-[#f4a261] text-black text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
