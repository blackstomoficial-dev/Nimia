import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Ocurrió un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendlyMessage = 'Ocurrió un inconveniente al conectar con el sorteo.';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyMessage =
          'Se alcanzó el límite diario de consultas de la base de datos. Inténtalo nuevamente mañana.';
      } else if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'No tienes permisos para realizar esta acción. Verifica que hayas iniciado sesión con tu cuenta autorizada.';
      }

      return (
        <div className="min-h-screen bg-[#0B0A0C] text-[#F7F1E8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#141115] border border-[#D5B263]/25 rounded-2xl p-8 text-center space-y-5">
            <img
              src="/assets/nimia-logo.png"
              alt="NIMIA GIFT BOX"
              className="h-14 w-auto mx-auto object-contain mix-blend-screen"
            />
            <h1 className="font-display text-2xl font-semibold text-[#F7F1E8]">
              Algo no salió como esperábamos
            </h1>
            <p className="text-sm text-[#B2A69E] leading-relaxed">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="wine-cta px-6 py-3 rounded-lg text-sm font-semibold transition-transform active:scale-[0.98] cursor-pointer"
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
